import type { Express, Request, Response } from "express";
import { requireAuth } from "./helpers.js";
import fs from "fs";
import path from "path";

const USERS_PATH = path.join(process.cwd(), "JSON", "users.json");
const loadUsers = () => { try { return JSON.parse(fs.readFileSync(USERS_PATH, "utf8")); } catch { return []; } };
const saveUsers = (u: any[]) => fs.writeFileSync(USERS_PATH, JSON.stringify(u, null, 2), "utf8");

export function registerUserRoutes(app: Express): void {
  app.post("/api/user/preferences", requireAuth, async (req: Request, res: Response) => {
    const user = (req as any).user;
    const { theme, language } = req.body;
    try {
      const users = loadUsers();
      const idx = users.findIndex((u: any) => u.discordId === user.discordId);
      if (idx === -1) return res.status(404).json({ error: "User not found" });
      if (theme !== undefined) users[idx].theme = theme;
      if (language !== undefined) users[idx].language = language;
      saveUsers(users);
      res.json({ message: "Preferences saved", theme: users[idx].theme, language: users[idx].language });
    } catch { res.status(500).json({ error: "Failed to save preferences" }); }
  });

  app.get("/api/user/preferences", requireAuth, async (req: Request, res: Response) => {
    const user = (req as any).user;
    try {
      const users = loadUsers();
      const dbUser = users.find((u: any) => u.discordId === user.discordId);
      res.json({ theme: dbUser?.theme || "light", language: dbUser?.language || "en" });
    } catch { res.status(500).json({ error: "Failed to load preferences" }); }
  });

  app.get("/api/users", requireAuth, (req: Request, res: Response) => {
    try {
      const users = loadUsers();
      const sanitized = users.map((user: any) => ({
        id: user.id, username: user.username, avatar: user.avatar,
        balance: user.balance || 0, currency: user.currency || "USD",
      }));
      res.json(sanitized);
    } catch { res.status(500).json({ message: "Failed to load users" }); }
  });

  app.get("/api/transactions", requireAuth, (req: Request, res: Response) => {
    try {
      const transactionsPath = path.join(process.cwd(), "JSON", "transaction.json");
      if (!fs.existsSync(transactionsPath)) return res.json([]);
      res.json(JSON.parse(fs.readFileSync(transactionsPath, "utf-8")));
    } catch { res.status(500).json({ message: "Failed to load transactions" }); }
  });
}
