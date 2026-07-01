import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import { mergeAutoSystemsConfig } from "../../shared/config/auto-systems-defaults.js";

export function registerAutoSystemsRoutes(app: Express): void {
  // Read per-guild auto systems config
  app.get(
    "/api/auto-systems/:guildId",
    requireAuth,
    requireGuildAccess,
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const stored = await repos.jsonDocumentRepo.getOrDefault("auto_systems", guildId, {});
        res.json(mergeAutoSystemsConfig(stored));
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );

  // Save per-guild auto systems config + notify the running bot via IPC
  app.post(
    "/api/auto-systems/update",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_auto_systems"),
    async (req: Request, res: Response) => {
      try {
        const { guildId, settings } = req.body;
        if (!guildId) return res.status(400).json({ error: "Missing guildId" });

        const config = mergeAutoSystemsConfig({ ...settings, updatedAt: new Date().toISOString() });
        await repos.jsonDocumentRepo.save("auto_systems", guildId, config);

        const botProcess = (global as any).botProcess;
        if (botProcess) {
          botProcess.send({ type: "AUTO_SYSTEMS_UPDATE", guildId, config });
        }

        await auditGuildAction(req, guildId, "Updated auto systems configuration", config);
        res.json({ success: true, config });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );
}
