import { getDb } from "../client.js";
import { plans } from "./subscriptions.js";
import { opCosts, modelTiers, topupPackages } from "./billing.js";
import { botGlobalConfig } from "./admin.js";

/**
 * Seed the `plans` table. Plan codes here MUST cover every value written to
 * `subscriptions.plan_code` (which has a FK to `plans.code`). The dashboard,
 * redeem flow and admin grant all use the tier values `monthly` (PRO) and
 * `max_monthly` (MAX); `free` is the default, `free_trial` is the 3-day trial.
 * We keep `pro`/`max` as aliases so older rows referencing them don't break the FK.
 *
 * `creditGrant` = AI credit (USD) granted per billing period. `features` jsonb
 * carries the entitlement schema: { creditRenewal, limits, features, allowedModelTiers }.
 * All values are admin-editable from the panel — these are defaults only.
 *
 * Idempotent: inserts only the codes that are missing, so it can run on every boot.
 */
export async function seedPlans(): Promise<void> {
  const db = getDb();
  const existing = await db.select().from(plans);
  const existingCodes = new Set(existing.map((p: any) => p.code));

  // `applicationButton` is per-panel, not per-guild. MAX is "unlimited" as far as
  // the product goes, but Discord itself caps a message at 25 buttons (5 rows × 5),
  // so the top value is 25 rather than 999 — a higher number would promise
  // something Discord rejects at send time.
  const trialFeatures = {
    creditRenewal: "none",
    limits: { ticketPanel: 1, applicationPanel: 1, applicationButton: 2, suggestionPanel: 1, feedbackPanel: 1 },
    features: { aiCharacters: false, botCustomization: false, advancedProtection: false, dataTransfer: false },
    allowedModelTiers: ["lite"],
  };
  const freeFeatures = {
    creditRenewal: "monthly",
    limits: { ticketPanel: 1, applicationPanel: 1, applicationButton: 2, suggestionPanel: 1, feedbackPanel: 1 },
    features: { aiCharacters: false, botCustomization: false, advancedProtection: false, dataTransfer: false },
    allowedModelTiers: ["lite"],
  };
  const proFeatures = {
    creditRenewal: "monthly",
    limits: { ticketPanel: 3, applicationPanel: 3, applicationButton: 8, suggestionPanel: 3, feedbackPanel: 3 },
    features: { aiCharacters: false, botCustomization: false, advancedProtection: true, dataTransfer: true },
    allowedModelTiers: ["lite", "standard", "pro"],
  };
  const maxFeatures = {
    creditRenewal: "monthly",
    limits: { ticketPanel: 999, applicationPanel: 999, applicationButton: 25, suggestionPanel: 999, feedbackPanel: 999 },
    features: { aiCharacters: true, botCustomization: true, advancedProtection: true, dataTransfer: true },
    allowedModelTiers: ["lite", "standard", "pro", "ultra"],
  };

  const desired = [
    { code: "free_trial",  name: "Free Trial",  monthlyPrice: "0",  yearlyPrice: "0",   creditGrant: "5",   sortOrder: 0, features: trialFeatures },
    { code: "free",        name: "Free",        monthlyPrice: "0",  yearlyPrice: "0",   creditGrant: "1",   sortOrder: 1, features: freeFeatures },
    { code: "monthly",     name: "PRO",         monthlyPrice: "7",  yearlyPrice: "70",  creditGrant: "50",  sortOrder: 2, features: proFeatures },
    { code: "max_monthly", name: "MAX",         monthlyPrice: "14", yearlyPrice: "140", creditGrant: "100", sortOrder: 3, features: maxFeatures },
    { code: "pro",         name: "PRO (alias)", monthlyPrice: "7",  yearlyPrice: "70",  creditGrant: "50",  sortOrder: 2, features: proFeatures },
    { code: "max",         name: "MAX (alias)", monthlyPrice: "14", yearlyPrice: "140", creditGrant: "100", sortOrder: 3, features: maxFeatures },
  ];

  const missing = desired.filter((p) => !existingCodes.has(p.code));
  if (missing.length === 0) return;

  await db.insert(plans).values(missing as any).onConflictDoNothing();
}

/**
 * Seed the billing config tables: operation base costs, model cost tiers,
 * top-up packages, and billing key-value config (tax/trial/thresholds).
 * All admin-editable; these are the initial defaults. Idempotent per row.
 */
export async function seedBilling(): Promise<void> {
  const db = getDb();

  // Operation base costs (USD)
  const desiredOps = [
    { key: "ai_message", costUsd: "0.01", label: "AI Message" },
    { key: "image",      costUsd: "0.02", label: "Image Generation" },
    { key: "action",     costUsd: "0.03", label: "Agent Action" },
    { key: "voice",      costUsd: "0.02", label: "Voice Message" },
  ];
  const existingOps = new Set((await db.select().from(opCosts)).map((o: any) => o.key));
  const missingOps = desiredOps.filter((o) => !existingOps.has(o.key));
  if (missingOps.length) await db.insert(opCosts).values(missingOps as any).onConflictDoNothing();

  // Model cost tiers (multipliers)
  const desiredTiers = [
    { tier: "lite",     multiplier: "1",   label: "Lite",     sortOrder: 0 },
    { tier: "standard", multiplier: "1.5", label: "Standard", sortOrder: 1 },
    { tier: "pro",      multiplier: "2",   label: "Pro",      sortOrder: 2 },
    { tier: "ultra",    multiplier: "3",   label: "Ultra",    sortOrder: 3 },
  ];
  const existingTiers = new Set((await db.select().from(modelTiers)).map((item: any) => item.tier));
  const missingTiers = desiredTiers.filter((item) => !existingTiers.has(item.tier));
  if (missingTiers.length) await db.insert(modelTiers).values(missingTiers as any).onConflictDoNothing();

  // Top-up packages
  const existingPkgs = await db.select().from(topupPackages);
  if (existingPkgs.length === 0) {
    await db.insert(topupPackages).values([
      { amountUsd: "10",  bonusUsd: "0", label: "$10",  sortOrder: 0 },
      { amountUsd: "25",  bonusUsd: "0", label: "$25",  sortOrder: 1 },
      { amountUsd: "50",  bonusUsd: "0", label: "$50",  sortOrder: 2 },
      { amountUsd: "100", bonusUsd: "0", label: "$100", sortOrder: 3 },
    ] as any).onConflictDoNothing();
  }

  // Billing config (key-value) — tax, trial, thresholds, transfer cooldown
  const desiredConfig = [
    { key: "tax.percent",            value: "0" },
    { key: "currency.default",       value: "USD" },
    { key: "currency.enabled",       value: "USD" },
    { key: "trial.days",             value: "3" },
    { key: "trial.credit",           value: "5" },
    { key: "trial.allowReactivation", value: "false" },
    { key: "transfer.cooldownDays",  value: "14" },
    { key: "balance.lowThreshold",   value: "1" },
    { key: "billing.enforce",        value: "false" },
  ];
  const existingCfg = new Set((await db.select().from(botGlobalConfig)).map((c: any) => c.key));
  const missingCfg = desiredConfig.filter((c) => !existingCfg.has(c.key));
  if (missingCfg.length) await db.insert(botGlobalConfig).values(missingCfg as any).onConflictDoNothing();
}
