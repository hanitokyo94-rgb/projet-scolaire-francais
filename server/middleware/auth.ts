import type { Request, Response, NextFunction } from "express";
import { getSessionUser, storeDiscordToken, loadUsers, sanitizeUser } from "../lib/auth.js";
import { AuthError, PermissionError } from "./error-handler.js";

const DISCORD_API_URL = "https://discord.com/api/v10";

const guildsCache = new Map<string, { data: any[]; expiresAt: number }>();
const GUILDS_CACHE_TTL = 60_000;

export interface AuthRequest extends Request {
  user?: any;
}

/** Async-safe requireAuth – resolves the session then calls next() */
export function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ message: "Unauthorized - No token provided" });
    return;
  }

  const token = authHeader.split(" ")[1];

  // getSessionUser may be async or sync – always wrap in Promise to handle both
  Promise.resolve(getSessionUser(token))
    .then(async (user) => {
      if (!user) {
        // Fallback: search the user list by token fields
        const users = await Promise.resolve(loadUsers());
        user = (users as any[]).find(
          (u: any) =>
            u.discordToken === token || u.sessionToken === token
        );
        if (user?.discordToken) storeDiscordToken(token, user.discordToken);
      }

      if (!user) {
        res.status(401).json({ message: "Unauthorized - Invalid session" });
        return;
      }

      req.user = user;
      next();
    })
    .catch(() => {
      res.status(401).json({ message: "Unauthorized - Session error" });
    });
}

export function requireBotOwner(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void {
  const ownerIds = (process.env.BOT_OWNER_ID || "1046437379935834152")
    .split(",")
    .map((id) => id.trim());
  if (!req.user?.discordId || !ownerIds.includes(req.user.discordId)) {
    res.status(403).json({ message: "Bot owner only" });
    return;
  }
  next();
}

export async function requireGuildAccess(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const guildId =
    req.params.guildId ||
    req.body?.guildId ||
    (req.query?.guildId as string);

  if (!guildId) {
    res.status(400).json({ message: "Missing guildId" });
    return;
  }

  if (guildId === "default_server") {
    return next();
  }

  const authHeader = req.headers.authorization;
  const token = authHeader?.split(" ")[1];
  if (!token) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  const { getDiscordToken } = await import("../lib/auth.js");
  const discordToken = getDiscordToken(token);

  if (!discordToken) {
    res.status(403).json({ message: "Forbidden - No Discord token" });
    return;
  }

  try {
    const cached = guildsCache.get(discordToken);
    if (cached && cached.expiresAt > Date.now()) {
      const hasAccess = cached.data.some((g: any) => g.id === guildId);
      if (!hasAccess) {
        res
          .status(403)
          .json({ message: "Forbidden - You do not have admin access to this server" });
        return;
      }
      return next();
    }

    const guildsRes = await fetch(`${DISCORD_API_URL}/users/@me/guilds`, {
      headers: { Authorization: `Bearer ${discordToken}` },
    });

    if (!guildsRes.ok) {
      res.status(403).json({ message: "Forbidden - Could not verify guild access" });
      return;
    }

    const rawGuilds: any[] = await guildsRes.json();
    const hasAccess = rawGuilds.some(
      (g: any) =>
        g.id === guildId && (BigInt(g.permissions) & BigInt(0x8)) === BigInt(0x8)
    );

    if (!hasAccess) {
      res
        .status(403)
        .json({ message: "Forbidden - You do not have admin access to this server" });
      return;
    }

    guildsCache.set(discordToken, {
      data: rawGuilds.filter(
        (g: any) => (BigInt(g.permissions) & BigInt(0x8)) === BigInt(0x8)
      ),
      expiresAt: Date.now() + GUILDS_CACHE_TTL,
    });

    next();
  } catch (err) {
    console.error("[GuildAccess] Error:", err);
    res.status(500).json({ message: "Error verifying guild access" });
  }
}

export function getUser(req: AuthRequest) {
  return sanitizeUser(req.user);
}
