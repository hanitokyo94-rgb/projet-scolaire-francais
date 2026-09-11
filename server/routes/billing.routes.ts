import type { Express, Response, NextFunction } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { BillingController } from "../controllers/billing.controller.js";

// SECURITY: transfer/delete are destructive, guild-wide billing operations.
// The old chain (requireAuth + requireGuildAccess) let a delegated manager with
// a single narrow scope (e.g. manage_streak) wipe or move ALL guild billing
// data. Mirror the rollback.routes.ts guard: only owners / Discord
// administrators / global admins (isFullAccess) may run them.
async function requireFullAccess(req: any, res: Response, next: NextFunction): Promise<void> {
  const guildId = req.params.guildId || req.body?.guildId || (req.query?.guildId as string);
  if (guildId === "default_server") {
    res.status(403).json({ error: "DESTRUCTIVE_ACTION_RESTRICTED" });
    return;
  }
  try {
    const { buildPermissionContext } = await import("../lib/dashboard-permissions.js");
    const ctx = await buildPermissionContext(req, guildId);
    req.permissionContext = ctx;
    if (ctx.isFullAccess) return next();
    res.status(403).json({
      error: "DESTRUCTIVE_ACTION_RESTRICTED",
      message: "Only server owners or Discord administrators can transfer or delete guild billing data.",
    });
  } catch (err: any) {
    res.status(500).json({ error: "Permission check failed", message: err?.message });
  }
}

export function registerBillingRoutes(app: Express): void {
  app.post("/api/discount/validate", requireAuth, BillingController.validateDiscount);
  app.post("/api/redeem-credit", requireAuth, requireGuildAccess, BillingController.redeemCredit);
  app.get("/api/billing/:guildId/balance", requireAuth, requireGuildAccess, BillingController.getBalance);
  app.get("/api/billing/:guildId/credit-history", requireAuth, requireGuildAccess, BillingController.getCreditHistory);
  app.get("/api/billing/:guildId/activity", requireAuth, requireGuildAccess, BillingController.getActivity);
  app.get("/api/billing/:guildId/usage-logs", requireAuth, requireGuildAccess, BillingController.getUsageLogs);
  app.get("/api/billing/:guildId/analytics", requireAuth, requireGuildAccess, BillingController.getAnalytics);
  app.get("/api/billing/:guildId/export/transactions", requireAuth, requireGuildAccess, BillingController.exportTransactions);
  app.get("/api/billing/:guildId/export/usage", requireAuth, requireGuildAccess, BillingController.exportUsage);
  app.get("/api/billing/plans", requireAuth, BillingController.getPlans);
  app.get("/api/billing/model-tiers", requireAuth, BillingController.getModelTiers);
  app.get("/api/billing/:guildId/transfer-status", requireAuth, requireGuildAccess, BillingController.getTransferStatus);
  app.post("/api/billing/:guildId/transfer", requireAuth, requireGuildAccess, requireFullAccess, BillingController.transferData);
  app.delete("/api/billing/:guildId/delete", requireAuth, requireGuildAccess, requireFullAccess, BillingController.deleteGuildData);
}
