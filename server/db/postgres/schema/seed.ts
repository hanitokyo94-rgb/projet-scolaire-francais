import { getDb } from "../client.js";
import { plans } from "./subscriptions.js";

/**
 * Seed the `plans` table. Plan codes here MUST cover every value written to
 * `subscriptions.plan_code` (which has a FK to `plans.code`). The dashboard,
 * redeem flow and admin grant all use the tier values `monthly` (PRO) and
 * `max_monthly` (MAX); `free` is the default. We keep `pro`/`max` as aliases
 * so older rows referencing them don't break the FK.
 *
 * Idempotent: inserts only the codes that are missing, so it can run on every boot.
 */
export async function seedPlans(): Promise<void> {
  const db = getDb();
  const existing = await db.select().from(plans);
  const existingCodes = new Set(existing.map((p: any) => p.code));

  const desired = [
    { code: "free",        name: "Free",        monthlyPrice: "0",  yearlyPrice: "0",   features: { tier: "free", aiCalls: 30, imageGen: 0, voice: false } },
    { code: "monthly",     name: "PRO",         monthlyPrice: "7",  yearlyPrice: "70",  features: { tier: "pro", aiCalls: 100, imageGen: 50, voice: true } },
    { code: "max_monthly", name: "MAX",         monthlyPrice: "14", yearlyPrice: "140", features: { tier: "max", aiCalls: -1, imageGen: 200, voice: true } },
    { code: "pro",         name: "PRO (alias)", monthlyPrice: "7",  yearlyPrice: "70",  features: { tier: "pro" } },
    { code: "max",         name: "MAX (alias)", monthlyPrice: "14", yearlyPrice: "140", features: { tier: "max" } },
  ];

  const missing = desired.filter((p) => !existingCodes.has(p.code));
  if (missing.length === 0) return;

  await db.insert(plans).values(missing as any).onConflictDoNothing();
}
