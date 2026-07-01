import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess, DISCORD_API_URL } from "./helpers.js";
import { repos } from "../../shared/repos/registry.js";
import { pgJsonDocuments } from "../db/postgres/repos/pg-json-document.repo.js";
import {
  ensurePaypalPlans,
  getProvisionedPlans,
  getSubscription,
  cancelPaypalSubscription,
  verifyWebhookSignature,
  isPaypalConfigured,
  planKeyFor,
} from "../lib/paypal.js";
import crypto from "crypto";
import { fetchGuildOwnerId } from "../lib/dashboard-permissions.js";

const SUPPORT_GUILD_ID = "1453206863758889146";
const PRO_ROLE_ID = "1484006592784367699";
const MAX_ROLE_ID = "1488341379976401119";

// Assign/remove the paid Discord role in the support guild. Best-effort, fire-and-forget.
function syncDiscordRoles(discordUserId: string, isMaxPlan: boolean): void {
  const botTok = process.env.DISCORD_BOT_TOKEN || "";
  if (!botTok || !discordUserId) return;
  const assignRoleId = isMaxPlan ? MAX_ROLE_ID : PRO_ROLE_ID;
  const removeRoleId = isMaxPlan ? PRO_ROLE_ID : MAX_ROLE_ID;
  const roleBase = `${DISCORD_API_URL}/guilds/${SUPPORT_GUILD_ID}/members/${discordUserId}/roles`;
  const roleHeaders = { Authorization: `Bot ${botTok}`, "Content-Type": "application/json" };
  fetch(`${roleBase}/${removeRoleId}`, { method: "DELETE", headers: roleHeaders }).catch(() => {});
  fetch(`${roleBase}/${assignRoleId}`, { method: "PUT", headers: roleHeaders, body: "{}" }).catch(() => {});
}

// Remove all paid Discord roles in the support guild. Best-effort, fire-and-forget.
function removeDiscordRoles(discordUserId: string): void {
  const botTok = process.env.DISCORD_BOT_TOKEN || "";
  if (!botTok || !discordUserId) return;
  const roleBase = `${DISCORD_API_URL}/guilds/${SUPPORT_GUILD_ID}/members/${discordUserId}/roles`;
  const roleHeaders = { Authorization: `Bot ${botTok}`, "Content-Type": "application/json" };
  fetch(`${roleBase}/${PRO_ROLE_ID}`, { method: "DELETE", headers: roleHeaders }).catch(() => {});
  fetch(`${roleBase}/${MAX_ROLE_ID}`, { method: "DELETE", headers: roleHeaders }).catch(() => {});
}

// Send a Discord DM to a user. Best-effort.
async function sendDiscordDM(discordUserId: string, message: string): Promise<boolean> {
  const botTok = process.env.DISCORD_BOT_TOKEN || "";
  if (!botTok || !discordUserId) return false;
  const headers = { Authorization: `Bot ${botTok}`, "Content-Type": "application/json" };
  try {
    const dmRes = await fetch(`${DISCORD_API_URL}/users/@me/channels`, {
      method: "POST",
      headers,
      body: JSON.stringify({ recipient_id: discordUserId }),
    });
    if (!dmRes.ok) {
      console.error(`[DM] Failed to create DM channel for user ${discordUserId}:`, await dmRes.text());
      return false;
    }
    const dmChannel = (await dmRes.json()) as { id: string };
    const msgRes = await fetch(`${DISCORD_API_URL}/channels/${dmChannel.id}/messages`, {
      method: "POST",
      headers,
      body: JSON.stringify({ content: message }),
    });
    if (!msgRes.ok) {
      console.error(`[DM] Failed to send message to user ${discordUserId}:`, await msgRes.text());
      return false;
    }
    return true;
  } catch (error) {
    console.error(`[DM] Error sending DM to user ${discordUserId}:`, error);
    return false;
  }
}

// Retrieve base application URL from redirect URI in .env
function getAppBaseUrl(): string {
  const redirectUri = process.env.DISCORD_REDIRECT_URI || "";
  if (redirectUri) {
    try {
      const url = new URL(redirectUri);
      return `${url.protocol}//${url.host}`;
    } catch {
      // ignore
    }
  }
  return "http://localhost:1096";
}

