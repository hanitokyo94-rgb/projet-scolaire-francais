import { repos } from "../../shared/repos/registry.js";
import { resolveGuildPlan } from "../../shared/entitlements.js";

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
    await repos.guildBalanceRepo.ensure(guildId);
    const after = await repos.guildBalanceRepo.credit(guildId, creditAmount, {
      type: "redeem",
      idempotencyKey: `credit-code:${code}:${guildId}`,
      description: `Credit code: ${code}`,
      reference: code,
      userId,
    });

    await repos.redeemCodeRepo.recordCreditRedemption(code, { userId, guildId });

    try {
      await repos.transactionRepo.add({
        userId,
        guildId,
        type: "redeem",
        amount: String(creditAmount),
        balanceAfter: after.balance,
        description: `Credit code: ${code}`,
        reference: code,
        idempotencyKey: `credit-code:${code}:${guildId}`,
      });
    } catch (e) {
      console.error("[Billing] transaction record failed:", e);
    }

    return { valid: true, creditAmount, balance: after.balance };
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
}
