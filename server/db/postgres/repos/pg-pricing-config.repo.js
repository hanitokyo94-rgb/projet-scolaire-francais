import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { plans } from "../schema/subscriptions.js";
import { opCosts, modelTiers, topupPackages } from "../schema/billing.js";
import { botGlobalConfig } from "../schema/admin.js";
import { cacheGet, cacheDel } from "../../../../shared/redis/cache.js";
const CK = {
    plans: "pricing:plans",
    opCosts: "pricing:opCosts",
    tiers: "pricing:modelTiers",
    topup: "pricing:topup",
    config: "pricing:billingConfig",
};
/**
 * Single source of truth for all admin-editable pricing config.
 * Backend, bot, and UI all read through this. Values are cached in Redis
 * (short TTL) and invalidated on any admin edit via invalidate().
 */
export class PgPricingConfigRepo {
    get db() {
        return getDb();
    }
    async getPlans() {
        return cacheGet(CK.plans, async () => {
            const rows = await this.db.select().from(plans);
            return rows
                .map((r) => this.mapPlan(r))
                .sort((a, b) => a.sortOrder - b.sortOrder);
        }, 300);
    }
    async getPlan(code) {
        const all = await this.getPlans();
        return all.find((p) => p.code === code) ?? null;
    }
    async updatePlan(code, updates) {
        const current = await this.getPlan(code);
        if (!current)
            throw new Error(`Plan ${code} not found`);
        const patch = {};
        if (updates.name !== undefined)
            patch.name = updates.name;
        if (updates.monthlyPrice !== undefined)
            patch.monthlyPrice = String(updates.monthlyPrice);
        if (updates.yearlyPrice !== undefined)
            patch.yearlyPrice = String(updates.yearlyPrice);
        if (updates.creditGrant !== undefined)
            patch.creditGrant = String(updates.creditGrant);
        if (updates.sortOrder !== undefined)
            patch.sortOrder = updates.sortOrder;
        if (updates.active !== undefined)
            patch.active = updates.active;
        if (updates.features !== undefined) {
            patch.features = JSON.stringify(updates.features);
        }
        await this.db.update(plans).set(patch).where(eq(plans.code, code));
        await this.invalidate();
    }
    mapPlan(r) {
        const features = typeof r.features === "string"
            ? safeParse(r.features)
            : (r.features ?? {});
        return {
            code: r.code,
            name: r.name,
            monthlyPrice: Number(r.monthlyPrice ?? 0),
            yearlyPrice: Number(r.yearlyPrice ?? 0),
            creditGrant: Number(r.creditGrant ?? 0),
            sortOrder: r.sortOrder ?? 0,
            active: r.active ?? true,
            features: features,
        };
    }
    async getOpCosts() {
        return cacheGet(CK.opCosts, async () => {
            const rows = await this.db.select().from(opCosts);
            return rows.map((r) => ({
                key: r.key,
                costUsd: Number(r.costUsd),
                label: r.label,
                active: r.active,
            }));
        }, 300);
    }
    async getOpCost(key) {
        const all = await this.getOpCosts();
        return all.find((o) => o.key === key) ?? null;
    }
    async updateOpCost(key, updates) {
        const patch = {};
        if (updates.costUsd !== undefined)
            patch.costUsd = String(updates.costUsd);
        if (updates.label !== undefined)
            patch.label = updates.label;
        if (updates.active !== undefined)
            patch.active = updates.active;
        await this.db.update(opCosts).set(patch).where(eq(opCosts.key, key));
        await this.invalidate();
    }
    async getModelTiers() {
        return cacheGet(CK.tiers, async () => {
            const rows = await this.db.select().from(modelTiers);
            return rows
                .map((r) => {
                let modelIds = [];
                if (r.modelIds) {
                    try {
                        modelIds = typeof r.modelIds === "string" ? JSON.parse(r.modelIds) : r.modelIds;
                    }
                    catch {
                        modelIds = String(r.modelIds).split(",").map((s) => s.trim()).filter(Boolean);
                    }
                }
                else {
                    modelIds = [r.primaryModelId, r.fallbackModelId].filter(Boolean);
                }
                return {
                    tier: r.tier,
                    multiplier: Number(r.multiplier),
                    label: r.label,
                    primaryModelId: r.primaryModelId || modelIds[0] || null,
                    fallbackModelId: r.fallbackModelId || modelIds[1] || null,
                    modelIds: Array.isArray(modelIds) ? modelIds : [],
                    sortOrder: r.sortOrder ?? 0,
                };
            })
                .sort((a, b) => a.sortOrder - b.sortOrder);
        }, 300);
    }
    async updateModelTier(tier, updates) {
        const patch = {};
        if (updates.multiplier !== undefined)
            patch.multiplier = String(updates.multiplier);
        if (updates.label !== undefined)
            patch.label = updates.label;
        if (updates.primaryModelId !== undefined)
            patch.primaryModelId = updates.primaryModelId || null;
        if (updates.fallbackModelId !== undefined)
            patch.fallbackModelId = updates.fallbackModelId || null;
        if (updates.modelIds !== undefined) {
            const arr = Array.isArray(updates.modelIds) ? updates.modelIds : [];
            patch.modelIds = JSON.stringify(arr);
            if (arr[0])
                patch.primaryModelId = arr[0];
            if (arr[1])
                patch.fallbackModelId = arr[1];
        }
        if (updates.sortOrder !== undefined)
            patch.sortOrder = updates.sortOrder;
        await this.db.update(modelTiers).set(patch).where(eq(modelTiers.tier, tier));
        await this.invalidate();
    }
    async getTopupPackages() {
        return cacheGet(CK.topup, async () => {
            const rows = await this.db.select().from(topupPackages);
            return rows
                .map((r) => ({
                id: r.id,
                amountUsd: Number(r.amountUsd),
                bonusUsd: Number(r.bonusUsd ?? 0),
                label: r.label,
                active: r.active,
                sortOrder: r.sortOrder ?? 0,
            }))
                .sort((a, b) => a.sortOrder - b.sortOrder);
        }, 300);
    }
    async getBillingConfig() {
        return cacheGet(CK.config, async () => {
            const rows = await this.db.select().from(botGlobalConfig);
            const out = {};
            for (const r of rows)
                out[r.key] = r.value;
            return out;
        }, 300);
    }
    async updateBillingConfig(entries, updatedBy) {
        for (const [key, value] of Object.entries(entries)) {
            await this.db.insert(botGlobalConfig)
                .values({
                key,
                value: String(value),
                updatedAt: new Date(),
                updatedBy: updatedBy ?? null,
            })
                .onConflictDoUpdate({
                target: botGlobalConfig.key,
                set: {
                    value: String(value),
                    updatedAt: new Date(),
                    updatedBy: updatedBy ?? null,
                },
            });
        }
        await this.invalidate();
    }
    async invalidate() {
        await Promise.all(Object.values(CK).map((k) => cacheDel(k)));
    }
}
function safeParse(s) {
    try {
        return JSON.parse(s);
    }
    catch {
        return {};
    }
}
