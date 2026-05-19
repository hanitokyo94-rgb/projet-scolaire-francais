import type { Express, Request, Response } from "express";
import { requireAuth, sanitizeUser, getDiscordToken, DISCORD_API_URL } from "./helpers.js";
import { getSessionUser, generateSessionToken, storeDiscordToken, loadUsers, createUser } from "../lib/auth.js";
import path from "path";
import fs from "fs";

export function registerAuthRoutes(app: Express): void {
  app.get("/api/user", requireAuth, (req, res) => {
    res.json(sanitizeUser((req as any).user));
  });

  app.get("/api/me/balance", requireAuth, (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const discordId = user?.discordId || user?.id;
      const balancePath = path.join(process.cwd(), "JSON", "credits.json");
      if (!fs.existsSync(balancePath)) return res.json({ balance: 0 });
      const data = JSON.parse(fs.readFileSync(balancePath, "utf-8"));
      const balance = discordId ? (data[discordId] ?? 0) : 0;
      return res.json({ balance });
    } catch {
      return res.json({ balance: 0 });
    }
  });

  app.get("/api/me", requireAuth, (req: any, res: Response) => {
    const user = req.user;
    res.json({
      id: user.id,
      discordId: user.discordId,
      username: user.username,
      avatar: user.avatar,
      banner: user.banner,
      email: user.email,
      discordToken: !!getDiscordToken(user.token),
      tokenExpiresAt: user.tokenExpiresAt,
    });
  });

  app.get("/api/auth/session", async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(" ")[1];
    if (!token) return res.json({ authenticated: false });
    const user = getSessionUser(token);
    if (!user) {
      try {
        const usersPath = path.join(process.cwd(), "JSON", "users.json");
        if (fs.existsSync(usersPath)) {
          const users = JSON.parse(fs.readFileSync(usersPath, "utf-8"));
          const found = users.find((u: any) => u.token === token);
          if (found) return res.json({ authenticated: true, user: sanitizeUser(found), token });
        }
      } catch {}
      return res.json({ authenticated: false });
    }
    res.json({ authenticated: true, user: sanitizeUser(user), token });
  });

  app.get("/api/verify-session", async (req: Request, res: Response) => {
    const token = req.query.token as string;
    if (!token) return res.status(400).json({ valid: false, message: "No token provided" });
    const user = getSessionUser(token);
    if (user) return res.json({ valid: true, user: sanitizeUser(user) });
    try {
      const usersPath = path.join(process.cwd(), "JSON", "users.json");
      if (fs.existsSync(usersPath)) {
        const users = JSON.parse(fs.readFileSync(usersPath, "utf-8"));
        const found = users.find((u: any) => u.token === token);
        if (found) return res.json({ valid: true, user: sanitizeUser(found) });
      }
    } catch {}
    res.json({ valid: false, message: "Session not found" });
  });

  // Discord OAuth callback
  app.get("/api/auth/discord/callback", async (req: Request, res: Response) => {
    const { code } = req.query;

    if (!code || typeof code !== "string") {
      return res.status(400).json({ message: "Missing code parameter" });
    }

    try {
      const clientId = process.env.DISCORD_CLIENT_ID;
      const clientSecret = process.env.DISCORD_CLIENT_SECRET;
      const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol;
      const redirectUri =
        process.env.DISCORD_REDIRECT_URI ||
        `${proto}://${req.get("host")}/api/auth/discord/callback`;

      if (!clientId || !clientSecret) {
        return res.status(500).json({ message: "Discord credentials not configured" });
      }

      const tokenResponse = await fetch(
        `${DISCORD_API_URL}/oauth2/token`,
        {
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
        }
      );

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
      const refreshToken = tokenData.refresh_token;

      if (!accessToken) {
        return res.status(400).json({ message: "No access token from Discord" });
      }

      const userResponse = await fetch(`${DISCORD_API_URL}/users/@me`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!userResponse.ok) {
        return res.status(400).json({ message: "Failed to get user info" });
      }

      const discordUser = await userResponse.json();

      const user = createUser(
        discordUser.id, discordUser.username, discordUser.email,
        discordUser.avatar, discordUser.banner, accessToken, tokenData.refresh_token,
        discordUser.global_name || discordUser.display_name
      );

      const sessionToken = generateSessionToken();
      const users = loadUsers();
      const u = users.find((usr: any) => usr.id === user.id);
      if (u) {
        (u as any).sessionToken = sessionToken;
        if (process.env.DISCORD_CLIENT_SECRET) {
          (u as any).discordSecret = process.env.DISCORD_CLIENT_SECRET;
        }
        fs.writeFileSync(path.join(process.cwd(), "JSON", "users.json"), JSON.stringify(users, null, 2));
      }

      storeDiscordToken(sessionToken, accessToken);

      const sessionObject = { user, token: sessionToken };
      const sessionData = encodeURIComponent(JSON.stringify(sessionObject));

      res.redirect(
        `${req.protocol}://${req.get("host")}/?session=${sessionData}`
      );
    } catch (error) {
      console.error("Discord auth error:", error);
      res.status(500).json({ message: "Authentication failed" });
    }
  });
}
