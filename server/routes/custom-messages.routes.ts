import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import { mergeCustomMessagesConfig } from "../../shared/config/custom-messages-defaults.js";

export function registerCustomMessagesRoutes(app: Express): void {
  // Get custom messages settings
  app.get(
    "/api/custom-messages/:guildId",
    requireAuth,
    requireGuildAccess,
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const stored = await repos.jsonDocumentRepo.getOrDefault("custom_messages", guildId, {});
        res.json(mergeCustomMessagesConfig(stored));
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );

  // Update custom messages settings
  app.post(
    "/api/custom-messages/update",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_custom_messages"),
    async (req: Request, res: Response) => {
      try {
        const { guildId, settings } = req.body;
        if (!guildId) return res.status(400).json({ error: "Missing guildId" });

        const config = mergeCustomMessagesConfig({ ...settings, updatedAt: new Date().toISOString() });
        await repos.jsonDocumentRepo.save("custom_messages", guildId, config);

        const botProcess = (global as any).botProcess;
        if (botProcess) {
          botProcess.send({ type: "CUSTOM_MESSAGES_UPDATE", guildId, config });
        }

        await auditGuildAction(req, guildId, "Updated customized messages configuration", config);
        res.json({ success: true, config });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );

  // Send/Update Verification Panel directly to a Discord channel
  app.post(
    "/api/custom-messages/send-verify",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_custom_messages"),
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.body;
        if (!guildId) return res.status(400).json({ error: "Missing guildId" });

        const stored = await repos.jsonDocumentRepo.getOrDefault("custom_messages", guildId, {});
        const config = mergeCustomMessagesConfig(stored);

        if (!config.verify.channelId) {
          return res.status(400).json({ error: "Please select a target verification channel first." });
        }

        const botProcess = (global as any).botProcess;
        if (!botProcess) {
          return res.status(503).json({ error: "Bot process is currently offline or unreachable." });
        }

        // Send IPC command to the bot to dispatch the verification embed
        botProcess.send({ type: "SEND_VERIFY_PANEL", guildId, config });

        await auditGuildAction(req, guildId, "Dispatched verification panel to channel " + config.verify.channelId, {});
        res.json({ success: true });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );
}
