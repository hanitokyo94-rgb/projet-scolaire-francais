import { repos } from "../../shared/repos/registry.js";
import { pgJsonDocuments } from "../db/postgres/repos/pg-json-document.repo.js";
import { DISCORD_API_URL } from "../routes/helpers.js";
import { fetchGuildOwnerId } from "../lib/dashboard-permissions.js";
import { normalizePlanCode } from "../../shared/entitlements.js";

const SUPPORT_GUILD_ID = "1453206863758889146";
const PRO_ROLE_ID = "1484006592784367699";
const MAX_ROLE_ID = "1488341379976401119";

export class SubscriptionService {
  static async grantSubscriptionCredit(
    guildId: string,
    planCode: string,
    idempotencyKey: string,
    reference?: string
  ): Promise<number> {
    try {
      const normalized = normalizePlanCode(planCode);
      const plan = await repos.pricingConfigRepo.getPlan(normalized);
      if (!plan || !plan.creditGrant) return 0;
      const amount = Number(plan.creditGrant);
      if (amount <= 0) return 0;

      await repos.guildBalanceRepo.ensure(guildId);
      const after = await repos.guildBalanceRepo.credit(guildId, amount, {
        type: "credit",
        idempotencyKey,
        description: `${plan.name} subscription credit grant`,
        reference,
      });
      console.log(`[Credit] Granted ${amount} to guild ${guildId} (plan=${normalized}, balance=${after.balance})`);
      return amount;
    } catch (err: any) {
      console.error(`[Credit] Failed to grant credit for guild ${guildId}:`, err.message);
      return 0;
    }
  }

  static syncDiscordRoles(discordUserId: string, isMaxPlan: boolean): void {
    const botTok = process.env.DISCORD_BOT_TOKEN || "";
    if (!botTok || !discordUserId) return;
    const assignRoleId = isMaxPlan ? MAX_ROLE_ID : PRO_ROLE_ID;
    const removeRoleId = isMaxPlan ? PRO_ROLE_ID : MAX_ROLE_ID;
    const roleBase = `${DISCORD_API_URL}/guilds/${SUPPORT_GUILD_ID}/members/${discordUserId}/roles`;
    const roleHeaders = { Authorization: `Bot ${botTok}`, "Content-Type": "application/json" };
    fetch(`${roleBase}/${removeRoleId}`, { method: "DELETE", headers: roleHeaders }).catch(() => {});
    fetch(`${roleBase}/${assignRoleId}`, { method: "PUT", headers: roleHeaders, body: "{}" }).catch(() => {});
  }

  static removeDiscordRoles(discordUserId: string): void {
    const botTok = process.env.DISCORD_BOT_TOKEN || "";
    if (!botTok || !discordUserId) return;
    const roleBase = `${DISCORD_API_URL}/guilds/${SUPPORT_GUILD_ID}/members/${discordUserId}/roles`;
    const roleHeaders = { Authorization: `Bot ${botTok}`, "Content-Type": "application/json" };
    fetch(`${roleBase}/${PRO_ROLE_ID}`, { method: "DELETE", headers: roleHeaders }).catch(() => {});
    fetch(`${roleBase}/${MAX_ROLE_ID}`, { method: "DELETE", headers: roleHeaders }).catch(() => {});
  }

