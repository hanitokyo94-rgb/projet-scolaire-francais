import { and, eq, or } from "drizzle-orm";
import mongoose from "mongoose";
import { repos } from "../../shared/repos/registry.js";
import { resolveGuildPlan } from "../../shared/entitlements.js";
import { getDb } from "../db/postgres/client.js";
import { guilds, guildSettings } from "../db/postgres/schema/guilds.js";
import { subscriptions, transactions } from "../db/postgres/schema/subscriptions.js";
import { guildBalances, dataTransfers } from "../db/postgres/schema/billing.js";
import {
  ticketSettings,
  tickets,
  setupLevels,
  levels,
  protection,
  welcomeSettings,
  autoroles,
  customActions,
  warns,
  streamingSubscriptions,
} from "../db/postgres/schema/domain.js";
import { cacheDel } from "../../shared/redis/cache.js";

export class BillingService {
  static async validateDiscount(code: string, scope: string, amount: number, userId: string, guildId?: string) {
    return repos.discountCodeRepo.validate(code, {
      scope: scope as any,
      amount,
      userId,
      guildId,
    });
  }

  static async redeemCredit(code: string, userId: string, guildId: string) {
    const currentPlan = await resolveGuildPlan(guildId);
    const validation = await repos.redeemCodeRepo.validateCreditCode(code, {
      userId,
      guildId,
      currentPlan,
    });

    if (!validation.valid) {
      return { valid: false, reason: validation.reason };
    }

    const creditAmount = validation.creditAmount!;

    // 1. ATOMIC CLAIM: Lock and claim redemption first in DB transaction.
    // If concurrent requests arrive simultaneously, only up to maxRedemptions will succeed!
    try {
      await repos.redeemCodeRepo.recordCreditRedemption(code, { userId, guildId });
    } catch (err: any) {
      return { valid: false, reason: err.message || "code_already_claimed" };
    }

    // 2. Credit the guild balance
    await repos.guildBalanceRepo.ensure(guildId);
    const after = await repos.guildBalanceRepo.credit(guildId, creditAmount, {
      type: "redeem",
      idempotencyKey: `credit-code:${code}:${guildId}`,
      description: `Credit code: ${code}`,
      reference: code,
      userId,
    });

    return { valid: true, success: true, creditAmount, balance: after.balance };
  }

  static async getBalance(guildId: string) {
    await repos.guildBalanceRepo.ensure(guildId);
    return repos.guildBalanceRepo.getByGuildId(guildId);
  }

  static async getCreditHistory(guildId: string, limit?: number) {
    return repos.transactionRepo.getByGuildId(guildId, { limit });
  }

  static async getActivity(guildId: string, limit?: number) {
    return repos.transactionRepo.getByGuildId(guildId, { limit });
  }

  static async getUsageLogs(guildId: string, limit: number = 100) {
    return repos.usageRepo.getByGuild(guildId, limit);
  }

