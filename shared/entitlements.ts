import { repos } from "./repos/registry.js";
import type { PlanEntitlements } from "./repos/interfaces.js";

/**
 * Shared entitlements layer (Phase 4).
 * ──────────────────────────────────────────────────────────────────────────
 * Single source of truth for "what is this plan allowed to do" — panel limits,
 * feature flags, and allowed model tiers. Reads `plans.features` via
 * pricingConfigRepo (Redis-cached), so every value is admin-editable with no
 * code change. Used by both the server (route gating) and the bot (feature
 * gating) — imported as a `.js` specifier so the CommonJS bot loads it under
 * the forked tsx loader, same as other shared modules.
 *
 * All reads FAIL-OPEN: on any config/read error the caller is treated as
 * unrestricted, so a transient DB blip never blocks a legitimate action. The
 * actual blocking is additionally gated behind `billing.enforce` (see
 * `isEnforced`), so Phase 4 ships dark until an admin turns it on — mirroring
 * the Phase 3 metering flag.
 */

export interface Entitlements {
  code: string;
  creditGrant: number;
  creditRenewal: string;
  limits: Record<string, number>;
  features: Record<string, boolean>;
  allowedModelTiers: string[];
}

/**
 * Maps every plan string the codebase produces to a canonical DB plan code.
 * Bot strings: 'free' | 'PRO' | 'MAX'. Subscription codes: 'monthly' |
 * 'max_monthly'. Seed aliases: 'pro' | 'max'. All resolve to a code that
 * exists in `plans`.
 */
const PLAN_ALIASES: Record<string, string> = {
  free: "free",
  free_trial: "free_trial",
  trial: "free_trial",
  pro: "monthly",
  monthly: "monthly",
  max: "max_monthly",
  max_monthly: "max_monthly",
};

export function normalizePlanCode(plan?: string | null): string {
  if (!plan) return "free";
  return PLAN_ALIASES[String(plan).toLowerCase()] ?? "free";
}

/** Coerce a jsonb value that may be a number or numeric string. */
function num(v: unknown, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Resolve the full entitlement set for a plan. Returns `null` when the plan
 * cannot be read (unknown code / DB error) so callers can fail-open.
 */
export async function getEntitlements(plan?: string | null): Promise<Entitlements | null> {
  const code = normalizePlanCode(plan);
  let row: PlanEntitlements | null = null;
  try {
    row = await repos.pricingConfigRepo.getPlan(code);
  } catch {
    return null;
  }
  if (!row) return null;

  const f = (row.features ?? {}) as Record<string, unknown>;
  const limits = (f.limits ?? {}) as Record<string, unknown>;
  const features = (f.features ?? {}) as Record<string, unknown>;
  const tiers = Array.isArray(f.allowedModelTiers) ? (f.allowedModelTiers as string[]) : [];

  const normLimits: Record<string, number> = {};
  for (const [k, v] of Object.entries(limits)) normLimits[k] = num(v, Infinity);

  const normFeatures: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(features)) normFeatures[k] = v === true;

  return {
    code: row.code,
    creditGrant: num(row.creditGrant, 0),
    creditRenewal: typeof f.creditRenewal === "string" ? (f.creditRenewal as string) : "none",
    limits: normLimits,
    features: normFeatures,
    allowedModelTiers: tiers,
  };
}

/**
 * Whether Phase 3/4 enforcement (credit blocking + entitlement gating) is
 * active. Reads the `billing.enforce` key from billing config. FAIL-OPEN: any
 * read error returns false so a config blip never blocks users. Ships `false`
 * until credit grants (Phase 5) exist and an admin flips it on.
 */
export async function isEnforced(): Promise<boolean> {
  try {
    const cfg = await repos.pricingConfigRepo.getBillingConfig();
    return cfg?.["billing.enforce"] === "true";
  } catch {
    return false;
  }
}

/**
 * Is `featureKey` (e.g. 'aiCharacters', 'botCustomization',
 * 'advancedProtection', 'dataTransfer') enabled for this plan? FAIL-OPEN:
 * returns true when entitlements can't be read. This is a PURE entitlement
 * read — combine with `isEnforced()` at the call site to decide whether to
 * actually block.
 */
export async function canUseFeature(plan: string | null | undefined, featureKey: string): Promise<boolean> {
  const ent = await getEntitlements(plan);
  if (!ent) return true; // fail-open
  return ent.features[featureKey] === true;
}

/**
 * The numeric limit for a panel section (e.g. 'ticketPanel',
 * 'applicationPanel'). Returns Infinity when unknown/unreadable (fail-open).
 */
export async function getLimit(plan: string | null | undefined, section: string): Promise<number> {
  const ent = await getEntitlements(plan);
  if (!ent) return Infinity;
  const v = ent.limits[section];
  return typeof v === "number" ? v : Infinity;
}

/**
 * Allowed model cost tiers for a plan (for restricting model selection).
 * Returns `null` when unrestricted / unreadable.
 */
export async function getAllowedTiers(plan: string | null | undefined): Promise<string[] | null> {
  const ent = await getEntitlements(plan);
  if (!ent) return null;
  return ent.allowedModelTiers.length ? ent.allowedModelTiers : null;
}

/**
 * Resolve a guild's effective plan code from its active subscription. An
 * expired or missing subscription resolves to 'free'. FAIL-OPEN to 'free' on
 * read error (never grants more than the free tier on a blip). Server-side
 * helper for route gating (the bot already tracks its plan on serverSettings).
 */
export async function resolveGuildPlan(guildId: string): Promise<string> {
  try {
    const sub = (await repos.subscriptionRepo.getByGuildId(guildId)) as Record<string, unknown> | null;
    if (!sub) return "free";
    const active =
      sub.status === "active" &&
      (!sub.expiresAt || new Date(sub.expiresAt as string) > new Date());
    if (!active) return "free";
    return normalizePlanCode((sub.planCode || sub.plan) as string);
  } catch {
    return "free";
  }
}

/**
 * Combined gate for a plan feature: returns true if the action should be
 * ALLOWED. When enforcement is off, always allows (dark-launch). When on,
 * defers to the plan's feature flag (fail-open on read error).
 */
export async function isFeatureAllowed(plan: string | null | undefined, featureKey: string): Promise<boolean> {
  if (!(await isEnforced())) return true;
  return canUseFeature(plan, featureKey);
}

/**
 * Combined gate for a panel limit. `currentCount` is how many the guild
 * already has. Returns whether adding one more is allowed plus the resolved
 * limit (for messaging). When enforcement is off, always allowed.
 */
export async function isWithinPanelLimit(
  plan: string | null | undefined,
  section: string,
  currentCount: number,
): Promise<{ allowed: boolean; limit: number }> {
  const limit = await getLimit(plan, section);
  if (!(await isEnforced())) return { allowed: true, limit };
  return { allowed: currentCount < limit, limit };
}
