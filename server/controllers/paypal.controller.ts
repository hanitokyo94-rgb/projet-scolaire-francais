import { Request, Response } from "express";
import crypto from "crypto";
import { repos } from "../../shared/repos/registry.js";
import { SubscriptionService } from "../services/subscription.service.js";
import { fetchGuildOwnerId } from "../lib/dashboard-permissions.js";
import {
  ensurePaypalPlans,
  getProvisionedPlans,
  getSubscription,
  cancelPaypalSubscription,
  verifyWebhookSignature,
  isPaypalConfigured,
  planKeyFor,
} from "../lib/paypal.js";

export class PaypalController {
  static async getConfig(req: Request, res: Response) {
    try {
      if (!isPaypalConfigured()) return res.status(503).json({ error: "paypal_unavailable" });
      const plan = String(req.query.plan || "");
      const yearly = String(req.query.yearly || "") === "true";
      const key = planKeyFor(plan, yearly);
      if (!key) return res.status(400).json({ error: "invalid_plan" });
      const provisioned = (await getProvisionedPlans()) || (await ensurePaypalPlans());
      const planId = provisioned?.plans?.[key];
      if (!planId) return res.status(503).json({ error: "plan_not_provisioned" });
      res.json({ clientId: process.env.PAYPAL_CLIENT_ID, planId });
    } catch (error: any) { res.status(500).json({ error: "Internal server error" }); }
  }

