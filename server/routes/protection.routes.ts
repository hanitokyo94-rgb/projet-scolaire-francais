import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import { resolveGuildPlan, isFeatureAllowed } from "../../shared/entitlements.js";
import { PremiumGatesService } from "../services/premium-gates.service.js";

import { DEFAULT_WORD_FILTER_LISTS, SENSITIVITY_LEVELS } from "../../shared/config/word-filter-defaults.js";

export function registerProtectionRoutes(app: Express): void {
  app.get("/api/protection/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const cfg = await repos.protectionRepo.getByGuildId(guildId);
      res.json(cfg ?? null);
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  app.get("/api/protection/:guildId/word-filter", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      let customWords = { mild: [] as string[], profanity: [] as string[], slur: [] as string[] };
      try {
        customWords = await repos.wordFilterRepo.getByGuildId(guildId);
      } catch { /* DB table may be migrating */ }

      res.json({
        custom: customWords,
        defaults: DEFAULT_WORD_FILTER_LISTS,
        sensitivityLevels: SENSITIVITY_LEVELS,
      });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  app.post("/api/protection/update", requireAuth, requireGuildAccess, requireDashboardPermission("manage_protection"), async (req, res) => {
    try {
      const { guildId, settings } = req.body;
      if (!guildId) return res.status(400).json({ error: "Missing guildId" });

      // Phase 4: gate advanced protection on the plan's advancedProtection entitlement (dark-launched).
      // Admin premium-gates override (page freed) beats the plan entitlement.
      const plan = await resolveGuildPlan(guildId);
      const allowed = (await isFeatureAllowed(plan, "advancedProtection"))
        || (await PremiumGatesService.isFreed("protection"));
      if (!allowed) {
        return res.status(403).json({
          error: "FEATURE_NOT_AVAILABLE",
          message: "Advanced protection is not available on your plan. Upgrade to unlock this feature.",
        });
      }

      await repos.protectionRepo.save(guildId, settings);

      if (settings?.antiSwear) {
        try {
          await repos.wordFilterRepo.syncAll(guildId, {
            mild: Array.isArray(settings.antiSwear.mildWords) ? settings.antiSwear.mildWords : [],
            profanity: Array.isArray(settings.antiSwear.profanityWords) ? settings.antiSwear.profanityWords : [],
            slur: Array.isArray(settings.antiSwear.slurWords) ? settings.antiSwear.slurWords : [],
          });
        } catch (e: any) {
          console.warn("[WordFilter] Failed to sync wordFilterRepo:", e.message);
        }
      }

      await auditGuildAction(req, guildId, "Updated protection module", settings);
      res.json({ success: true });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });
}
