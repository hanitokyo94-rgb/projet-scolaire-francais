import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { repos } from "../../shared/repos/registry.js";

export function registerProtectionRoutes(app: Express): void {
  app.get("/api/protection/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const cfg = await repos.protectionRepo.getByGuildId(guildId);
      res.json(cfg ?? null);
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  app.post("/api/protection/update", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId, settings } = req.body;
      if (!guildId) return res.status(400).json({ error: "Missing guildId" });
      await repos.protectionRepo.save(guildId, settings);
      res.json({ success: true });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });
}