const loadFreeTrials = () => pgJsonDocuments.getOrDefault<{ trials: Record<string, any> }>("free_trials", "trials", { trials: {} });

const restoreBotOriginalProfile = async () => {
  const botTok = process.env.DISCORD_BOT_TOKEN || "";
  try {
    const profiles = await pgJsonDocuments.getOrDefault<Record<string, any>>("botprofile", "profiles", {});
    const backup = profiles._backup;
    if (!backup) return;
    const body: any = {};
    if (backup.avatar) body.avatar = backup.avatar;
    body.banner = backup.banner || null;
    await fetch("https://discord.com/api/v10/users/@me", {
      method: "PATCH",
      headers: { Authorization: `Bot ${botTok}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {}
};

const checkExpiredSubs = async () => {
  try {
    const all = await repos.subscriptionRepo.getAll();
    const subs = (all.subscriptions || []) as Array<Record<string, unknown>>;
    const now = new Date();
    for (const sub of subs) {
      if (sub.status === "active" && sub.expiresAt) {
        const expiresAt = new Date(sub.expiresAt as string);
        if (expiresAt <= now) {
          await repos.subscriptionRepo.save({ ...sub, status: "expired" });

          // Update guild settings plan back to free
          const guildSettings = (await repos.guildSettingsRepo.getByGuildId(sub.guildId as string)) as Record<string, unknown> | null;
          if (guildSettings) {
            guildSettings.plan = "free";
            await repos.guildSettingsRepo.save(sub.guildId as string, guildSettings);
          }

          // Remove Discord roles from guild owner on expiry
          try {
            const ownerId = await fetchGuildOwnerId(sub.guildId as string);
            if (ownerId) {
              removeDiscordRoles(ownerId);
            }
          } catch (err) {
            console.error("[checkExpiredSubs] Failed to remove roles on expiry:", err);
          }
        } else {
          // Warning for near expiry (within 3 days) for code-based subscriptions
          // sub.code !== "FREE-TRIAL" && sub.provider !== "paypal" (i.e. code-based)
          const codeStr = String(sub.code || "");
          const isPaypal = sub.provider === "paypal" || codeStr.startsWith("PAYPAL-");
          const isFreeTrial = codeStr === "FREE-TRIAL";
          if (!isPaypal && !isFreeTrial) {
            const timeToExpiry = expiresAt.getTime() - now.getTime();
            const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
            if (timeToExpiry > 0 && timeToExpiry <= threeDaysMs) {
              try {
                const reminders = await pgJsonDocuments.getOrDefault<Record<string, { sentAt: string }>>("subscription_reminders", "warnings", {});
                if (!reminders[sub.id as string]) {
                  const ownerId = await fetchGuildOwnerId(sub.guildId as string);
                  if (ownerId) {
                    const formattedDate = expiresAt.toLocaleDateString("ar-EG", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    });

                    const appUrl = getAppBaseUrl();
                    const billingUrl = `${appUrl}/dashboard/${sub.guildId}/billing`;

                    const message = `⚠️ **تنبيه بقرب انتهاء اشتراكك في بوت دروكس**\n\nنود تذكيرك بأن اشتراك سيرفرك **${sub.guildName || sub.guildId}** يقترب من الانتهاء في **${formattedDate}**.\n\nلقد قمت بتفعيل هذا الاشتراك مسبقاً باستخدام الأكواد. لتجنب انقطاع الخدمة ومميزات البوت، يمكنك:\n1. التواصل مع الدعم الفني لتجديد الاشتراك عبر الأكواد: https://discord.gg/Bcncnarw2\n2. أو تجديد الخطة تلقائياً وسهولة عبر PayPal من رابط الفواتير والتجديد الخاص بسيرفرك:\n🔗 ${billingUrl}\n\nنشكرك على استخدامك بوت دروكس! ❤️`;

                    const sent = await sendDiscordDM(ownerId, message);
                    if (sent) {
                      reminders[sub.id as string] = { sentAt: now.toISOString() };
                      await pgJsonDocuments.save("subscription_reminders", "warnings", reminders);
                    }
                  }
                }
              } catch (err) {
                console.error("[checkExpiredSubs] Failed to send near-expiry warning:", err);
              }
            }
          }
        }
      }
    }
  } catch (e) {
    console.error("checkExpiredSubs error:", e);
  }
};

