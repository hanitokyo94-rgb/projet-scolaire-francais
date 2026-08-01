import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import { mergeApplicationsConfig } from "../../shared/config/applications-defaults.js";
import { resolveGuildPlan, isWithinPanelLimit } from "../../shared/entitlements.js";

export function registerApplicationsRoutes(app: Express): void {
  // Read per-guild applications config
  app.get(
    "/api/applications/:guildId",
    requireAuth,
    requireGuildAccess,
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const stored = await repos.jsonDocumentRepo.getOrDefault("applications", guildId, {});
        res.json(mergeApplicationsConfig(stored));
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );

  // Save per-guild applications config + notify bot
  app.post(
    "/api/applications/update",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_applications"),
    async (req: Request, res: Response) => {
      try {
        const { guildId, settings } = req.body;
        if (!guildId) return res.status(400).json({ error: "Missing guildId" });

        // Phase 4: gate on application panel limit when adding new panels (dark-launched)
        const stored = (await repos.jsonDocumentRepo.getOrDefault("applications", guildId, {})) as Record<string, any>;
        const oldPanels = Array.isArray(stored.panels) ? stored.panels : [];
        const newPanels = Array.isArray(settings.panels) ? settings.panels : [];
        if (newPanels.length > oldPanels.length) {
          const plan = await resolveGuildPlan(guildId);
          const { allowed, limit } = await isWithinPanelLimit(plan, "applicationPanel", newPanels.length - 1);
          if (!allowed) {
            return res.status(403).json({
              error: "PLAN_LIMIT_REACHED",
              message: `Your plan allows up to ${limit} application panel(s). Upgrade to add more.`,
              limit,
            });
          }
        }

        const config = mergeApplicationsConfig({ ...settings, updatedAt: new Date().toISOString() });
        await repos.jsonDocumentRepo.save("applications", guildId, config);

        const botProcess = (global as any).botProcess;
        if (botProcess) {
          botProcess.send({ type: "APPLICATIONS_UPDATE", guildId, config });
        }

        await auditGuildAction(req, guildId, "Updated applications configuration", config);
        res.json({ success: true, config });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );

  // Dispatch/send application panel to discord channel
  app.post(
    "/api/applications/send-panel",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_applications"),
    async (req: Request, res: Response) => {
      try {
        const { guildId, panelId } = req.body;
        if (!guildId || !panelId) return res.status(400).json({ error: "Missing guildId or panelId" });

        const stored = await repos.jsonDocumentRepo.getOrDefault("applications", guildId, {});
        const config = mergeApplicationsConfig(stored);
        const panel = config.panels.find((p) => p.id === panelId);

        if (!panel) return res.status(404).json({ error: "Panel not found" });

        const botProcess = (global as any).botProcess;
        if (botProcess) {
          botProcess.send({ type: "SEND_APPLICATION_PANEL", guildId, panel });
          res.json({ success: true });
        } else {
          res.status(503).json({ error: "Discord bot process is not active or available" });
        }
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );
}
