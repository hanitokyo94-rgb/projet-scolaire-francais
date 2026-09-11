import path from "path";
import { JsonStore } from "./json-store.js";
const FILE_PATH = path.join(process.cwd(), "discord_bot", "data", "codes.json");
export class JsonRedeemCodeRepo {
    store = new JsonStore(FILE_PATH, {}, { ttlMs: 30000 });
    async getAll() {
        return this.store.read();
    }
    async getByCode(code) {
        const all = await this.getAll();
        return all[code] ?? null;
    }
    async save(code, data) {
        await this.store.mutate((all) => {
            all[code] = data;
            return all;
        });
    }
    // Phase 6: Credit code methods (JSON fallback — basic validation only)
    async validateCreditCode(code, ctx) {
        const data = await this.getByCode(code);
        if (!data)
            return { valid: false, reason: "not_found" };
        const codeData = data;
        if (codeData.type !== "credit")
            return { valid: false, reason: "not_credit_type" };
        const creditAmount = Number(codeData.value?.creditAmount ?? 0);
        if (creditAmount <= 0)
            return { valid: false, reason: "invalid_amount" };
        return { valid: true, creditAmount, code };
    }
    async recordCreditRedemption(code, ctx) {
        // JSON fallback: no-op (Pg handles actual redemption tracking)
        return;
    }
    async listCreditRedemptions(code) {
        // JSON fallback: return empty (Pg has the redemptions table)
        return [];
    }
    async claimSubscriptionCode(code, userId) {
        const all = await this.getAll();
        const existing = all[code];
        if (!existing || existing.used)
            return null;
        existing.used = true;
        existing.usedBy = userId;
        existing.usedAt = new Date().toISOString();
        await this.save(code, existing);
        return existing;
    }
}
