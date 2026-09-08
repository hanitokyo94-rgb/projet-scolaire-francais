import type { Express, Request, Response } from "express";
import crypto from "crypto";
import { requireAuth, sanitizeUser, getDiscordToken, DISCORD_API_URL } from "./helpers.js";
import { getSessionUser, generateSessionToken, storeSession, createUser } from "../lib/auth.js";
import { repos } from "../../shared/repos/registry.js";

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

  // Discord OAuth callback - GET (redirect flow for direct Discord OAuth)
  app.get("/api/auth/discord/callback", async (req: Request, res: Response) => {
    const { code } = req.query;
    if (!code || typeof code !== "string") {
      return res.status(400).json({ message: "Missing code parameter" });
    }

    try {
      const clientId = process.env.DISCORD_CLIENT_ID;
      const clientSecret = process.env.DISCORD_CLIENT_SECRET;
      const proto = (req.headers["x-forwarded-proto"] as string)?.split(",")[0]?.trim() || req.protocol;
      const redirectUri =
        process.env.DISCORD_REDIRECT_URI ||
        `${proto}://${req.get("host")}/api/auth/discord/callback`;

      if (!clientId || !clientSecret) {
        return res.status(500).json({ message: "Discord credentials not configured" });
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

      const sessionObject = { user, token: sessionToken };
      const sessionData = encodeURIComponent(JSON.stringify(sessionObject));
      // Deterministic https origin: derive from DISCORD_REDIRECT_URI (set in .env),
      // else honor X-Forwarded-Proto (trust proxy), else req.protocol. Prevents
      // http:// redirects that browsers block as mixed content behind the gateway.
      const siteOrigin = process.env.DISCORD_REDIRECT_URI
        ? new URL(process.env.DISCORD_REDIRECT_URI).origin
        : `${req.protocol}://${req.get("host")}`;
      res.redirect(`${siteOrigin}/?session=${sessionData}`);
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
      const proto = (req.headers["x-forwarded-proto"] as string)?.split(",")[0]?.trim() || req.protocol;
      const redirectUri =
        process.env.DISCORD_REDIRECT_URI ||
        `${proto}://${req.get("host")}/api/auth/discord/callback`;

      if (!clientId || !clientSecret) {
        return res.status(500).json({ message: "Discord credentials not configured" });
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
      const redirectUri = process.env.DISCORD_REDIRECT_URI;

      if (!clientId || !clientSecret) {
        return res.status(500).json({ message: "Discord credentials not configured" });
      }

      const tokenResponse = await fetch(`${DISCORD_API_URL}/oauth2/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          code,
          grant_type: "authorization_code",
          redirect_uri: redirectUri || `${req.protocol}://${req.get("host")}/api/auth/discord/callback`,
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
