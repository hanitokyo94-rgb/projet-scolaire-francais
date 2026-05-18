import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess, getProtectionSettings, saveProtectionSettings } from "./helpers.js";

export function registerProtectionRoutes(app: Express): void {
  app.get("/api/protection/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const allSettings = getProtectionSettings();
      res.json(allSettings[guildId] || null);
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  app.post("/api/protection/update", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId, settings } = req.body;
      if (!guildId) return res.status(400).json({ error: "Missing guildId" });
      const allSettings = getProtectionSettings();
      allSettings[guildId] = settings;
      const success = saveProtectionSettings(allSettings);
      if (success) res.json({ success: true });
      else res.status(500).json({ error: "Failed to save protection settings" });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });
}
