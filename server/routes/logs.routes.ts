import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess, DISCORD_API_URL } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import { mergeLogsConfig, LogsConfig } from "../../shared/config/logs-defaults.js";

export function registerLogsRoutes(app: Express): void {
  // Read per-guild logs config
  app.get("/api/logs/:guildId", requireAuth, requireGuildAccess, async (req: Request, res: Response) => {
    try {
      const { guildId } = req.params;
      const stored = await repos.jsonDocumentRepo.getOrDefault("server_logs", guildId, {});
      res.json(mergeLogsConfig(stored));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Save per-guild logs config + notify the running bot via IPC
  app.post(
    "/api/logs/update",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_logs"),
    async (req: Request, res: Response) => {
      try {
        const { guildId, settings } = req.body;
        if (!guildId) return res.status(400).json({ error: "Missing guildId" });

        const config = mergeLogsConfig({ ...settings, updatedAt: new Date().toISOString() });
        await repos.jsonDocumentRepo.save("server_logs", guildId, config);

        const botProcess = (global as any).botProcess;
        if (botProcess) {
          botProcess.send({ type: "LOGS_UPDATE", guildId, config });
        }

        await auditGuildAction(req, guildId, "Updated server logging configuration", config);
        res.json({ success: true, config });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );

  // Send a test log to the configured channels
  app.post(
    "/api/logs/test",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_logs"),
    async (req: any, res: Response) => {
      try {
        const { guildId } = req.body;
        if (!guildId) return res.status(400).json({ error: "Missing guildId" });

        const botProcess = (global as any).botProcess;
        if (botProcess) {
          botProcess.send({
            type: "LOGS_TEST",
            guildId,
            userId: req.user?.discordId || req.user?.id
          });
          res.json({ success: true, message: "Test log event dispatched to bot process." });
        } else {
          res.status(503).json({ error: "Bot process offline" });
        }
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );

  // Health and Metrics endpoint
  app.get(
    "/api/logs/status/:guildId",
    requireAuth,
    requireGuildAccess,
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const stored = await repos.jsonDocumentRepo.getOrDefault("server_logs", guildId, {});
        const config = mergeLogsConfig(stored);

        // Standard validation: Count active/configured logging channels
        const activeChannels = Object.entries(config.channels)
          .filter(([_, channelId]) => !!channelId)
          .map(([category, channelId]) => ({ category, channelId }));

        res.json({
          enabled: config.enabled,
          locale: config.locale,
          embedStyle: config.embedStyle,
          ignoredChannelsCount: config.ignoredChannels.length,
          ignoredRolesCount: config.ignoredRoles.length,
          webhookMode: config.webhookMode,
          verbosity: config.verbosity,
          activeChannels,
          warnings: activeChannels.length === 0 && config.enabled
            ? ["No log channels are configured. Enable at least one category to receive logs."]
            : []
        });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );
}
