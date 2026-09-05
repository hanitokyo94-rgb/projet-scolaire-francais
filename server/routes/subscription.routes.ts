import type { Express } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { SubscriptionService } from "../services/subscription.service.js";
import { SubscriptionController } from "../controllers/subscription.controller.js";
import { PaypalController } from "../controllers/paypal.controller.js";
import { ensurePaypalPlans } from "../lib/paypal.js";

export function registerSubscriptionRoutes(app: Express): void {
  // Run expiry check on boot and then every minute
  SubscriptionService.checkExpiredSubs().catch(() => {});
  setInterval(() => SubscriptionService.checkExpiredSubs().catch(() => {}), 60_000);

  // Provision PayPal product + billing plans on boot (idempotent, no-op without keys)
  ensurePaypalPlans().catch(() => {});

  app.get("/api/free-trial/code/:code", requireAuth, SubscriptionController.getFreeTrialByCode);
  app.get("/api/free-trial/:guildId", requireAuth, requireGuildAccess, SubscriptionController.getFreeTrialByGuild);
  app.post("/api/free-trial/:guildId/activate", requireAuth, requireGuildAccess, SubscriptionController.activateFreeTrial);

  app.post("/api/subscriptions/redeem", requireAuth, requireGuildAccess, SubscriptionController.redeemCode);
  app.get("/api/subscriptions/:guildId", requireAuth, requireGuildAccess, SubscriptionController.getSubscription);
  app.get("/api/subscriptions", requireAuth, SubscriptionController.listSubscriptions);
  app.get("/api/mybilling", requireAuth, SubscriptionController.getMyBilling);
  app.post("/api/subscriptions/:guildId/auto-renew", requireAuth, requireGuildAccess, SubscriptionController.setAutoRenew);
  app.delete("/api/subscriptions/:guildId", requireAuth, requireGuildAccess, SubscriptionController.deleteSubscription);

  // ── PayPal ────────────────────────────────────────────────────────────────
  app.get("/api/paypal/config", requireAuth, PaypalController.getConfig);
  app.post("/api/paypal/subscriptions/:guildId/activate", requireAuth, requireGuildAccess, PaypalController.activateSubscription);
  app.get("/api/paypal/subscriptions/:guildId/details", requireAuth, requireGuildAccess, PaypalController.getDetails);
  app.post("/api/paypal/subscriptions/:guildId/cancel", requireAuth, requireGuildAccess, PaypalController.cancelSubscription);
  app.post("/api/paypal/webhook", PaypalController.webhook);
}
