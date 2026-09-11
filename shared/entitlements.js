import { repos } from "./repos/registry.js";
/**
 * Maps every plan string the codebase produces to a canonical DB plan code.
 * Bot strings: 'free' | 'PRO' | 'MAX'. Subscription codes: 'monthly' |
 * 'max_monthly'. Seed aliases: 'pro' | 'max'. All resolve to a code that
 * exists in `plans`.
 */
const PLAN_ALIASES = {
    free: "free",
    free_trial: "free_trial",
    trial: "free_trial",
    pro: "monthly",
    monthly: "monthly",
    max: "max_monthly",
    max_monthly: "max_monthly",
};
export function normalizePlanCode(plan) {
    if (!plan)
        return "free";
    return PLAN_ALIASES[String(plan).toLowerCase()] ?? "free";
}
/** Coerce a jsonb value that may be a number or numeric string. */
function num(v, fallback) {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
}
/**
 * Resolve the full entitlement set for a plan. Returns `null` when the plan
 * cannot be read (unknown code / DB error) so callers can fail-open.
 */
export async function getEntitlements(plan) {
    const code = normalizePlanCode(plan);
    let row = null;
    try {
        row = await repos.pricingConfigRepo.getPlan(code);
    }
    catch {
        return null;
    }
    if (!row)
        return null;
    const f = (row.features ?? {});
    const limits = (f.limits ?? {});
    const features = (f.features ?? {});
    const tiers = Array.isArray(f.allowedModelTiers) ? f.allowedModelTiers : [];
    const normLimits = {};
    for (const [k, v] of Object.entries(limits))
        normLimits[k] = num(v, Infinity);
    const normFeatures = {};
    for (const [k, v] of Object.entries(features))
        normFeatures[k] = v === true;
    return {
        code: row.code,
        creditGrant: num(row.creditGrant, 0),
        creditRenewal: typeof f.creditRenewal === "string" ? f.creditRenewal : "none",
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
export async function isEnforced() {
    try {
        const cfg = await repos.pricingConfigRepo.getBillingConfig();
        return cfg?.["billing.enforce"] === "true";
    }
    catch {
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
export async function canUseFeature(plan, featureKey) {
    const ent = await getEntitlements(plan);
    if (!ent)
        return true; // fail-open
    return ent.features[featureKey] === true;
}
/**
 * The numeric limit for a panel section (e.g. 'ticketPanel',
 * 'applicationPanel'). Returns Infinity when unknown/unreadable (fail-open).
 */
export async function getLimit(plan, section) {
    const ent = await getEntitlements(plan);
    if (!ent)
        return Infinity;
    const v = ent.limits[section];
    return typeof v === "number" ? v : Infinity;
}
/**
 * Allowed model cost tiers for a plan (for restricting model selection).
 * Returns `null` when unrestricted / unreadable.
 */
export async function getAllowedTiers(plan) {
    const ent = await getEntitlements(plan);
    if (!ent)
        return null;
    return ent.allowedModelTiers.length ? ent.allowedModelTiers : null;
}
/**
 * Resolve a guild's effective plan code from its active subscription. An
 * expired or missing subscription resolves to 'free'. FAIL-OPEN to 'free' on
 * read error (never grants more than the free tier on a blip). Server-side
 * helper for route gating (the bot already tracks its plan on serverSettings).
 */
export async function resolveGuildPlan(guildId) {
    try {
        const sub = (await repos.subscriptionRepo.getByGuildId(guildId));
        if (!sub)
            return "free";
        const active = sub.status === "active" &&
            (!sub.expiresAt || new Date(sub.expiresAt) > new Date());
        if (!active)
            return "free";
        return normalizePlanCode((sub.planCode || sub.plan));
    }
    catch {
        return "free";
    }
}
/**
 * Combined gate for a plan feature: returns true if the action should be
 * ALLOWED. When enforcement is off, always allows (dark-launch). When on,
 * defers to the plan's feature flag (fail-open on read error).
 */
export async function isFeatureAllowed(plan, featureKey) {
    if (!(await isEnforced()))
        return true;
    return canUseFeature(plan, featureKey);
}
/**
 * Combined gate for a panel limit. `currentCount` is how many the guild
 * already has. Returns whether adding one more is allowed plus the resolved
 * limit (for messaging). When enforcement is off, always allowed.
 */
export async function isWithinPanelLimit(plan, section, currentCount) {
    const limit = await getLimit(plan, section);
    if (!(await isEnforced()))
        return { allowed: true, limit };
    return { allowed: currentCount < limit, limit };
}
