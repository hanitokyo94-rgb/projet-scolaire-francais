import type { Express } from "express";
import { requireAuth } from "./helpers.js";
import { requireGlobalAdmin } from "../middleware/require-admin.js";
import { AdminBillingController } from "../controllers/admin-billing.controller.js";

/**
 * Phase 5: Admin billing operations — refunds, manual credit adjustments, etc.
 * All routes require global admin privileges.
 */
export function registerAdminBillingRoutes(app: Express): void {
  // Plans CRUD (Phase 8)
  app.get("/api/admin/plans", requireAuth, requireGlobalAdmin, AdminBillingController.getPlans);
  app.get("/api/admin/plans/:code", requireAuth, requireGlobalAdmin, AdminBillingController.getPlan);
  app.put("/api/admin/plans/:code", requireAuth, requireGlobalAdmin, AdminBillingController.updatePlan);

  // Operation Costs CRUD (Phase 8)
  app.get("/api/admin/op-costs", requireAuth, requireGlobalAdmin, AdminBillingController.getOpCosts);
  app.put("/api/admin/op-costs/:key", requireAuth, requireGlobalAdmin, AdminBillingController.updateOpCost);

  // Model Tiers CRUD (Phase 8)
  app.get("/api/admin/model-tiers", requireAuth, requireGlobalAdmin, AdminBillingController.getModelTiers);
  app.put("/api/admin/model-tiers/:tier", requireAuth, requireGlobalAdmin, AdminBillingController.updateModelTier);

  // Top-Up Packages CRUD (Phase 8)
  app.get("/api/admin/topup-packages", requireAuth, requireGlobalAdmin, AdminBillingController.getTopupPackages);
  app.post("/api/admin/topup-packages", requireAuth, requireGlobalAdmin, AdminBillingController.createTopupPackage);
  app.delete("/api/admin/topup-packages/:id", requireAuth, requireGlobalAdmin, AdminBillingController.deleteTopupPackage);

  // Discount Codes CRUD (Phase 8)
  app.get("/api/admin/discount-codes", requireAuth, requireGlobalAdmin, AdminBillingController.getDiscountCodes);
  app.get("/api/admin/discount-codes/:code", requireAuth, requireGlobalAdmin, AdminBillingController.getDiscountCode);
  app.post("/api/admin/discount-codes", requireAuth, requireGlobalAdmin, AdminBillingController.createDiscountCode);
  app.delete("/api/admin/discount-codes/:code", requireAuth, requireGlobalAdmin, AdminBillingController.deleteDiscountCode);
  app.get("/api/admin/discount-codes/:code/redemptions", requireAuth, requireGlobalAdmin, AdminBillingController.getDiscountCodeRedemptions);

  // Billing Config (Phase 8)
  app.get("/api/admin/billing-config", requireAuth, requireGlobalAdmin, AdminBillingController.getBillingConfig);
  app.put("/api/admin/billing-config", requireAuth, requireGlobalAdmin, AdminBillingController.updateBillingConfig);

  // Refunds (Phase 5)
  app.post("/api/admin/refund", requireAuth, requireGlobalAdmin, AdminBillingController.refund);

  // Manual Credit Adjustment
  app.post("/api/admin/adjust-credit", requireAuth, requireGlobalAdmin, AdminBillingController.adjustCredit);
}
