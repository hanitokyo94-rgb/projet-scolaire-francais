import { repos } from "../../shared/repos/registry.js";

const PAYPAL_API_BASE = process.env.PAYPAL_MODE === "live"
  ? "https://api-m.paypal.com"
  : "https://api-m.sandbox.paypal.com";

export class AdminBillingService {
  static isPaypalConfigured(): boolean {
    return !!(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET);
  }

  static async getPaypalAccessToken(): Promise<string> {
    const auth = Buffer.from(
      `${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`
    ).toString("base64");
    const res = await fetch(`${PAYPAL_API_BASE}/v1/oauth2/token`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
    });
    if (!res.ok) throw new Error(`PayPal auth failed: ${res.status}`);
    const data = (await res.json()) as { access_token: string };
    return data.access_token;
  }

  static async refundPaypalCapture(captureId: string, amount: string): Promise<any> {
    const token = await AdminBillingService.getPaypalAccessToken();
    const res = await fetch(
      `${PAYPAL_API_BASE}/v2/payments/captures/${captureId}/refund`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: { value: amount, currency_code: "USD" },
        }),
      }
    );
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`PayPal refund failed: ${res.status} ${err}`);
    }
    return res.json();
  }

  static async getPlans() {
    return repos.pricingConfigRepo.getPlans();
  }

  static async getPlan(code: string) {
    return repos.pricingConfigRepo.getPlan(code);
  }

  static async updatePlan(code: string, updates: any) {
    await repos.pricingConfigRepo.updatePlan(code, updates);
    return repos.pricingConfigRepo.getPlan(code);
  }

  static async getOpCosts() {
    return repos.pricingConfigRepo.getOpCosts();
  }

  static async updateOpCost(key: string, updates: any) {
    await repos.pricingConfigRepo.updateOpCost(key, updates);
    return repos.pricingConfigRepo.getOpCost(key);
  }

  static async getModelTiers() {
    return repos.pricingConfigRepo.getModelTiers();
  }

  static async updateModelTier(tier: string, updates: any) {
    await repos.pricingConfigRepo.updateModelTier(tier, updates);
    const tiers = await repos.pricingConfigRepo.getModelTiers();
    return tiers.find((item) => item.tier === tier);
  }

  static async getTopupPackages() {
    return repos.topupPackageRepo.getAll();
  }

  static async upsertTopupPackage(pkgData: any) {
    const pkg = await repos.topupPackageRepo.upsert(pkgData);
    await repos.pricingConfigRepo.invalidate();
    return pkg;
  }

  static async deleteTopupPackage(id: string) {
    await repos.topupPackageRepo.remove(id);
    await repos.pricingConfigRepo.invalidate();
  }

  static async getDiscountCodes() {
    return repos.discountCodeRepo.getAll();
  }

  static async getDiscountCode(code: string) {
    return repos.discountCodeRepo.getByCode(code);
  }

  static async upsertDiscountCode(codeData: any) {
    return repos.discountCodeRepo.upsert(codeData);
  }

  static async deleteDiscountCode(code: string) {
    return repos.discountCodeRepo.remove(code);
  }

  static async getDiscountCodeRedemptions(code: string) {
    return repos.discountCodeRepo.listRedemptions(code);
  }

  static async getBillingConfig() {
    return repos.pricingConfigRepo.getBillingConfig();
  }

  static async updateBillingConfig(entries: Record<string, string>, updatedBy?: string) {
    return repos.pricingConfigRepo.updateBillingConfig(entries, updatedBy);
  }

  static async refund(transactionId: string, guildId: string, amount: number, reason: string | undefined, admin: any) {
    // Find the original transaction
    const txns = await repos.transactionRepo.getByGuildId(guildId);
    const txn = (txns as any[]).find((item: any) => item.id === transactionId || item.idempotencyKey === transactionId);
    const isPaypalTxn =
      txn?.reference?.startsWith?.("PAYPAL-") ||
      txn?.type === "topup";

    // Ensure guild balance exists and check if sufficient for refund
    await repos.guildBalanceRepo.ensure(guildId);
    const currentBalance = await repos.guildBalanceRepo.getByGuildId(guildId);

    if (currentBalance && Number(currentBalance.balance) < amount) {
      throw new Error("Insufficient balance for refund. Current balance: " + currentBalance.balance);
    }

    let paypalRefundId: string | null = null;

    // If PayPal, call refund API first
    if (isPaypalTxn && AdminBillingService.isPaypalConfigured() && txn?.reference) {
      try {
        const refundRes = await AdminBillingService.refundPaypalCapture(
          txn.reference,
          String(amount)
        );
        paypalRefundId = refundRes.id;
        console.log(
          `[Refund] PayPal refund issued: ${paypalRefundId} for ${amount}`
        );
      } catch (err: any) {
        console.error("[Refund] PayPal refund API failed:", err.message);
        throw new Error("PayPal refund failed: " + err.message);
      }
    }

    // Debit the credit atomically
    const after = await repos.guildBalanceRepo.debit(guildId, amount, {
      type: "debit",
      idempotencyKey: `refund:${transactionId}`,
      description: `Refund: ${reason || "Admin-initiated"}`,
      reference: transactionId,
      userId: admin.id,
    });

    // Record the refund transaction
    try {
      await repos.transactionRepo.add({
        userId: admin.id,
        guildId,
        type: "refund",
        amount: String(-amount),
        balanceAfter: after.balance,
        description: reason || "Refund",
        reference: paypalRefundId || transactionId,
        idempotencyKey: `refund:${transactionId}`,
      });
    } catch (e) {
      console.error("[Refund] transaction record failed:", e);
    }

    console.log(
      `[Refund] Debited ${amount} from guild ${guildId} (txn=${transactionId}, balance=${after.balance})`
    );

    return {
      refunded: amount,
      balance: after.balance,
      paypalRefundId,
    };
  }

  static async adjustCredit(guildId: string, amount: number, reason: string | undefined, admin: any) {
    await repos.guildBalanceRepo.ensure(guildId);

    const idempotencyKey = `adjust:${guildId}:${Date.now()}:${Math.random().toString(36).slice(2)}`;

    let after;
    if (amount > 0) {
      after = await repos.guildBalanceRepo.credit(guildId, amount, {
        type: "credit",
        idempotencyKey,
        description: `Admin adjustment: ${reason || "Manual grant"}`,
        userId: admin.id,
      });
    } else {
      after = await repos.guildBalanceRepo.debit(guildId, -amount, {
        type: "debit",
        idempotencyKey,
        description: `Admin adjustment: ${reason || "Manual deduction"}`,
        userId: admin.id,
      });
    }

    console.log(
      `[AdminAdjust] ${amount > 0 ? "Granted" : "Deducted"} ${Math.abs(amount)} ${amount > 0 ? "to" : "from"} guild ${guildId} (balance=${after.balance})`
    );

    return {
      adjusted: amount,
      balance: after.balance,
    };
  }
}
