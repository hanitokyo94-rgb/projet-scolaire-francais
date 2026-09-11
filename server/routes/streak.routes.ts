import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import {
  mergeStreakSettings,
} from "../../shared/config/streak-defaults.js";

// Streak system — per-guild settings storage.
// One jsonb document per guild (key "streak_settings"), same pattern as
// color_roles_settings: GET merges stored over defaults, POST validates,
// stamps updatedAt, saves and writes an audit line.
const NS = "streak_settings";

export function registerStreakRoutes(app: Express): void {
  app.get(
    "/api/streak/settings/:guildId",
    requireAuth,
    requireGuildAccess,
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const stored = await repos.jsonDocumentRepo.getOrDefault(NS, guildId, {});
        res.json(mergeStreakSettings(stored));
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  app.post(
    "/api/streak/settings/update",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_streak"),
    async (req: Request, res: Response) => {
      try {
        const { guildId, settings } = req.body;
        if (!guildId) return res.status(400).json({ error: "Missing guildId" });
        const config = mergeStreakSettings({
          ...settings,
          updatedAt: new Date().toISOString(),
        });
        await repos.jsonDocumentRepo.save(NS, guildId, config);
        await auditGuildAction(req, guildId, "Updated streak settings", config);
        res.json({ success: true, config });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );
}
