import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";

export function registerSettingsRoutes(app: Express): void {
  app.get("/api/settings/get", requireAuth, async (req, res) => {
    try {
      const all = await repos.guildSettingsRepo.getAll();
      res.json(all);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/settings/update", requireAuth as any, requireGuildAccess as any, requireDashboardPermission("manage_server_setup") as any, async (req: Request, res: Response) => {
    const { guildId, ...data } = req.body;
    try {
      if (!guildId) return res.status(400).json({ error: "guildId is required" });
      const existing = await repos.guildSettingsRepo.getByGuildId(guildId) as any || {};
      const updated = {
        ...existing,
        ...data,
        guildId,
      };
      await repos.guildSettingsRepo.save(guildId, updated);
      res.json({ success: true, settings: updated });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/settings/export", requireAuth, async (req: Request, res: Response) => {
    try {
      const all = await repos.guildSettingsRepo.getAll();
      res.json(all);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
}
