import type { Express } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import { mergeTempVoiceConfig } from "../../shared/config/temp-voice-defaults.js";

export function registerTempVoiceRoutes(app: Express): void {
  // Read per-guild temp voice config (merged onto defaults so shape is complete)
  app.get("/api/tempvoice/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const stored = await repos.tempVoiceConfigRepo.getByGuildId(guildId);
      res.json(mergeTempVoiceConfig(stored));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Save per-guild temp voice config + notify the running bot via IPC
  app.post(
    "/api/tempvoice/update",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_tempvoice"),
    async (req, res) => {
      try {
        const { guildId, settings } = req.body;
        if (!guildId) return res.status(400).json({ error: "Missing guildId" });

        const config = mergeTempVoiceConfig({ ...settings, updatedAt: new Date().toISOString() });
        await repos.tempVoiceConfigRepo.save(guildId, config);

        const botProcess = (global as any).botProcess;
        if (botProcess) {
          botProcess.send({ type: "TEMP_VOICE_UPDATE", guildId, config });
        }

        await auditGuildAction(req, guildId, "Updated temp voice module", config);
        res.json({ success: true, config });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );
}