  static async sendDiscordDM(discordUserId: string, message: string): Promise<boolean> {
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

  static getAppBaseUrl(): string {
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

  static loadFreeTrials() {
    return pgJsonDocuments.getOrDefault<{ trials: Record<string, any> }>("free_trials", "trials", { trials: {} });
  }

  static async restoreBotOriginalProfile() {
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
  }

  static async checkExpiredSubs() {
    try {
      const all = await repos.subscriptionRepo.getAll();
      const subs = (all.subscriptions || []) as Array<Record<string, unknown>>;
      const now = new Date();

      try {
        const freePlan = await repos.pricingConfigRepo.getPlan("free");
        if (freePlan && freePlan.creditGrant && Number(freePlan.creditGrant) > 0) {
          const grantAmount = Number(freePlan.creditGrant);
          const monthKey = now.toISOString().slice(0, 7); // YYYY-MM

          const allSettings = await repos.guildSettingsRepo.getAll();
          const freeGuilds = Object.entries(allSettings as Record<string, any>)
            .filter(([_, s]) => {
              const plan = String(s?.plan || "free").toLowerCase();
              return plan === "free" || plan === "";
            })
            .map(([guildId]) => guildId);

          for (const guildId of freeGuilds) {
            try {
              await repos.guildBalanceRepo.ensure(guildId);
              await repos.guildBalanceRepo.credit(guildId, grantAmount, {
                type: "credit",
                idempotencyKey: `free-monthly:${guildId}:${monthKey}`,
                description: `Free plan monthly credit (${monthKey})`,
                reference: monthKey,
              });
              console.log(`[Credit] Granted ${grantAmount} monthly credit to free guild ${guildId}`);
            } catch (err: any) {
              if (!err.message?.includes("duplicate") && !err.message?.includes("idempotency")) {
                console.error(`[Credit] Failed to grant free monthly credit to guild ${guildId}:`, err.message);
              }
            }
          }
        }
      } catch (err: any) {
        console.error("[Credit] Free monthly grant sweep error:", err.message);
      }

      for (const sub of subs) {
        if (sub.status === "active" && sub.expiresAt) {
          const expiresAt = new Date(sub.expiresAt as string);
          if (expiresAt <= now) {
            await repos.subscriptionRepo.save({ ...sub, status: "expired" });

            const isTrialSub = sub.isTrial === true || String(sub.code) === "FREE-TRIAL";
            if (isTrialSub) {
              try {
                const trialPlan = await repos.pricingConfigRepo.getPlan("free_trial");
                if (trialPlan && trialPlan.creditGrant) {
                  const grantAmount = Number(trialPlan.creditGrant);
                  if (grantAmount > 0) {
                    await repos.guildBalanceRepo.ensure(sub.guildId as string);
                    await repos.guildBalanceRepo.debit(sub.guildId as string, grantAmount, {
                      type: "debit",
                      idempotencyKey: `trial-clear:${sub.id}`,
                      description: "Free Trial credit cleared on expiry",
                      reference: sub.id as string,
                    });
                    console.log(`[Credit] Cleared ${grantAmount} trial credit from guild ${sub.guildId} on expiry`);
                  }
                }
              } catch (err: any) {
                console.error(`[Credit] Failed to clear trial credit for guild ${sub.guildId}:`, err.message);
              }
            }

            const guildSettings = (await repos.guildSettingsRepo.getByGuildId(sub.guildId as string)) as Record<string, unknown> | null;
            if (guildSettings) {
              guildSettings.plan = "free";
              await repos.guildSettingsRepo.save(sub.guildId as string, guildSettings);
            }

            try {
              const ownerId = await fetchGuildOwnerId(sub.guildId as string);
              if (ownerId) {
                SubscriptionService.removeDiscordRoles(ownerId);
              }
            } catch (err) {
              console.error("[checkExpiredSubs] Failed to remove roles on expiry:", err);
            }
          } else {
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

                      const appUrl = SubscriptionService.getAppBaseUrl();
                      const billingUrl = `${appUrl}/dashboard/${sub.guildId}/billing`;

                      const message = `⚠️ **تنبيه بقرب انتهاء اشتراكك في بوت دروكس**\n\nنود تذكيرك بأن اشتراك سيرفرك **${sub.guildName || sub.guildId}** يقترب من الانتهاء في **${formattedDate}**.\n\nلقد قمت بتفعيل هذا الاشتراك مسبقاً باستخدام الأكواد. لتجنب انقطاع الخدمة ومميزات البوت، يمكنك:\n1. التواصل مع الدعم الفني لتجديد الاشتراك عبر الأكواد: https://discord.gg/Bcncnarw2\n2. أو تجديد الخطة تلقائياً وسهولة عبر PayPal من رابط الفواتير والتجديد الخاص بسيرفرك:\n🔗 ${billingUrl}\n\nنشكرك على استخدامك بوت دروكس! ❤️`;

                      const sent = await SubscriptionService.sendDiscordDM(ownerId, message);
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
  }
}
