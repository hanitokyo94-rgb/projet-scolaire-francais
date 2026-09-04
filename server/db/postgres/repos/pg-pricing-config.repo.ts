import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { plans } from "../schema/subscriptions.js";
import { opCosts, modelTiers, topupPackages } from "../schema/billing.js";
import { botGlobalConfig } from "../schema/admin.js";
import type {
  IPricingConfigRepo,
  PlanEntitlements,
  OpCost,
  ModelTier,
  TopupPackage,
} from "../../../../shared/repos/interfaces.js";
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
export class PgPricingConfigRepo implements IPricingConfigRepo {
  private get db() {
    return getDb();
  }

  async getPlans(): Promise<PlanEntitlements[]> {
    return cacheGet(CK.plans, async () => {
      const rows = await this.db.select().from(plans);
      return rows
        .map((r: any) => this.mapPlan(r))
        .sort((a, b) => a.sortOrder - b.sortOrder);
    }, 300);
  }

  async getPlan(code: string): Promise<PlanEntitlements | null> {
    const all = await this.getPlans();
    return all.find((p) => p.code === code) ?? null;
  }

  async updatePlan(code: string, updates: Partial<PlanEntitlements>): Promise<void> {
    const current = await this.getPlan(code);
    if (!current) throw new Error(`Plan ${code} not found`);

    const patch: any = {};
    if (updates.name !== undefined) patch.name = updates.name;
    if (updates.monthlyPrice !== undefined) patch.monthlyPrice = String(updates.monthlyPrice);
    if (updates.yearlyPrice !== undefined) patch.yearlyPrice = String(updates.yearlyPrice);
    if (updates.creditGrant !== undefined) patch.creditGrant = String(updates.creditGrant);
    if (updates.sortOrder !== undefined) patch.sortOrder = updates.sortOrder;
    if (updates.active !== undefined) patch.active = updates.active;
    if (updates.features !== undefined) {
      patch.features = JSON.stringify(updates.features);
    }

    await this.db.update(plans).set(patch).where(eq(plans.code, code));
    await this.invalidate();
  }

  private mapPlan(r: any): PlanEntitlements {
    const features =
      typeof r.features === "string"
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
      features: features as Record<string, unknown>,
    };
  }

  async getOpCosts(): Promise<OpCost[]> {
    return cacheGet(CK.opCosts, async () => {
      const rows = await this.db.select().from(opCosts);
      return rows.map((r: any) => ({
        key: r.key,
        costUsd: Number(r.costUsd),
        label: r.label,
        active: r.active,
      }));
    }, 300);
  }

  async getOpCost(key: string): Promise<OpCost | null> {
    const all = await this.getOpCosts();
    return all.find((o) => o.key === key) ?? null;
  }

  async updateOpCost(key: string, updates: Partial<OpCost>): Promise<void> {
    const patch: any = {};
    if (updates.costUsd !== undefined) patch.costUsd = String(updates.costUsd);
    if (updates.label !== undefined) patch.label = updates.label;
    if (updates.active !== undefined) patch.active = updates.active;

    await this.db.update(opCosts).set(patch).where(eq(opCosts.key, key));
    await this.invalidate();
  }

  async getModelTiers(): Promise<ModelTier[]> {
    return cacheGet(CK.tiers, async () => {
      const rows = await this.db.select().from(modelTiers);
      return rows
        .map((r: any) => {
          let modelIds: string[] = [];
          if (r.modelIds) {
            try {
              modelIds = typeof r.modelIds === "string" ? JSON.parse(r.modelIds) : r.modelIds;
            } catch {
              modelIds = String(r.modelIds).split(",").map((s) => s.trim()).filter(Boolean);
            }
          } else {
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

  async updateModelTier(tier: string, updates: Partial<ModelTier>): Promise<void> {
    const patch: any = {};
    if (updates.multiplier !== undefined) patch.multiplier = String(updates.multiplier);
    if (updates.label !== undefined) patch.label = updates.label;
    if (updates.primaryModelId !== undefined) patch.primaryModelId = updates.primaryModelId || null;
    if (updates.fallbackModelId !== undefined) patch.fallbackModelId = updates.fallbackModelId || null;
    if (updates.modelIds !== undefined) {
      const arr = Array.isArray(updates.modelIds) ? updates.modelIds : [];
      patch.modelIds = JSON.stringify(arr);
      if (arr[0]) patch.primaryModelId = arr[0];
      if (arr[1]) patch.fallbackModelId = arr[1];
    }
    if (updates.sortOrder !== undefined) patch.sortOrder = updates.sortOrder;

    await this.db.update(modelTiers).set(patch).where(eq(modelTiers.tier, tier));
    await this.invalidate();
  }

  async getTopupPackages(): Promise<TopupPackage[]> {
    return cacheGet(CK.topup, async () => {
      const rows = await this.db.select().from(topupPackages);
      return rows
        .map((r: any) => ({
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

  async getBillingConfig(): Promise<Record<string, string>> {
    return cacheGet(CK.config, async () => {
      const rows = await this.db.select().from(botGlobalConfig);
      const out: Record<string, string> = {};
      for (const r of rows as any[]) out[r.key] = r.value;
      return out;
    }, 300);
  }

  async updateBillingConfig(entries: Record<string, string>, updatedBy?: string): Promise<void> {
    for (const [key, value] of Object.entries(entries)) {
      await (this.db.insert(botGlobalConfig) as any)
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

  async invalidate(): Promise<void> {
    await Promise.all(Object.values(CK).map((k) => cacheDel(k)));
  }
}

function safeParse(s: string): Record<string, unknown> {
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}
