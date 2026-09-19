import { Request, Response } from "express";
import crypto from "crypto";
import { repos } from "../../shared/repos/registry.js";
import { SubscriptionService } from "../services/subscription.service.js";
import { fetchGuildOwnerId } from "../lib/dashboard-permissions.js";
import { cancelPaypalSubscription, isPaypalConfigured } from "../lib/paypal.js";
import { getDiscordToken, fetchUserGuilds } from "../lib/auth.js";
import { pgJsonDocuments } from "../db/postgres/repos/pg-json-document.repo.js";

export class SubscriptionController {
  static async getFreeTrialByCode(req: Request, res: Response) {
    try {
      const code = req.params.code.trim().toUpperCase();
      const freeData = await SubscriptionService.loadFreeTrials();
      const trial = Object.values(freeData.trials || {}).find((item: any) => item.code === code) || null;
      res.json({ trial });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  }

  static async getFreeTrialByGuild(req: Request, res: Response) {
    try {
      const { guildId } = req.params;
      const freeData = await SubscriptionService.loadFreeTrials();
      res.json({ trial: freeData.trials?.[guildId] || null });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  }

  static async activateFreeTrial(req: Request, res: Response) {
    try {
      const { guildId } = req.params;
      const { guildName } = req.body || {};
      const user = (req as any).user;
      const userId = user?.discordId || user?.id;

      const settings = ((await repos.guildSettingsRepo.getByGuildId(guildId)) as Record<string, any> | null) ?? {};
      if (settings.usedFreeTrial) return res.status(400).json({ error: "trial_used" });

      const existing = (await repos.subscriptionRepo.getByGuildId(guildId)) as Record<string, unknown> | null;
      if (existing && existing.status === "active") return res.status(400).json({ error: "already_subscribed" });

      const now = new Date();
      const expiresAt = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
      const subscription = {
        id: crypto.randomUUID(), code: "FREE-TRIAL", plan: "monthly", durationDays: 3,
        price: "Free", guildId, guildName: guildName || guildId,
        userId, userName: user?.username || userId,
        activatedAt: now.toISOString(), expiresAt: expiresAt.toISOString(), status: "active",
        currentPeriodStart: now.toISOString(), currentPeriodEnd: expiresAt.toISOString(),
        planCode: "monthly", isTrial: true,
      };
      settings.plan = "PRO";
      settings.usedFreeTrial = true;
      if (guildName) settings.name = guildName;
      await repos.guildSettingsRepo.save(guildId, settings);

      await repos.subscriptionRepo.save(subscription);

      // Idempotent trial grant: ensures even under high concurrency, trial credit is granted EXACTLY ONCE per guild
      const trialGrantKey = `trial-grant:${guildId}`;
      await SubscriptionService.grantSubscriptionCredit(guildId, subscription.planCode as string, trialGrantKey, "FREE-TRIAL");

      try {
        const freeData = await SubscriptionService.loadFreeTrials();
        freeData.trials = freeData.trials || {};
        freeData.trials[guildId] = {
          code: "FREE-TRIAL", guildId, userId, activated: true,
          activatedAt: now.toISOString(), expiresAt: expiresAt.toISOString(),
        };
        await pgJsonDocuments.save("free_trials", "trials", freeData);
      } catch (e) { console.error("[FreeTrial] failed to record trial doc:", e); }

      res.json({ success: true, subscription });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async redeemCode(req: Request, res: Response) {
    try {
      const { code, guildId, guildName } = req.body;
      const user = (req as any).user;
      if (!code || !guildId) return res.status(400).json({ error: "Missing code or guildId" });

      const codeKey = code.trim().toUpperCase();

      const existing = await repos.subscriptionRepo.getByGuildId(guildId) as Record<string, unknown> | null;
      if (existing && existing.status === "active") {
        return res.status(400).json({ error: "already_subscribed" });
      }

      // ATOMIC CLAIM: Lock and claim the subscription code atomically in DB transaction.
      // Eliminates race conditions where concurrent requests could redeem the same code twice.
      const userId = user.discordId || user.id;
      const claimedCode = await repos.redeemCodeRepo.claimSubscriptionCode(codeKey, userId);
      if (!claimedCode) {
        const rawCode = await repos.redeemCodeRepo.getByCode(codeKey);
        if (!rawCode) return res.status(404).json({ error: "invalid_code" });
        return res.status(400).json({ error: "code_used" });
      }

      const now = new Date();
      const durationDays = (claimedCode.durationDays as number) ?? 30;
      const expiresAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
      const subscription = {
        id: crypto.randomUUID(), code: codeKey, plan: claimedCode.plan,
        durationDays, price: claimedCode.price, guildId, guildName: guildName || guildId,
        userId, userName: user.username,
        activatedAt: now.toISOString(), expiresAt: expiresAt.toISOString(), status: "active",
        currentPeriodStart: now.toISOString(), currentPeriodEnd: expiresAt.toISOString(),
        planCode: claimedCode.plan,
      };
      
      const isMaxPlan = (claimedCode.plan as string)?.includes("max");
      const guildSettings = ((await repos.guildSettingsRepo.getByGuildId(guildId)) as Record<string, unknown> | null) ?? {};
      guildSettings.plan = isMaxPlan ? "MAX" : "PRO";
      if (guildName) guildSettings.name = guildName;
      await repos.guildSettingsRepo.save(guildId, guildSettings);

      await repos.subscriptionRepo.save(subscription);

      await SubscriptionService.grantSubscriptionCredit(guildId, subscription.planCode as string, subscription.id, codeKey);

      try {
        const ownerId = (await fetchGuildOwnerId(guildId)) || user.discordId || user.id;
        SubscriptionService.syncDiscordRoles(ownerId, Boolean(isMaxPlan));
      } catch (err) {
        console.error("[Redeem] Failed to sync roles for guild owner:", err);
      }

      res.json({ success: true, subscription });
    } catch (error: any) { res.status(500).json({ error: "Internal server error" }); }
  }

  static async getSubscription(req: Request, res: Response) {
    try {
      const { guildId } = req.params;
      await SubscriptionService.checkExpiredSubs();
      const sub = await repos.subscriptionRepo.getByGuildId(guildId);
      const active = sub && (sub as Record<string, unknown>).status === "active" ? sub : null;
      res.json({ subscription: active });
    } catch (error: any) { res.status(500).json({ error: "Internal server error" }); }
  }

  static async listSubscriptions(req: Request, res: Response) {
    try {
      await SubscriptionService.checkExpiredSubs();
      const userId = (req as any).user?.discordId || (req as any).user?.id;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });
      
      const all = await repos.subscriptionRepo.getAll();
      const userSubs = ((all.subscriptions || []) as Array<Record<string, unknown>>)
        .filter((s) => s.userId === userId);
      res.json({ subscriptions: userSubs });
    } catch (error: any) { res.status(500).json({ error: "Failed to retrieve subscriptions" }); }
  }

  static async getMyBilling(req: Request, res: Response) {
    try {
      await SubscriptionService.checkExpiredSubs();
      const all = await repos.subscriptionRepo.getAll();
      const user = (req as any).user;
      const discordId = user?.discordId || user?.id;
      if (!discordId) return res.status(401).json({ error: "Unauthorized" });

      /*
       * "My subscriptions" = every active plan on servers the user actually owns/admins,
       * not only rows whose stored userId matches. Admin-granted subscriptions
       * (source: "admin_grant") carry no userId at all, and some legacy rows were
       * created under a different id format — filtering by userId alone made the
       * Settings → Billing sheet show "No subscriptions yet" despite real plans.
       */
      const ownedGuildIds = new Set<string>();
      try {
        const sessionToken = String(req.headers.authorization || "").replace(/^Bearer /i, "");
        const discordToken = sessionToken ? await getDiscordToken(sessionToken) : undefined;
        if (discordToken) {
          const guilds = await fetchUserGuilds(discordToken);
          for (const g of guilds || []) {
            const MANAGE_GUILD = 0x20;
            const ADMIN = 0x8;
            const perms = BigInt(g.permissions || "0");
            if (g.owner || (perms & BigInt(ADMIN)) === BigInt(ADMIN) || (perms & BigInt(MANAGE_GUILD)) === BigInt(MANAGE_GUILD)) {
              ownedGuildIds.add(g.id);
            }
          }
        }
      } catch { /* OAuth guild list unavailable — fall back to userId matching only */ }

      const idsToMatch = new Set<string>([discordId]);
      if (user?.id && user.id !== discordId) idsToMatch.add(user.id);

      const userSubs = ((all.subscriptions || []) as Array<Record<string, unknown>>).filter((s) => {
        if (idsToMatch.has(String(s.userId || ""))) return true;
        return ownedGuildIds.has(String(s.guildId || ""));
      });

      const botToken = process.env.DISCORD_BOT_TOKEN;
      const enriched = await Promise.all(userSubs.map(async (sub: any) => {
        let guildIcon: string | null = null;
        let guildName: string = sub.guildName || sub.guildId;
        try {
          if (botToken) {
            const gRes = await fetch(`https://discord.com/api/v10/guilds/${sub.guildId}`, {
              headers: { Authorization: `Bot ${botToken}` },
            });
            if (gRes.ok) {
              const g: any = await gRes.json();
              guildName = g.name || guildName;
              if (g.icon) guildIcon = `https://cdn.discordapp.com/icons/${sub.guildId}/${g.icon}.png?size=64`;
            }
          }
        } catch {}
        return { ...sub, guildName, guildIcon };
      }));
      // Newest activations first so the user's current plans read top-down.
      enriched.sort((a: any, b: any) => String(b.activatedAt || "").localeCompare(String(a.activatedAt || "")));
      res.json({ subscriptions: enriched });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  }

  static async setAutoRenew(req: Request, res: Response) {
    try {
      const { guildId } = req.params;
      const enabled = Boolean(req.body?.enabled);
      const sub = (await repos.subscriptionRepo.getByGuildId(guildId)) as Record<string, any> | null;
      if (!sub || sub.status !== "active") return res.status(404).json({ error: "no_active_subscription" });

      if (!enabled) {
        if (sub.provider === "paypal" && sub.paypalSubscriptionId && isPaypalConfigured()) {
          try {
            await cancelPaypalSubscription(sub.paypalSubscriptionId, "User disabled auto-renew");
          } catch (err) {
            console.error("[AutoRenew] PayPal cancel failed:", err);
          }
        }
        await repos.subscriptionRepo.save({ ...sub, cancelAtPeriodEnd: true });
        return res.json({ success: true, autoRenew: false, expiresAt: sub.expiresAt });
      }

      // A cancelled PayPal agreement cannot be resumed remotely — resubscribe instead.
      if (sub.provider === "paypal" && sub.paypalSubscriptionId) {
        return res.status(409).json({ error: "needs_resubscribe", expiresAt: sub.expiresAt });
      }
      await repos.subscriptionRepo.save({ ...sub, cancelAtPeriodEnd: false });
      return res.json({ success: true, autoRenew: true, expiresAt: sub.expiresAt });
    } catch (error: any) {
      console.error("[AutoRenew] error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }

  static async deleteSubscription(req: Request, res: Response) {
    try {
      const { guildId } = req.params;
      const sub = (await repos.subscriptionRepo.getByGuildId(guildId)) as Record<string, unknown> | null;
      if (!sub || sub.status !== "active") return res.status(404).json({ error: "No active subscription" });
      await repos.subscriptionRepo.remove(guildId);
      
      const guildSettings = (await repos.guildSettingsRepo.getByGuildId(guildId)) as Record<string, unknown> | null;
      if (guildSettings) {
        guildSettings.plan = "free";
        await repos.guildSettingsRepo.save(guildId, guildSettings);
      }
      res.json({ success: true });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  }
}
