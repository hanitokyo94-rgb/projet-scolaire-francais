import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import { resolveGuildPlan, isFeatureAllowed } from "../../shared/entitlements.js";
import { PremiumGatesService } from "../services/premium-gates.service.js";

export function registerProtectionRoutes(app: Express): void {
  app.get("/api/protection/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const cfg = await repos.protectionRepo.getByGuildId(guildId);
      res.json(cfg ?? null);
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
      await auditGuildAction(req, guildId, "Updated protection module", settings);
      res.json({ success: true });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });
}
