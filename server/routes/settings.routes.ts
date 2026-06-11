import type { Express, Request, Response } from "express";
import { requireAuth } from "./helpers.js";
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

  app.get("/api/settings/export", requireAuth, async (req: Request, res: Response) => {
    try {
      const all = await repos.guildSettingsRepo.getAll();
      res.json(all);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
}
