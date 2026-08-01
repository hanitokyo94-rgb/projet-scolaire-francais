import type { Express, Request, Response } from "express";
import { requireAuth } from "./helpers.js";
import { requireGlobalAdmin } from "../middleware/require-admin.js";
import { repos } from "../../shared/repos/registry.js";

export function registerUserRoutes(app: Express): void {
  app.post("/api/user/preferences", requireAuth, async (req: Request, res: Response) => {
    const user = (req as any).user;
    const { theme, language } = req.body;
    try {
      const dbUser = (await repos.userRepo.getByDiscordId(user.discordId)) as Record<string, unknown> | null;
      if (!dbUser) return res.status(404).json({ error: "User not found" });
      if (theme !== undefined) dbUser.theme = theme;
      if (language !== undefined) dbUser.language = language;
      if (req.body.tourFinished !== undefined) dbUser.tourFinished = req.body.tourFinished;
      await repos.userRepo.save(dbUser);
      res.json({ message: "Preferences saved", theme: dbUser.theme, language: dbUser.language, tourFinished: dbUser.tourFinished });
    } catch {
      res.status(500).json({ error: "Failed to save preferences" });
    }
  });

  app.get("/api/user/preferences", requireAuth, async (req: Request, res: Response) => {
    const user = (req as any).user;
    try {
      const dbUser = (await repos.userRepo.getByDiscordId(user.discordId)) as Record<string, unknown> | null;
      res.json({ theme: dbUser?.theme || "light", language: dbUser?.language || "en", tourFinished: dbUser?.tourFinished || false });
    } catch {
      res.status(500).json({ error: "Failed to load preferences" });
    }
  });

  // SECURITY: Secure this global endpoint to only be accessible by global admins
  app.get("/api/users", requireAuth, requireGlobalAdmin as any, async (req: Request, res: Response) => {
    try {
      const users = await repos.userRepo.getAll();
      const sanitized = (users as Array<Record<string, unknown>>).map((u) => ({
        id: u.id, username: u.username, avatar: u.avatar,
        balance: u.balance || 0, currency: u.currency || "USD",
      }));
      res.json(sanitized);
    } catch {
      res.status(500).json({ message: "Failed to load users" });
    }
  });

  app.get("/api/transactions", requireAuth, async (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const txns = await repos.transactionRepo.getByUserId(user.discordId);
      res.json(txns);
    } catch {
      res.status(500).json({ message: "Failed to load transactions" });
    }
  });
}
