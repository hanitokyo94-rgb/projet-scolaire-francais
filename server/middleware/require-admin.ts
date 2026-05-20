import type { Request, Response, NextFunction } from "express";

const OWNER_ID = process.env.OWNER_DISCORD_ID ?? "1170686818224705607";

type AuthRequest = Request & {
  user?: { isAdmin?: boolean; discordId?: string };
};

/** Allow only authenticated admin users or the bot owner. */
export function requireAdmin(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void {
  const user = req.user;
  if (!user) {
    res.status(401).json({ error: "unauthenticated" });
    return;
  }
  if (user.isAdmin || user.discordId === OWNER_ID) {
    next();
    return;
  }
  res.status(403).json({ error: "forbidden" });
}