  static async activateSubscription(req: Request, res: Response) {
    try {
      if (!isPaypalConfigured()) return res.status(503).json({ error: "paypal_unavailable" });
      const { guildId } = req.params;
      const { subscriptionID, plan, yearly, guildName, discountCode } = req.body || {};
      const user = (req as any).user;
      if (!subscriptionID || !plan) return res.status(400).json({ error: "missing_fields" });

      const key = planKeyFor(plan, Boolean(yearly));
      if (!key) return res.status(400).json({ error: "invalid_plan" });

      const provisioned = (await getProvisionedPlans()) || (await ensurePaypalPlans());
      const expectedPlanId = provisioned?.plans?.[key];
      if (!expectedPlanId) return res.status(503).json({ error: "plan_not_provisioned" });

      const remote = await getSubscription(subscriptionID);
      if (remote.status !== "ACTIVE" && remote.status !== "APPROVED") {
        return res.status(400).json({ error: "subscription_not_active" });
      }
      if (remote.plan_id !== expectedPlanId) {
        return res.status(400).json({ error: "plan_mismatch" });
      }

      const existing = (await repos.subscriptionRepo.getByGuildId(guildId)) as Record<string, unknown> | null;
      if (existing && existing.status === "active") {
        return res.status(400).json({ error: "already_subscribed" });
      }

      const isMaxPlan = plan.toLowerCase() === "max";
      const durationDays = yearly ? 365 : 30;
      const now = new Date();
      const expiresAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
      const subscription = {
        id: crypto.randomUUID(), code: `PAYPAL-${subscriptionID}`, plan: yearly ? "yearly" : "monthly",
        durationDays, price: yearly ? "yearly" : "monthly", guildId, guildName: guildName || guildId,
        userId: user.discordId || user.id, userName: user.username,
        activatedAt: now.toISOString(), expiresAt: expiresAt.toISOString(), status: "active",
        currentPeriodStart: now.toISOString(), currentPeriodEnd: expiresAt.toISOString(),
        planCode: isMaxPlan ? "max" : "pro",
        provider: "paypal", paypalSubscriptionId: subscriptionID,
      };

      const guildSettings = ((await repos.guildSettingsRepo.getByGuildId(guildId)) as Record<string, unknown> | null) ?? {};
      guildSettings.plan = isMaxPlan ? "MAX" : "PRO";
      if (guildName) guildSettings.name = guildName;
      await repos.guildSettingsRepo.save(guildId, guildSettings);

      await repos.subscriptionRepo.save(subscription);

      // Record discount code redemption if applied
      if (discountCode) {
        try {
          await repos.discountCodeRepo.recordRedemption(discountCode, {
            userId: user.id,
            guildId,
          });
        } catch (err) {
          console.error("[PayPal] Discount redemption recording failed:", err);
        }
      }

      await SubscriptionService.grantSubscriptionCredit(guildId, subscription.planCode as string, subscriptionID, subscriptionID);

      try {
        await repos.transactionRepo.add({
          userId: user.id, guildId, type: "subscription",
          amount: "0", balanceAfter: "0",
          description: `PayPal ${isMaxPlan ? "MAX" : "PRO"} ${yearly ? "yearly" : "monthly"}${discountCode ? ` (discount: ${discountCode})` : ""}`,
          reference: subscriptionID, idempotencyKey: subscriptionID,
        });
      } catch (e) { console.error("[PayPal] transaction record failed:", e); }

      try {
        const ownerId = (await fetchGuildOwnerId(guildId)) || user.discordId || user.id;
        SubscriptionService.syncDiscordRoles(ownerId, isMaxPlan);
      } catch (err) {
        console.error("[PayPal] Failed to sync roles for guild owner:", err);
      }

      res.json({ success: true, subscription });
    } catch (error: any) {
      console.error("[PayPal] activate error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }

  static async getDetails(req: Request, res: Response) {
    try {
      const { guildId } = req.params;
      const sub = (await repos.subscriptionRepo.getByGuildId(guildId)) as Record<string, any> | null;
      if (!sub) return res.json({ provider: null, cancelAtPeriodEnd: false });

      const cancelAtPeriodEnd = Boolean(sub.cancelAtPeriodEnd);

      if (sub.provider === "paypal" && sub.paypalSubscriptionId && isPaypalConfigured()) {
        try {
          const remote = await getSubscription(sub.paypalSubscriptionId);
          return res.json({
            provider: "paypal",
            status: remote.status,
            nextBillingTime: remote.billing_info?.next_billing_time ?? null,
            cancelAtPeriodEnd,
          });
        } catch {
          return res.json({ provider: "paypal", status: sub.status, nextBillingTime: null, cancelAtPeriodEnd });
        }
      }

      const provider = String(sub.code || "").startsWith("FREE") ? "trial" : "code";
      res.json({ provider, cancelAtPeriodEnd });
    } catch (error: any) { res.status(500).json({ error: "Internal server error" }); }
  }

  static async cancelSubscription(req: Request, res: Response) {
    try {
      const { guildId } = req.params;
      const sub = (await repos.subscriptionRepo.getByGuildId(guildId)) as Record<string, any> | null;
      if (!sub || sub.status !== "active") return res.status(404).json({ error: "no_active_subscription" });

      if (sub.provider === "paypal" && sub.paypalSubscriptionId) {
        await cancelPaypalSubscription(sub.paypalSubscriptionId, "User requested cancel");
      }

      await repos.subscriptionRepo.save({ ...sub, cancelAtPeriodEnd: true });
      res.json({ success: true, cancelAtPeriodEnd: true, expiresAt: sub.expiresAt });
    } catch (error: any) {
      console.error("[PayPal] cancel error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }

  static async webhook(req: Request, res: Response) {
    try {
      const raw = (req as any).rawBody ?? JSON.stringify(req.body);
      const ok = await verifyWebhookSignature(req.headers as any, raw);
      if (!ok) return res.status(400).json({ error: "invalid_signature" });

      const event = req.body || {};
      const type = event.event_type as string;
      const resource = event.resource || {};
      const subId = resource.billing_agreement_id || resource.id;
      if (!subId) return res.json({ received: true });

      const all = await repos.subscriptionRepo.getAll();
      const sub = ((all.subscriptions || []) as Array<Record<string, any>>)
        .find((s) => s.paypalSubscriptionId === subId);
      if (!sub) return res.json({ received: true });

      if (type === "PAYMENT.SALE.COMPLETED" || type === "BILLING.SUBSCRIPTION.ACTIVATED") {
        const base = new Date();
        const days = sub.durationDays || 30;
        const expiresAt = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
        await repos.subscriptionRepo.save({
          ...sub, status: "active",
          expiresAt: expiresAt.toISOString(), currentPeriodEnd: expiresAt.toISOString(),
          currentPeriodStart: base.toISOString(),
        });

        const periodKey = `${subId}:${base.toISOString().split('T')[0]}`;
        await SubscriptionService.grantSubscriptionCredit(sub.guildId, sub.planCode || "free", periodKey, subId);

        const gs = (await repos.guildSettingsRepo.getByGuildId(sub.guildId)) as Record<string, unknown> | null;
        if (gs && gs.plan === "free") {
          gs.plan = sub.planCode === "max" ? "MAX" : "PRO";
          await repos.guildSettingsRepo.save(sub.guildId, gs);
        }
        try {
          const ownerId = await fetchGuildOwnerId(sub.guildId as string);
          if (ownerId) {
            SubscriptionService.syncDiscordRoles(ownerId, sub.planCode === "max");
          }
        } catch (err) {
          console.error("[Webhook] Failed to sync roles for guild owner:", err);
        }
      } else if (type === "BILLING.SUBSCRIPTION.CANCELLED") {
        await repos.subscriptionRepo.save({ ...sub, cancelAtPeriodEnd: true });
      } else if (
        type === "BILLING.SUBSCRIPTION.EXPIRED" ||
        type === "BILLING.SUBSCRIPTION.SUSPENDED"
      ) {
        await repos.subscriptionRepo.save({ ...sub, status: "expired" });
        const gs = (await repos.guildSettingsRepo.getByGuildId(sub.guildId)) as Record<string, unknown> | null;
        if (gs) {
          gs.plan = "free";
          await repos.guildSettingsRepo.save(sub.guildId, gs);
        }
        try {
          const ownerId = await fetchGuildOwnerId(sub.guildId as string);
          if (ownerId) {
            SubscriptionService.removeDiscordRoles(ownerId);
          }
        } catch (err) {
          console.error("[Webhook] Failed to remove roles for guild owner:", err);
        }
      }

      res.json({ received: true });
    } catch (error: any) {
      console.error("[PayPal] webhook error:", error);
      res.status(500).json({ error: "webhook_error" });
    }
  }
}
