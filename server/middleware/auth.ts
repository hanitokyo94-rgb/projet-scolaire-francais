import type { Request, Response, NextFunction } from "express";
import { getSessionUser, sanitizeUser, getDiscordToken, fetchUserGuilds } from "../lib/auth.js";
import { AuthError, PermissionError } from "./error-handler.js";

const DISCORD_API_URL = "https://discord.com/api/v10";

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

  getSessionUser(token)
    .then((user) => {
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
  const ownerIds = (process.env.BOT_OWNER_ID || "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (!ownerIds.length || !req.user?.discordId || !ownerIds.includes(req.user.discordId)) {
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

  const discordToken = await getDiscordToken(token);

  if (!discordToken) {
    res.status(403).json({ message: "Forbidden - No Discord token" });
    return;
  }

  try {
    const rawGuilds = await fetchUserGuilds(discordToken);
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

    next();
  } catch (err) {
    console.error("[GuildAccess] Error:", err);
    res.status(500).json({ message: "Error verifying guild access" });
  }
}

export function getUser(req: AuthRequest) {
  return sanitizeUser(req.user);
}
