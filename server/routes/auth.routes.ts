import type { Express, Request, Response } from "express";
import crypto from "crypto";
import { requireAuth, sanitizeUser, getDiscordToken, DISCORD_API_URL } from "./helpers.js";
import { isGlobalAdmin } from "../middleware/require-admin.js";
import { getSessionUser, generateSessionToken, storeSession, createUser, createMockLogin, isOAuthMockEnabled } from "../lib/auth.js";
import { deleteSession } from "../db/redis/session-store.js";
import { repos } from "../../shared/repos/registry.js";

// ── One-time OAuth landing tickets ──────────────────────────────────────────
// SECURITY: the legacy flow redirected to "/?session=<full session JSON>" which
// exposed the session token, the user's Discord access/refresh tokens and even
// the app's client secret via the URL (browser history, gateway access logs,
// Referer headers, screen shares, chat pastes). Instead the callback now hands
// the browser a single-use random ticket (60s TTL) that the SPA exchanges for
// the real session over an HTTPS POST. Tokens never touch the URL.
const AUTH_TICKET_TTL_MS = 60_000;
const authTickets = new Map<string, { sessionToken: string; expiresAt: number }>();

function registerAuthTicket(ticket: string, sessionToken: string): void {
  const now = Date.now();
  for (const [k, v] of authTickets) if (v.expiresAt <= now) authTickets.delete(k);
  authTickets.set(ticket, { sessionToken, expiresAt: now + AUTH_TICKET_TTL_MS });
}

function consumeAuthTicket(ticket: string): string | undefined {
  const entry = authTickets.get(ticket);
  if (!entry) return undefined;
  authTickets.delete(ticket); // single use — consumed even if expired
  return entry.expiresAt > Date.now() ? entry.sessionToken : undefined;
}

// ── Host-aware OAuth origins ─────────────────────────────────────────────────
// The dashboard is reached through several front doors that all change over
// time (z.ai preview domains, quick tunnels, localhost). Discord requires the
// redirect_uri at token exchange to EXACTLY match the one the browser used at
// authorize time, so the request's own origin — not a stale DISCORD_REDIRECT_URI
// baked into .env — is the only reliable source. The env var stays as a
// fallback for direct localhost development only.
function resolveRequestOrigin(req: Request): string {
  const host = req.get("host") || "";
  const isLocal = /^(localhost|127\.|0\.0\.0\.0|\[::1\])/i.test(host);
  const forwardedProto = (req.headers["x-forwarded-proto"] as string)
    ?.split(",")[0]
    ?.trim();
  // Public hosts are always served over https (the proxy terminates TLS); a
  // proxy that forgets X-Forwarded-Proto would otherwise produce an http://
  // redirect_uri that can never match the browser's https origin. A multi-hop
  // preview chain (edge TLS → Caddy over plain http) actively REWRITES
  // X-Forwarded-Proto to the hop scheme (http), so for public hosts the
  // forwarded proto must never downgrade the origin below https.
  const proto = isLocal ? forwardedProto || req.protocol : "https";
  return `${proto}://${host}`;
}

function resolveRedirectUri(req: Request): string {
  const origin = resolveRequestOrigin(req);
  if (/^http:\/\/(localhost|127\.|0\.0\.0\.0|\[::1\])/i.test(origin)) {
    return (
      process.env.DISCORD_REDIRECT_URI ||
      `${origin}/api/auth/discord/callback`
    );
  }
  return `${origin}/api/auth/discord/callback`;
}

