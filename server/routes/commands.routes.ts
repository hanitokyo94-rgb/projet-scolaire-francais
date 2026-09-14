import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import {
  mergeCommandsSettings,
} from "../../shared/config/commands-defaults.js";

// Commands system — per-guild command management storage.
// One jsonb document per guild (key "commands_settings"), same pattern as
// streak_settings: GET merges stored overrides over the built-in catalog,
// POST validates, stamps updatedAt, saves and writes an audit line.
const NS = "commands_settings";

export function registerCommandsRoutes(app: Express): void {
  app.get(
    "/api/commands/settings/:guildId",
    requireAuth,
    requireGuildAccess,
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const stored = await repos.jsonDocumentRepo.getOrDefault(NS, guildId, {});
        res.json(mergeCommandsSettings(stored));
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  app.post(
    "/api/commands/settings/update",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_commands"),
    async (req: Request, res: Response) => {
      try {
        const { guildId, settings } = req.body;
        if (!guildId) return res.status(400).json({ error: "Missing guildId" });
        const config = mergeCommandsSettings({
          ...settings,
          updatedAt: new Date().toISOString(),
        });
        await repos.jsonDocumentRepo.save(NS, guildId, config);
        await auditGuildAction(req, guildId, "Updated commands settings", {
          count: config.commands.length,
        });
        // Push the update to the live bot process: it drops its config cache
        // and re-registers the guild's slash commands (aliases included).
        const botProcess = (global as any).botProcess;
        if (botProcess) {
          botProcess.send({ type: "COMMANDS_UPDATE", guildId });
        }
        res.json({ success: true, config });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );
}
