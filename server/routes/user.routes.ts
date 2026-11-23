import type { Express, Request, Response } from "express";
import { requireAuth } from "./helpers.js";
import { requireGlobalAdmin } from "../middleware/require-admin.js";
import { repos } from "../../shared/repos/registry.js";

// Per-user preference documents that don't warrant a table column
// (notification toggles, …) — one JSON doc per user, no migration needed.
const USER_PREFS_NS = "user_prefs";

export function registerUserRoutes(app: Express): void {
  app.post("/api/user/preferences", requireAuth, async (req: Request, res: Response) => {
    const user = (req as any).user;
    const { theme, language, notifPrefs } = req.body;
    try {
      const dbUser = (await repos.userRepo.getByDiscordId(user.discordId)) as Record<string, unknown> | null;
      if (!dbUser) return res.status(404).json({ error: "User not found" });
      if (theme !== undefined) dbUser.theme = theme;
      if (language !== undefined) dbUser.language = language;
      if (req.body.tourFinished !== undefined) dbUser.tourFinished = req.body.tourFinished;
      await repos.userRepo.save(dbUser);
      // Notification preferences persist as a JSON document so the client's
      // toggles are REAL saved state (previously they were dropped here).
      if (notifPrefs !== undefined) {
        const current = await repos.jsonDocumentRepo.getOrDefault<Record<string, unknown>>(USER_PREFS_NS, user.discordId, {});
        await repos.jsonDocumentRepo.save(USER_PREFS_NS, user.discordId, {
          ...current,
          notifPrefs: notifPrefs && typeof notifPrefs === "object" ? notifPrefs : {},
        });
      }
      res.json({ message: "Preferences saved", theme: dbUser.theme, language: dbUser.language, tourFinished: dbUser.tourFinished });
    } catch {
      res.status(500).json({ error: "Failed to save preferences" });
    }
  });

  app.get("/api/user/preferences", requireAuth, async (req: Request, res: Response) => {
    const user = (req as any).user;
    try {
      const dbUser = (await repos.userRepo.getByDiscordId(user.discordId)) as Record<string, unknown> | null;
      const prefs = await repos.jsonDocumentRepo.getOrDefault<Record<string, unknown>>(USER_PREFS_NS, user.discordId, {});
      res.json({
        theme: dbUser?.theme || "light",
        language: dbUser?.language || "en",
        tourFinished: dbUser?.tourFinished || false,
        notifPrefs: (prefs?.notifPrefs as Record<string, boolean>) || {},
      });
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
      // Transactions have historically been recorded under BOTH id formats
      // (PayPal flow saves user.id, other flows save discordId). Query both and
      // merge so "My payments" reflects every real transaction.
      const ids = new Set<string>([user.discordId, user.id].filter(Boolean));
      const merged: Array<Record<string, unknown>> = [];
      const seen = new Set<string>();
      for (const id of ids) {
        try {
          const rows = (await repos.transactionRepo.getByUserId(id)) as Array<Record<string, unknown>>;
          for (const row of rows || []) {
            const key = String(row.id ?? row.reference ?? row.idempotencyKey ?? `${row.type}:${row.amount}:${row.createdAt}`);
            if (seen.has(key)) continue;
            seen.add(key);
            merged.push(row);
          }
        } catch { /* keep other id results */ }
      }
      merged.sort((a, b) =>
        String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
      );
      res.json(merged);
    } catch {
      res.status(500).json({ message: "Failed to load transactions" });
    }
  });

  // Real per-user usage for the user dashboard (Daily Requests card + sparkline):
  // aggregates today's events from usage_events and a 14-day history.
  app.get("/api/me/usage", requireAuth, async (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const userId = user.discordId || user.id;
      const events = (await repos.usageRepo.getByUser(userId, 1000)) as Array<Record<string, any>>;

      const dayKey = (d: Date) => d.toISOString().slice(0, 10);
      const today = dayKey(new Date());

      let todayCount = 0;
      const byDay = new Map<string, number>();
      const byType: Record<string, number> = {};
      for (const e of events) {
        const ts = e?.timestamp ? new Date(e.timestamp) : null;
        if (!ts || isNaN(ts.getTime())) continue;
        const key = dayKey(ts);
        byDay.set(key, (byDay.get(key) || 0) + 1);
        const type = String(e.type || "ai_call");
        byType[type] = (byType[type] || 0) + 1;
        if (key === today) todayCount++;
      }

      // 30-day history oldest → newest — the dashboard chart offers 7D/14D/30D ranges
      const history: { date: string; count: number }[] = [];
      for (let i = 29; i >= 0; i--) {
        const d = new Date();
        d.setUTCDate(d.getUTCDate() - i);
        const key = dayKey(d);
        history.push({ date: key, count: byDay.get(key) || 0 });
      }

      res.json({ today: todayCount, total: events.length, byType, history });
    } catch {
      res.status(500).json({ message: "Failed to load usage" });
    }
  });
}