export function registerAuthRoutes(app: Express): void {
  // Redirect /auth/callback to /api/auth/discord/callback
  app.get("/auth/callback", (req: Request, res: Response) => {
    const { code, error, error_description } = req.query;
    
    if (error) {
      console.error("Discord OAuth error:", error, error_description);
      return res.redirect(`/?error=${encodeURIComponent(String(error_description || error))}`);
    }
    
    if (!code) {
      return res.redirect("/?error=no_code");
    }
    
    // Forward to the actual OAuth handler
    res.redirect(`/api/auth/discord/callback?code=${code}`);
  });

  /**
   * Internal, server-to-server bridge for the Next dashboard. Auth.js holds
   * Discord OAuth tokens in an encrypted HTTP-only cookie; it exchanges one
   * here for the existing Redis-backed Core session without exposing either
   * credential to the browser URL or local storage.
   */
  app.post("/api/internal/auth/exchange", async (req: Request, res: Response) => {
    const configuredSecret = process.env.DROX_DASHBOARD_BFF_SECRET;
    const receivedSecret = req.header("x-drox-dashboard-secret");

    if (!configuredSecret || !receivedSecret) {
      return res.status(503).json({ message: "Dashboard BFF exchange is not configured" });
    }

    const expected = Buffer.from(configuredSecret);
    const received = Buffer.from(receivedSecret);
    if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) {
      return res.status(401).json({ message: "Invalid dashboard BFF credential" });
    }

    const discordAccessToken = req.body?.discordAccessToken;
    if (typeof discordAccessToken !== "string" || discordAccessToken.length < 20) {
      return res.status(400).json({ message: "Missing Discord access token" });
    }

    try {
      const userResponse = await fetch(`${DISCORD_API_URL}/users/@me`, {
        headers: { Authorization: `Bearer ${discordAccessToken}` },
      });
      if (!userResponse.ok) return res.status(401).json({ message: "Discord token is invalid" });

      const discordUser: any = await userResponse.json();
      const user = await createUser(
        discordUser.id,
        discordUser.username,
        discordUser.email ?? "",
        discordUser.avatar,
        discordUser.banner,
        discordAccessToken,
        undefined,
        discordUser.global_name ?? discordUser.display_name,
      );
      const sessionToken = generateSessionToken();
      await storeSession(sessionToken, user.discordId, discordAccessToken);

      return res.status(201).json({ sessionToken });
    } catch (error) {
      console.error("Dashboard BFF exchange failed:", error);
      return res.status(502).json({ message: "Unable to exchange dashboard session" });
    }
  });

  app.get("/api/user", requireAuth, (req, res) => {
    res.json(sanitizeUser((req as any).user));
  });

  app.get("/api/me/balance", requireAuth, async (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const discordId = user?.discordId || user?.id;
      const dbUser = discordId ? (await repos.userRepo.getByDiscordId(discordId)) as Record<string, unknown> | null : null;
      return res.json({ balance: dbUser?.balance ?? 0 });
    } catch {
      return res.json({ balance: 0 });
    }
  });

  app.get("/api/me", requireAuth, async (req: any, res: Response) => {
    const user = req.user;
    const token = req.headers.authorization?.split(" ")[1];
    res.json({
      id: user.id,
      discordId: user.discordId,
      username: user.username,
      avatar: user.avatar,
      banner: user.banner,
      email: user.email,
      discordToken: token ? !!(await getDiscordToken(token)) : false,
      tokenExpiresAt: user.tokenExpiresAt,
      // Drives the admin-only "preview gates as Free/Pro/Max" control — the
      // client must know whether to honor the local preview override.
      isGlobalAdmin: isGlobalAdmin(user.discordId),
    });
  });

  app.get("/api/auth/session", async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(" ")[1];
    if (!token) return res.json({ authenticated: false });

    const user = await getSessionUser(token);
    if (!user) return res.json({ authenticated: false });
    return res.json({ authenticated: true, user: sanitizeUser(user as any), token });
  });

  app.get("/api/verify-session", async (req: Request, res: Response) => {
    const token = req.query.token as string;
    if (!token) return res.status(400).json({ valid: false, message: "No token provided" });

    const user = await getSessionUser(token);
    if (user) return res.json({ valid: true, user: sanitizeUser(user as any) });
    return res.json({ valid: false, message: "Session not found" });
  });

  // SECURITY: revoke the session server-side (Postgres row + in-memory
  // fallback). Previously no logout route existed and clearSession was never
  // called, so "logging out" only cleared the browser's localStorage copy and
  // a stolen token stayed valid for its full 30-day sliding TTL.
  app.post("/api/auth/logout", requireAuth, async (req: Request, res: Response) => {
    try {
      const token = req.headers.authorization?.split(" ")[1];
      if (token) await deleteSession(token);
      return res.status(200).json({ success: true });
    } catch (error) {
      console.error("Logout error:", error);
      return res.status(500).json({ message: "Logout failed" });
    }
  });

  // Exchange a one-time OAuth landing ticket for the real session. Replaces the
  // legacy "?session=" redirect which exposed tokens in the URL. Single use, 60s TTL.
  app.post("/api/auth/session/ticket", async (req: Request, res: Response) => {
    const ticket = req.body?.ticket;
    if (!ticket || typeof ticket !== "string") {
      return res.status(400).json({ message: "Missing ticket" });
    }

    const sessionToken = consumeAuthTicket(ticket);
    if (!sessionToken) {
      return res.status(401).json({ message: "Invalid or expired ticket" });
    }

    try {
      const user = await getSessionUser(sessionToken);
      if (!user) return res.status(401).json({ message: "Session expired" });
      return res.status(200).json({ user: sanitizeUser(user as any), token: sessionToken });
    } catch (error) {
      console.error("Ticket exchange error:", error);
      return res.status(500).json({ message: "Authentication failed" });
    }
  });

  // Discord OAuth callback - GET (redirect flow for direct Discord OAuth)
  app.get("/api/auth/discord/callback", async (req: Request, res: Response) => {
    const { code } = req.query;
    // OAUTH_MOCK allows login without a code at all (one-click preview login).
    if ((!code || typeof code !== "string") && !isOAuthMockEnabled()) {
      return res.status(400).json({ message: "Missing code parameter" });
    }

    try {
      const clientId = process.env.DISCORD_CLIENT_ID;
      const clientSecret = process.env.DISCORD_CLIENT_SECRET;
      // Host-aware: match whatever origin the browser actually used.
      const redirectUri = resolveRedirectUri(req);

      if (!clientId || !clientSecret) {
        return res.status(500).json({ message: "Discord credentials not configured" });
      }

      // Preview mode (OAUTH_MOCK=1): skip the Discord token exchange — sandbox
      // environments have no real credentials — and continue with a mock
      // identity. The downstream flow (user, session, ticket) is production.
      if (isOAuthMockEnabled()) {
        const { user, sessionToken } = await createMockLogin();
        const siteOrigin = resolveRequestOrigin(req);
        const ticket = crypto.randomBytes(32).toString("hex");
        registerAuthTicket(ticket, sessionToken);
        return res.redirect(`${siteOrigin}/?ticket=${ticket}`);
      }

      const tokenResponse = await fetch(`${DISCORD_API_URL}/oauth2/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          code,
          grant_type: "authorization_code",
          redirect_uri: redirectUri,
          scope: "identify email guilds",
        }),
      });

      if (!tokenResponse.ok) {
        const errorData = await tokenResponse.json().catch(() => ({}));
        console.error("Discord token exchange error:", {
          status: tokenResponse.status, statusText: tokenResponse.statusText,
          error: errorData, redirectUri, clientId,
        });
        return res.status(400).json({ message: "Failed to exchange code", error: errorData });
      }

      const tokenData = await tokenResponse.json();
      const accessToken = tokenData.access_token;
      if (!accessToken) return res.status(400).json({ message: "No access token from Discord" });

      const userResponse = await fetch(`${DISCORD_API_URL}/users/@me`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!userResponse.ok) return res.status(400).json({ message: "Failed to get user info" });

      const discordUser = await userResponse.json();
      const user = await createUser(
        discordUser.id, discordUser.username, discordUser.email,
        discordUser.avatar, discordUser.banner, accessToken, tokenData.refresh_token,
        discordUser.global_name || discordUser.display_name
      );

      const sessionToken = generateSessionToken();

      // Register the session in Redis: sessionToken → { discordId, accessToken }
      await storeSession(sessionToken, user.discordId, accessToken);

      // Host-aware origin: honor X-Forwarded-Proto (trust proxy), else req.protocol. Prevents
      // http:// redirects that browsers block as mixed content behind the gateway.
      const siteOrigin = resolveRequestOrigin(req);

      // SECURITY: one-time ticket instead of session-in-URL.
      const ticket = crypto.randomBytes(32).toString("hex");
      registerAuthTicket(ticket, sessionToken);
      res.redirect(`${siteOrigin}/?ticket=${ticket}`);
    } catch (error) {
      console.error("Discord auth error:", error);
      return res.status(500).json({ message: "Authentication failed" });
    }
  });

  // Discord OAuth callback - POST (for SPA client-side flow)
  app.post("/api/auth/discord/callback", async (req: Request, res: Response) => {
    const { code } = req.body;
    if (!code || typeof code !== "string") {
      return res.status(400).json({ message: "Missing code parameter" });
    }

    try {
      const clientId = process.env.DISCORD_CLIENT_ID;
      const clientSecret = process.env.DISCORD_CLIENT_SECRET;
      // Host-aware: match whatever origin the browser actually used.
      const redirectUri = resolveRedirectUri(req);

      if (!clientId || !clientSecret) {
        return res.status(500).json({ message: "Discord credentials not configured" });
      }

      // Preview mode (OAUTH_MOCK=1): mock identity instead of a Discord exchange.
      if (isOAuthMockEnabled()) {
        const { user, sessionToken } = await createMockLogin();
        return res.status(200).json({ user: sanitizeUser(user), token: sessionToken });
      }

      const tokenResponse = await fetch(`${DISCORD_API_URL}/oauth2/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          code,
          grant_type: "authorization_code",
          redirect_uri: redirectUri,
          scope: "identify email guilds",
        }),
      });

      if (!tokenResponse.ok) {
        const errorData = await tokenResponse.json().catch(() => ({}));
        console.error("Discord token exchange error:", {
          status: tokenResponse.status, statusText: tokenResponse.statusText,
          error: errorData, redirectUri, clientId,
        });
        return res.status(400).json({ message: "Failed to exchange code", error: errorData });
      }

      const tokenData = await tokenResponse.json();
      const accessToken = tokenData.access_token;
      if (!accessToken) return res.status(400).json({ message: "No access token from Discord" });

      const userResponse = await fetch(`${DISCORD_API_URL}/users/@me`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!userResponse.ok) return res.status(400).json({ message: "Failed to get user info" });

      const discordUser = await userResponse.json();
      const user = await createUser(
        discordUser.id, discordUser.username, discordUser.email,
        discordUser.avatar, discordUser.banner, accessToken, tokenData.refresh_token,
        discordUser.global_name || discordUser.display_name
      );

      const sessionToken = generateSessionToken();

      // Register the session in Redis: sessionToken → { discordId, accessToken }
      await storeSession(sessionToken, user.discordId, accessToken);

      return res.status(200).json({ 
        user: sanitizeUser(user),
        token: sessionToken 
      });
    } catch (error) {
      console.error("Discord auth error:", error);
      return res.status(500).json({ message: "Authentication failed" });
    }
  });

  // Dedicated exchange endpoint for SPA — avoids conflict with GET redirect handler
  app.post("/api/auth/discord/exchange", async (req: Request, res: Response) => {
    const { code } = req.body;
    if (!code || typeof code !== "string") {
      return res.status(400).json({ message: "Missing code parameter" });
    }

    try {
      const clientId = process.env.DISCORD_CLIENT_ID;
      const clientSecret = process.env.DISCORD_CLIENT_SECRET;
      // Host-aware: match whatever origin the browser actually used.
      const redirectUri = resolveRedirectUri(req);

      if (!clientId || !clientSecret) {
        return res.status(500).json({ message: "Discord credentials not configured" });
      }

      // Preview mode (OAUTH_MOCK=1): mock identity instead of a Discord exchange.
      if (isOAuthMockEnabled()) {
        const { user, sessionToken } = await createMockLogin();
        return res.status(200).json({ user: sanitizeUser(user), token: sessionToken });
      }

      const tokenResponse = await fetch(`${DISCORD_API_URL}/oauth2/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          code,
          grant_type: "authorization_code",
          redirect_uri: redirectUri,
          scope: "identify email guilds",
        }),
      });

      if (!tokenResponse.ok) {
        const errorData = await tokenResponse.json().catch(() => ({}));
        console.error("Discord token exchange error:", {
          status: tokenResponse.status, statusText: tokenResponse.statusText,
          error: errorData, redirectUri, clientId,
        });
        return res.status(400).json({ message: "Failed to exchange code", error: errorData });
      }

      const tokenData = await tokenResponse.json();
      const accessToken = tokenData.access_token;
      if (!accessToken) return res.status(400).json({ message: "No access token from Discord" });

      const userResponse = await fetch(`${DISCORD_API_URL}/users/@me`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!userResponse.ok) return res.status(400).json({ message: "Failed to get user info" });

      const discordUser = await userResponse.json();
      const user = await createUser(
        discordUser.id, discordUser.username, discordUser.email,
        discordUser.avatar, discordUser.banner, accessToken, tokenData.refresh_token,
        discordUser.global_name || discordUser.display_name
      );

      const sessionToken = generateSessionToken();
      await storeSession(sessionToken, user.discordId, accessToken);

      return res.status(200).json({
        user: sanitizeUser(user),
        token: sessionToken
      });
    } catch (error) {
      console.error("Discord exchange error:", error);
      return res.status(500).json({ message: "Authentication failed" });
    }
  });
}
