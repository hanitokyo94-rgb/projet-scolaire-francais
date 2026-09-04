import path from "path";
import { JsonStore } from "./json-store.js";
import type { IRedeemCodeRepo, CreditCodeValidationContext, CreditCodeValidationResult, GuildId } from "../interfaces.js";

const FILE_PATH = path.join(process.cwd(), "discord_bot", "data", "codes.json");

export class JsonRedeemCodeRepo implements IRedeemCodeRepo {
  private store = new JsonStore<Record<string, unknown>>(FILE_PATH, {}, { ttlMs: 30000 });

  async getAll(): Promise<Record<string, unknown>> {
    return this.store.read();
  }

  async getByCode(code: string): Promise<unknown | null> {
    const all = await this.getAll();
    return (all[code] as unknown) ?? null;
  }

  async save(code: string, data: unknown): Promise<void> {
    await this.store.mutate((all) => {
      (all as Record<string, unknown>)[code] = data;
      return all;
    });
  }

  // Phase 6: Credit code methods (JSON fallback — basic validation only)
  async validateCreditCode(code: string, ctx: CreditCodeValidationContext): Promise<CreditCodeValidationResult> {
    const data = await this.getByCode(code);
    if (!data) return { valid: false, reason: "not_found" };

    const codeData = data as any;
    if (codeData.type !== "credit") return { valid: false, reason: "not_credit_type" };

    const creditAmount = Number(codeData.value?.creditAmount ?? 0);
    if (creditAmount <= 0) return { valid: false, reason: "invalid_amount" };

    return { valid: true, creditAmount, code };
  }

  async recordCreditRedemption(code: string, ctx: { userId?: string; guildId?: GuildId }): Promise<void> {
    // JSON fallback: no-op (Pg handles actual redemption tracking)
    return;
  }

  async listCreditRedemptions(code: string): Promise<unknown[]> {
    // JSON fallback: return empty (Pg has the redemptions table)
    return [];
  }

  async claimSubscriptionCode(code: string, userId: string): Promise<any | null> {
    const all = await this.getAll();
    const existing = all[code] as any;
    if (!existing || existing.used) return null;
    existing.used = true;
    existing.usedBy = userId;
    existing.usedAt = new Date().toISOString();
    await this.save(code, existing);
    return existing;
  }
}

