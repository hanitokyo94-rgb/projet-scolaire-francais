import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import { mergeIslamicConfig } from "../../shared/config/islamic-defaults.js";

// Islamic system (Adan / Adkar / Quran) — per-guild settings storage.
// One jsonb document per guild (namespace "islamic_settings"); the bot is
// pushed ISLAMIC_UPDATE over IPC right after a save so schedule changes
// apply immediately without a restart.
const NS = "islamic_settings";

export function registerIslamicRoutes(app: Express): void {
  app.get(
    "/api/islamic/:guildId",
    requireAuth,
    requireGuildAccess,
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const stored = await repos.jsonDocumentRepo.getOrDefault(NS, guildId, {});
        res.json(mergeIslamicConfig(stored));
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  app.post(
    "/api/islamic/:guildId/update",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_adan"),
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const settings = req.body?.settings ?? req.body;
        const config = mergeIslamicConfig({
          ...settings,
          updatedAt: new Date().toISOString(),
        });
        await repos.jsonDocumentRepo.save(NS, guildId, config);
        await auditGuildAction(req, guildId, "Updated Islamic system settings", {
          adan: config.adan.enabled,
          adkar: config.adkar.autoPostEnabled,
          quran: config.quran.ayahOfDayEnabled,
        });
        // Live-push to the bot: drops its config cache instantly.
        const botProcess = (global as any).botProcess;
        if (botProcess) {
          botProcess.send({ type: "ISLAMIC_UPDATE", guildId });
        }
        res.json({ success: true, config });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );
}
