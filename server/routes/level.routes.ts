import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { normalizeComponentsV2Message, validateComponentsV2Message } from "../../shared/config/components-v2.js";
import { auditGuildAction } from "../lib/audit.js";

export function registerLevelRoutes(app: Express): void {
  app.get("/api/levels/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      // Check if there's a setup-level config in guildSettings customSettings or dedicated field
      const settings = (await repos.guildSettingsRepo.getByGuildId(guildId)) as Record<string, unknown> | null;
      const levelSetup = settings?.levelSetup ?? null;
      res.json(levelSetup);
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  app.post("/api/levels/:guildId", requireAuth, requireGuildAccess, requireDashboardPermission("manage_levels"), async (req, res) => {
    try {
      const { guildId } = req.params;
      const body = req.body;
      if (!guildId) return res.status(400).json({ error: "Missing guildId" });

      const existing = (await repos.guildSettingsRepo.getByGuildId(guildId)) as Record<string, unknown> | null;
      const updated = { ...(existing ?? {}), levelSetup: body };
      await repos.guildSettingsRepo.save(guildId, updated);
      await auditGuildAction(req, guildId, "Updated leveling module", body, existing?.levelSetup ?? null);
      res.json({ success: true });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });
}

export function registerCustomActionRoutes(app: Express): void {
  app.get("/api/custom-actions/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const actions = await repos.customActionRepo.getByGuildId(guildId) as Array<Record<string, unknown>>;
      if (!actions?.length) return res.json([]);
      // Actions stored as flat array; each action has config inside
      res.json(actions.map((a) => {
        const cfg = (a.config ?? a) as Record<string, unknown>;
        return { ...cfg, id: a.id ?? cfg.id };
      }));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post("/api/custom-actions/:guildId", requireAuth, requireGuildAccess, requireDashboardPermission("manage_custom_actions"), async (req, res) => {
    try {
      const { guildId } = req.params;
      const { config } = req.body;
      if (!config || typeof config !== "object") return res.status(400).json({ error: "Missing config" });
      if (config.componentsV2 !== undefined) {
        const validation = validateComponentsV2Message(config.componentsV2);
        if ("error" in validation) return res.status(400).json({ error: "INVALID_COMPONENTS_V2", message: validation.error });
        config.componentsV2 = normalizeComponentsV2Message(config.componentsV2);
      }
      const MAX_PANELS = 20;

      const existing = await repos.customActionRepo.getByGuildId(guildId) as Array<Record<string, unknown>>;
      let actions = [...(existing ?? [])];

      const idx = config.id ? actions.findIndex((a) => (a.id ?? (a.config as any)?.id) === config.id) : -1;
      if (idx === -1 && actions.length >= MAX_PANELS) {
        return res.status(400).json({ error: `Maximum of ${MAX_PANELS} action panels per server reached.` });
      }

      const newId = config.id || Date.now().toString();
      config.id = newId;
      const oldAction = idx > -1 ? actions[idx] : null;
      if (idx > -1) {
        actions[idx] = { ...actions[idx], name: config.name || newId, config };
      } else {
        actions.push({ id: newId, name: config.name || newId, config });
      }

      await repos.customActionRepo.save(guildId, actions);

      const botProcess = (global as any).botProcess;
      if (botProcess) botProcess.send({ type: "CUSTOM_ACTION_UPDATE", guildId, panelId: newId });

      await auditGuildAction(req, guildId, idx > -1 ? "Updated custom action" : "Created custom action", config, oldAction ? ((oldAction as any).config ?? oldAction) : null);
      res.json({ success: true, config });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.delete("/api/custom-actions/:guildId/:id", requireAuth, requireGuildAccess, requireDashboardPermission("manage_custom_actions"), async (req, res) => {
    try {
      const { guildId, id } = req.params;
      const existing = await repos.customActionRepo.getByGuildId(guildId) as Array<Record<string, unknown>>;
      const filtered = (existing ?? []).filter((a) => (a.id ?? (a.config as any)?.id) !== id);
      await repos.customActionRepo.save(guildId, filtered);
      await auditGuildAction(req, guildId, "Deleted custom action", { id });
      res.json({ success: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
}