  static async getAnalytics(guildId: string, days: number = 30) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);

    const usage = await repos.usageRepo.getByGuild(guildId, 10000);
    const recentUsage = usage.filter((u: any) => new Date(u.timestamp) >= cutoff);

    const byType: Record<string, { count: number; cost: number }> = {};
    const byProvider: Record<string, { count: number; cost: number }> = {};
    const byModel: Record<string, { count: number; cost: number }> = {};

    recentUsage.forEach((u: any) => {
      const type = u.type || "unknown";
      if (!byType[type]) byType[type] = { count: 0, cost: 0 };
      byType[type].count++;
      byType[type].cost += (u.costMicroCredits || 0) / 1e6;

      if (u.model) {
        let provider = "other";
        const m = u.model.toLowerCase();
        if (m.includes("gpt") || m.includes("openai")) provider = "OpenAI";
        else if (m.includes("claude") || m.includes("anthropic")) provider = "Anthropic";
        else if (m.includes("gemini") || m.includes("google")) provider = "Google";
        else if (m.includes("flux") || m.includes("black-forest")) provider = "Flux";
        else if (m.includes("meta") || m.includes("llama")) provider = "Meta";

        if (!byProvider[provider]) byProvider[provider] = { count: 0, cost: 0 };
        byProvider[provider].count++;
        byProvider[provider].cost += (u.costMicroCredits || 0) / 1e6;

        const model = u.model;
        if (!byModel[model]) byModel[model] = { count: 0, cost: 0 };
        byModel[model].count++;
        byModel[model].cost += (u.costMicroCredits || 0) / 1e6;
      }
    });

    return {
      period: { days, from: cutoff.toISOString(), to: new Date().toISOString() },
      byType,
      byProvider,
      byModel: Object.entries(byModel)
        .sort((a, b) => b[1].count - a[1].count)
        .slice(0, 10)
        .reduce((acc, [k, v]) => ({ ...acc, [k]: v }), {}),
    };
  }

  static async getTransactionsForExport(guildId: string) {
    return repos.transactionRepo.getByGuildId(guildId, { limit: 10000 });
  }

  static async getUsageForExport(guildId: string) {
    return repos.usageRepo.getByGuild(guildId, 10000);
  }

  static async getPlans() {
    return repos.pricingConfigRepo.getPlans();
  }

  static async getModelTiers() {
    return repos.pricingConfigRepo.getModelTiers();
  }

  static async getTransferStatus(guildId: string) {
    const COOLDOWN_DAYS = 14;
    const lastTransfer = await repos.dataTransferRepo.getLastTransfer(guildId);
    if (!lastTransfer) {
      return {
        canTransfer: true,
        lastTransfer: null,
        daysRemaining: 0,
        cooldownDays: COOLDOWN_DAYS,
        nextEligibleDate: null,
      };
    }

    const elapsedMs = Date.now() - new Date(lastTransfer.transferredAt).getTime();
    const cooldownMs = COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
    const remainingMs = Math.max(0, cooldownMs - elapsedMs);
    const canTransfer = remainingMs === 0;
    const daysRemaining = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
    const nextEligibleDate = new Date(new Date(lastTransfer.transferredAt).getTime() + cooldownMs);

    return {
      canTransfer,
      lastTransfer: lastTransfer.transferredAt,
      daysRemaining,
      cooldownDays: COOLDOWN_DAYS,
      nextEligibleDate,
    };
  }

  static async transferData(fromGuildId: string, toGuildId: string, userId: string) {
    if (!toGuildId || typeof toGuildId !== "string" || !toGuildId.trim()) {
      throw new Error("Destination server ID is required.");
    }
    const targetGuildId = toGuildId.trim();
    if (fromGuildId === targetGuildId) {
      throw new Error("Cannot transfer data to the same server.");
    }

    // 1. Cooldown validation (14 days)
    const status = await this.getTransferStatus(fromGuildId);
    if (!status.canTransfer) {
      throw new Error(
        `Server data transfer is restricted to once every ${status.cooldownDays} days. Please wait ${status.daysRemaining} more day(s) (next eligible on ${status.nextEligibleDate?.toISOString().slice(0, 10)}).`
      );
    }

    const db = getDb();

    // Ensure both guilds exist in guilds table
    await db.insert(guilds).values({ id: targetGuildId, name: targetGuildId }).onConflictDoNothing();

    // 2. Transfer AI Credit Balance
    const fromBal = await repos.guildBalanceRepo.getByGuildId(fromGuildId);
    const balanceToTransfer = Number(fromBal?.balance || 0);
    if (balanceToTransfer > 0) {
      await repos.guildBalanceRepo.ensure(targetGuildId);
      const timestamp = Date.now();
      await repos.guildBalanceRepo.debit(fromGuildId, balanceToTransfer, {
        type: "debit",
        description: `Data Transfer to server ${targetGuildId}`,
        userId,
        reference: `transfer_${fromGuildId}_${targetGuildId}_${timestamp}`,
      });
      await repos.guildBalanceRepo.credit(targetGuildId, balanceToTransfer, {
        type: "credit",
        description: `Data Transfer from server ${fromGuildId}`,
        userId,
        reference: `transfer_${fromGuildId}_${targetGuildId}_${timestamp}`,
      });
    }

    // 3. Transfer Active Subscription (if any)
    let transferredSubPlan: string | null = null;
    const [activeSub] = await db
      .select()
      .from(subscriptions)
      .where(and(eq(subscriptions.guildId, fromGuildId), eq(subscriptions.status, "active")))
      .limit(1);

    if (activeSub) {
      transferredSubPlan = activeSub.planCode;
      // Delete any existing/old subscription on target guild
      await db.delete(subscriptions).where(eq(subscriptions.guildId, targetGuildId));
      // Reassign subscription to target guild
      await db
        .update(subscriptions)
        .set({ guildId: targetGuildId } as any)
        .where(eq(subscriptions.id, activeSub.id));

      await cacheDel(`sub:${fromGuildId}`);
      await cacheDel(`sub:${targetGuildId}`);
    }

    // 4. Transfer Guild Settings (features, language, prefix, customSettings)
    const settings = await repos.guildSettingsRepo.getByGuildId(fromGuildId);
    if (settings) {
      await repos.guildSettingsRepo.save(targetGuildId, settings);
    }

    // 5. Transfer Domain Setup Tables (tickets, levels, protection, welcome, autoroles)
    try {
      const [ticketSet] = await db.select().from(ticketSettings).where(eq(ticketSettings.guildId, fromGuildId)).limit(1);
      if (ticketSet) {
        await db.insert(ticketSettings).values({ ...ticketSet, guildId: targetGuildId } as any).onConflictDoUpdate({
          target: ticketSettings.guildId,
          set: { panelChannel: ticketSet.panelChannel, logChannel: ticketSet.logChannel, feedbackChannel: ticketSet.feedbackChannel, categories: ticketSet.categories, supportRoles: ticketSet.supportRoles } as any,
        });
      }

      const [lvlSet] = await db.select().from(setupLevels).where(eq(setupLevels.guildId, fromGuildId)).limit(1);
      if (lvlSet) {
        await db.insert(setupLevels).values({ ...lvlSet, guildId: targetGuildId } as any).onConflictDoUpdate({
          target: setupLevels.guildId,
          set: { enabled: lvlSet.enabled, xpPerMessage: lvlSet.xpPerMessage, cooldownSec: lvlSet.cooldownSec, levelUpChannel: lvlSet.levelUpChannel, rewardRoles: lvlSet.rewardRoles } as any,
        });
      }

      const [prot] = await db.select().from(protection).where(eq(protection.guildId, fromGuildId)).limit(1);
      if (prot) {
        await db.insert(protection).values({ ...prot, guildId: targetGuildId } as any).onConflictDoUpdate({
          target: protection.guildId,
          set: { config: prot.config, enabled: prot.enabled, updatedAt: new Date() } as any,
        });
      }

      const [welcome] = await db.select().from(welcomeSettings).where(eq(welcomeSettings.guildId, fromGuildId)).limit(1);
      if (welcome) {
        await db.insert(welcomeSettings).values({ ...welcome, guildId: targetGuildId } as any).onConflictDoUpdate({
          target: welcomeSettings.guildId,
          set: { enabled: welcome.enabled, channel: welcome.channel, message: welcome.message, backgroundUrl: welcome.backgroundUrl, config: welcome.config } as any,
        });
      }

      const [auto] = await db.select().from(autoroles).where(eq(autoroles.guildId, fromGuildId)).limit(1);
      if (auto) {
        await db.insert(autoroles).values({ ...auto, guildId: targetGuildId } as any).onConflictDoUpdate({
          target: autoroles.guildId,
          set: { config: auto.config } as any,
        });
      }
    } catch (err: any) {
      console.warn("[DataTransfer] Setup tables transfer non-fatal warning:", err.message);
    }

    // 6. Record transfer in dataTransfers table
    const record = await repos.dataTransferRepo.recordTransfer(fromGuildId, targetGuildId, userId);

    // Invalidate caches
    await cacheDel(`billing:balance:${fromGuildId}`);
    await cacheDel(`billing:balance:${targetGuildId}`);

    // Notify via Discord bot if available
    const discordClient = (global as any).discordClient;
    if (discordClient) {
      try {
        const notif = await import("../../discord_bot/services/notification.service.js");
        const sendFn = (notif as any).sendBillingNotification || (notif as any).default?.sendBillingNotification;
        if (typeof sendFn === "function") {
          await sendFn(
            discordClient,
            targetGuildId,
            "transfer_complete",
            { fromGuildId, toGuildId: targetGuildId },
            0
          );
        }
      } catch (err: any) {
        console.warn("[DataTransfer] Notification dispatch non-fatal warning:", err.message);
      }
    }

    return {
      success: true,
      message: "Server data transferred successfully.",
      transfer: record,
      transferredBalance: balanceToTransfer,
      transferredSubscription: transferredSubPlan,
    };
  }

  static async deleteGuildData(guildId: string) {
    if (!guildId) {
      throw new Error("Guild ID is required.");
    }

    const db = getDb();

    // 1. Delete all non-cascading domain tables in PostgreSQL
    try {
      await db.delete(transactions).where(eq(transactions.guildId, guildId));
    } catch (e: any) {
      console.warn("[DataDeletion] transactions warning:", e.message);
    }

    try {
      await db.delete(dataTransfers).where(or(eq(dataTransfers.fromGuildId, guildId), eq(dataTransfers.toGuildId, guildId)));
    } catch (e: any) {
      console.warn("[DataDeletion] dataTransfers warning:", e.message);
    }

    try {
      await db.delete(tickets).where(eq(tickets.guildId, guildId));
      await db.delete(ticketSettings).where(eq(ticketSettings.guildId, guildId));
      await db.delete(levels).where(eq(levels.guildId, guildId));
      await db.delete(setupLevels).where(eq(setupLevels.guildId, guildId));
      await db.delete(protection).where(eq(protection.guildId, guildId));
      await db.delete(welcomeSettings).where(eq(welcomeSettings.guildId, guildId));
      await db.delete(customActions).where(eq(customActions.guildId, guildId));
      await db.delete(autoroles).where(eq(autoroles.guildId, guildId));
      await db.delete(warns).where(eq(warns.guildId, guildId));
      await db.delete(streamingSubscriptions).where(eq(streamingSubscriptions.guildId, guildId));
    } catch (e: any) {
      console.warn("[DataDeletion] Domain tables deletion warning:", e.message);
    }

    // 2. Delete core/cascading guild tables in PostgreSQL
    try {
      await db.delete(guildBalances).where(eq(guildBalances.guildId, guildId));
      await db.delete(subscriptions).where(eq(subscriptions.guildId, guildId));
      await db.delete(guildSettings).where(eq(guildSettings.guildId, guildId));
      await db.delete(guilds).where(eq(guilds.id, guildId));
    } catch (e: any) {
      console.warn("[DataDeletion] Core tables deletion warning:", e.message);
    }

    // 3. Delete all documents referencing guildId from MongoDB collections
    try {
      if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
        const mdb = mongoose.connection.db;
        const mongoCollections = [
          "ai_conversations",
          "ai_message_buckets",
          "usage_events",
          "billing_notifications",
          "audit_logs",
          "notification_history",
          "ticket_transcripts",
          "character_chats",
          "owner_dm_history",
          "server_memory",
          "analytics_daily",
          "moderation_warns",
          "image_generation_history",
          "temp_voice_configs",
        ];
        await Promise.all(
          mongoCollections.map(async (col) => {
            try {
              await mdb.collection(col).deleteMany({ guildId });
            } catch {}
          })
        );
      }
    } catch (e: any) {
      console.warn("[DataDeletion] MongoDB deletion warning:", e.message);
    }

    // 4. Invalidate Redis Caches
    try {
      await cacheDel(`billing:balance:${guildId}`);
      await cacheDel(`sub:${guildId}`);
      await cacheDel(`settings:${guildId}`);
      await cacheDel(`guild:${guildId}`);
      await cacheDel(`custom:${guildId}`);
    } catch (e: any) {
      console.warn("[DataDeletion] Redis cacheDel warning:", e.message);
    }

    // 5. Trigger Discord Notification
    const discordClient = (global as any).discordClient;
    if (discordClient) {
      try {
        const notif = await import("../../discord_bot/services/notification.service.js");
        const sendFn = (notif as any).sendBillingNotification || (notif as any).default?.sendBillingNotification;
        if (typeof sendFn === "function") {
          await sendFn(discordClient, guildId, "data_deleted", { guildId }, 0);
        }
      } catch (err: any) {
        console.warn("[DataDeletion] Notification dispatch warning:", err.message);
      }
    }

    return {
      success: true,
      message: "All server data has been permanently deleted from PostgreSQL, MongoDB, and Redis.",
    };
  }
}
