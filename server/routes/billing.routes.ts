import type { Express } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { BillingController } from "../controllers/billing.controller.js";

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
  app.post("/api/billing/:guildId/transfer", requireAuth, requireGuildAccess, BillingController.transferData);
  app.delete("/api/billing/:guildId/delete", requireAuth, requireGuildAccess, BillingController.deleteGuildData);
}