export function registerSubscriptionRoutes(app: Express): void {
  // Run expiry check on boot and then every minute
  checkExpiredSubs().catch(() => {});
  setInterval(() => checkExpiredSubs().catch(() => {}), 60_000);

  // Provision PayPal product + billing plans on boot (idempotent, no-op without keys)
  ensurePaypalPlans().catch(() => {});

  app.get("/api/free-trial/code/:code", requireAuth, async (req, res) => {
    try {
      const code = req.params.code.trim().toUpperCase();
      const freeData = await loadFreeTrials();
      const trial = Object.values(freeData.trials || {}).find((t: any) => t.code === code) || null;
      res.json({ trial });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  app.get("/api/free-trial/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const freeData = await loadFreeTrials();
      res.json({ trial: freeData.trials?.[guildId] || null });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  // Activate a one-time 3-day PRO free trial for a guild, with no code.
  // Mirrors the bot's create_free_trial action: blocked if the guild already
  // used a trial or has an active subscription.
  app.post("/api/free-trial/:guildId/activate", requireAuth, requireGuildAccess, async (req, res) => {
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

      // Record the trial so GET /api/free-trial/:guildId reflects it.
      try {
        const freeData = await loadFreeTrials();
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
  });

  app.post("/api/subscriptions/redeem", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { code, guildId, guildName } = req.body;
      const user = (req as any).user;
      if (!code || !guildId) return res.status(400).json({ error: "Missing code or guildId" });

      const codeKey = code.trim().toUpperCase();
      const codeEntry = (await repos.redeemCodeRepo.getByCode(codeKey)) as Record<string, unknown> | null;
      if (!codeEntry) return res.status(404).json({ error: "invalid_code" });
      if (codeEntry.used) return res.status(400).json({ error: "code_used" });

      const existing = await repos.subscriptionRepo.getByGuildId(guildId) as Record<string, unknown> | null;
      if (existing && existing.status === "active") {
        return res.status(400).json({ error: "already_subscribed" });
      }

      const now = new Date();
      const durationDays = (codeEntry.durationDays as number) ?? 30;
      const expiresAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
      const subscription = {
        id: crypto.randomUUID(), code: codeKey, plan: codeEntry.plan,
        durationDays, price: codeEntry.price, guildId, guildName: guildName || guildId,
        userId: user.discordId || user.id, userName: user.username,
        activatedAt: now.toISOString(), expiresAt: expiresAt.toISOString(), status: "active",
        currentPeriodStart: now.toISOString(), currentPeriodEnd: expiresAt.toISOString(),
        planCode: codeEntry.plan,
      };
      // Update guild settings plan. Always upsert — a brand-new guild may not
      // have a settings row yet, and the bot reads its plan from guildSettings,
      // so skipping this when the row is missing leaves the upgrade invisible.
      const isMaxPlan = (codeEntry.plan as string)?.includes("max");
      const guildSettings = ((await repos.guildSettingsRepo.getByGuildId(guildId)) as Record<string, unknown> | null) ?? {};
      guildSettings.plan = isMaxPlan ? "MAX" : "PRO";
      if (guildName) guildSettings.name = guildName;
      await repos.guildSettingsRepo.save(guildId, guildSettings);

      await repos.subscriptionRepo.save(subscription);

      // Mark code as used
      await repos.redeemCodeRepo.save(codeKey, {
        ...codeEntry,
        used: true,
        usedBy: user.discordId || user.id,
        usedAt: now.toISOString(),
        redeemedCount: ((codeEntry.redeemedCount as number) ?? 0) + 1,
      });

      // Assign Discord roles to guild owner
      try {
        const ownerId = (await fetchGuildOwnerId(guildId)) || user.discordId || user.id;
        syncDiscordRoles(ownerId, Boolean(isMaxPlan));
      } catch (err) {
        console.error("[Redeem] Failed to sync roles for guild owner:", err);
      }

      res.json({ success: true, subscription });
    } catch (error: any) { res.status(500).json({ error: "Internal server error" }); }
  });

  app.get("/api/subscriptions/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      await checkExpiredSubs();
      const sub = await repos.subscriptionRepo.getByGuildId(guildId);
      const active = sub && (sub as Record<string, unknown>).status === "active" ? sub : null;
      res.json({ subscription: active });
    } catch (error: any) { res.status(500).json({ error: "Internal server error" }); }
  });

  app.get("/api/subscriptions", requireAuth, async (req, res) => {
    try {
      await checkExpiredSubs();
      const userId = (req as any).user?.discordId || (req as any).user?.id;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });
      // SECURITY: Return only the subscriptions that belong to the authenticated user.
      // Never expose all subscriptions to arbitrary logged-in users.
      const all = await repos.subscriptionRepo.getAll();
      const userSubs = ((all.subscriptions || []) as Array<Record<string, unknown>>)
        .filter((s) => s.userId === userId);
      res.json({ subscriptions: userSubs });
    } catch (error: any) { res.status(500).json({ error: "Failed to retrieve subscriptions" }); }
  });

  app.get("/api/mybilling", requireAuth, async (req, res) => {
    try {
      await checkExpiredSubs();
      const all = await repos.subscriptionRepo.getAll();
      const userId = (req as any).user?.discordId || (req as any).user?.id;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });
      const userSubs = (all.subscriptions as Array<Record<string, unknown>>).filter((s) => s.userId === userId);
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
      res.json({ subscriptions: enriched });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  app.delete("/api/subscriptions/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const sub = (await repos.subscriptionRepo.getByGuildId(guildId)) as Record<string, unknown> | null;
      if (!sub || sub.status !== "active") return res.status(404).json({ error: "No active subscription" });
      await repos.subscriptionRepo.remove(guildId);
      // Reset plan in guild settings
      const guildSettings = (await repos.guildSettingsRepo.getByGuildId(guildId)) as Record<string, unknown> | null;
      if (guildSettings) {
        guildSettings.plan = "free";
        await repos.guildSettingsRepo.save(guildId, guildSettings);
      }
      res.json({ success: true });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  // ── PayPal ────────────────────────────────────────────────────────────────
  // Return the public client id + the provisioned plan id for a tier/cycle.
  // Never exposes the secret.
  app.get("/api/paypal/config", requireAuth, async (req, res) => {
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
  });

  // Verify an approved PayPal subscription server-side, then grant the plan.
  app.post("/api/paypal/subscriptions/:guildId/activate", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      if (!isPaypalConfigured()) return res.status(503).json({ error: "paypal_unavailable" });
      const { guildId } = req.params;
      const { subscriptionID, plan, yearly, guildName } = req.body || {};
      const user = (req as any).user;
      if (!subscriptionID || !plan) return res.status(400).json({ error: "missing_fields" });

      const key = planKeyFor(plan, Boolean(yearly));
      if (!key) return res.status(400).json({ error: "invalid_plan" });

      // SECURITY: re-fetch the subscription from PayPal — never trust the client's plan/price.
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

      // Reject if the guild already has an active subscription.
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

      // Record the transaction (best-effort; idempotency key = paypal subscription id).
      try {
        await repos.transactionRepo.add({
          userId: user.id, guildId, type: "subscription",
          amount: "0", balanceAfter: "0",
          description: `PayPal ${isMaxPlan ? "MAX" : "PRO"} ${yearly ? "yearly" : "monthly"}`,
          reference: subscriptionID, idempotencyKey: subscriptionID,
        });
      } catch (e) { console.error("[PayPal] transaction record failed:", e); }

      // Assign Discord roles to guild owner
      try {
        const ownerId = (await fetchGuildOwnerId(guildId)) || user.discordId || user.id;
        syncDiscordRoles(ownerId, isMaxPlan);
      } catch (err) {
        console.error("[PayPal] Failed to sync roles for guild owner:", err);
      }

      res.json({ success: true, subscription });
    } catch (error: any) {
      console.error("[PayPal] activate error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Return the current billing/renewal details for a guild. Trimmed shape — no
  // secrets, no full PayPal payload. Best-effort: falls back to local fields if
  // the PayPal fetch fails.
  app.get("/api/paypal/subscriptions/:guildId/details", requireAuth, requireGuildAccess, async (req, res) => {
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
  });

  // Turn off auto-renew. For PayPal subs we cancel on PayPal (stops future
  // billing) but KEEP the plan active until expiresAt — checkExpiredSubs()
  // downgrades to free once the paid period ends.
  app.post("/api/paypal/subscriptions/:guildId/cancel", requireAuth, requireGuildAccess, async (req, res) => {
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
  });

  // PayPal webhook — signature-verified, unauthenticated by necessity.
  // Handles auto-renewal (period extension) and cancellation/expiry (downgrade).
  app.post("/api/paypal/webhook", async (req, res) => {
    try {
      const raw = (req as any).rawBody ?? JSON.stringify(req.body);
      const ok = await verifyWebhookSignature(req.headers as any, raw);
      if (!ok) return res.status(400).json({ error: "invalid_signature" });

      const event = req.body || {};
      const type = event.event_type as string;
      const resource = event.resource || {};
      // Subscription id lives in resource.id for BILLING.SUBSCRIPTION.* and
      // in resource.billing_agreement_id for PAYMENT.SALE.*.
      const subId = resource.billing_agreement_id || resource.id;
      if (!subId) return res.json({ received: true });

      const all = await repos.subscriptionRepo.getAll();
      const sub = ((all.subscriptions || []) as Array<Record<string, any>>)
        .find((s) => s.paypalSubscriptionId === subId);
      if (!sub) return res.json({ received: true });

      if (type === "PAYMENT.SALE.COMPLETED" || type === "BILLING.SUBSCRIPTION.ACTIVATED") {
        // Renewal / activation → extend the period.
        const base = new Date();
        const days = sub.durationDays || 30;
        const expiresAt = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
        await repos.subscriptionRepo.save({
          ...sub, status: "active",
          expiresAt: expiresAt.toISOString(), currentPeriodEnd: expiresAt.toISOString(),
          currentPeriodStart: base.toISOString(),
        });
        const gs = (await repos.guildSettingsRepo.getByGuildId(sub.guildId)) as Record<string, unknown> | null;
        if (gs && gs.plan === "free") {
          gs.plan = sub.planCode === "max" ? "MAX" : "PRO";
          await repos.guildSettingsRepo.save(sub.guildId, gs);
        }
        // Assign Discord roles to guild owner
        try {
          const ownerId = await fetchGuildOwnerId(sub.guildId as string);
          if (ownerId) {
            syncDiscordRoles(ownerId, sub.planCode === "max");
          }
        } catch (err) {
          console.error("[Webhook] Failed to sync roles for guild owner:", err);
        }
      } else if (type === "BILLING.SUBSCRIPTION.CANCELLED") {
        // Auto-renew turned off. Keep the plan active until expiresAt — the
        // 60s checkExpiredSubs() downgrades to free once the paid period ends.
        await repos.subscriptionRepo.save({ ...sub, cancelAtPeriodEnd: true });
      } else if (
        type === "BILLING.SUBSCRIPTION.EXPIRED" ||
        type === "BILLING.SUBSCRIPTION.SUSPENDED"
      ) {
        // PayPal truly ended the subscription → downgrade immediately.
        await repos.subscriptionRepo.save({ ...sub, status: "expired" });
        const gs = (await repos.guildSettingsRepo.getByGuildId(sub.guildId)) as Record<string, unknown> | null;
        if (gs) {
          gs.plan = "free";
          await repos.guildSettingsRepo.save(sub.guildId, gs);
        }
        // Remove Discord roles from guild owner
        try {
          const ownerId = await fetchGuildOwnerId(sub.guildId as string);
          if (ownerId) {
            removeDiscordRoles(ownerId);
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
  });
}
