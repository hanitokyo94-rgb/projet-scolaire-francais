'use strict';

/**
 * Pricing / metering engine (Phase 3).
 * ──────────────────────────────────────────────────────────────────────────
 * Single deduction point for the bot. Reads all costs/tiers/plan entitlements
 * from `pricingConfigRepo` (the DB-driven source of truth) and moves credit
 * through the atomic `guildBalanceRepo`.
 *
 * Every value here is admin-editable at runtime — nothing is hard-coded.
 *
 * Enforcement is gated by the `billing.enforce` key in billingConfig:
 *   - false (default): meter + attempt charge, but NEVER block or throw. This
 *     lets Phase 3 ship with no behavioural change until credit grants
 *     (Phase 5) exist and an admin flips enforcement on.
 *   - true: pre-check throws InsufficientCreditsError before any LLM call, and
 *     a post-success debit that overdraws throws (drain safety-net mid-loop).
 */

const { getRepos } = require('./db');
const {
  InsufficientCreditsError,
  isInsufficientCreditsError,
} = require('../../shared/errors/insufficient-credits.error.js');

// op key → usage_events.type
const OP_USAGE_TYPE = {
  ai_message: 'ai_call',
  image: 'image_gen',
  action: 'action',
  voice: 'voice',
};

let _chargeSeq = 0;

function round6(n) {
  return Math.round((Number(n) || 0) * 1e6) / 1e6;
}

/** Build a globally-unique idempotency key for a single charge. */
function buildIdempotencyKey(guildId, opType, reference) {
  _chargeSeq = (_chargeSeq + 1) % Number.MAX_SAFE_INTEGER;
  const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}${_chargeSeq}`;
  return `ai:${guildId}:${opType}:${reference || 'na'}:${suffix}`;
}

/** Whether credit enforcement (blocking) is active. Cached via pricingConfig Redis TTL. */
async function isEnforced() {
  try {
    const cfg = await getRepos().pricingConfigRepo.getBillingConfig();
    return cfg?.['billing.enforce'] === 'true';
  } catch {
    return false; // fail-open: never block on a config read error
  }
}

/**
 * Resolve the credit cost of one operation for a given model cost tier.
 * cost = opCost.base × modelTier.multiplier.
 * @param {string} opType  - "ai_message" | "image" | "action" | "voice" | ...
 * @param {string} [costTier="lite"]
 * @returns {Promise<number>} cost in USD credits (0 if op inactive/unknown)
 */
async function resolveCost(opType, costTier = 'lite') {
  const repos = getRepos();
  const [op, tiers] = await Promise.all([
    repos.pricingConfigRepo.getOpCost(opType),
    repos.pricingConfigRepo.getModelTiers(),
  ]);
  if (!op || op.active === false) return 0;
  const base = Number(op.costUsd) || 0;
  const tier = tiers.find((t) => t.tier === (costTier || 'lite'));
  const mult = tier ? Number(tier.multiplier) || 1 : 1;
  return round6(base * mult);
}

/**
 * Allowed model cost tiers for a plan, from plan entitlements.
 * Bot plan strings ('free'|'PRO'|'MAX') map to DB plan codes by lowercasing
 * (seed provides 'pro'/'max' aliases). Returns null when unrestricted/unknown.
 * @returns {Promise<string[]|null>}
 */
async function getAllowedTiers(planCode) {
  if (!planCode) return null;
  try {
    const plan = await getRepos().pricingConfigRepo.getPlan(String(planCode).toLowerCase());
    const tiers = plan?.features?.allowedModelTiers;
    return Array.isArray(tiers) && tiers.length ? tiers : null;
  } catch {
    return null;
  }
}

/** Current guild balance (0 when no wallet yet). */
async function getBalance(guildId) {
  if (!guildId) return 0;
  try {
    const bal = await getRepos().guildBalanceRepo.getByGuildId(guildId);
    return bal ? Number(bal.balance) || 0 : 0;
  } catch {
    return 0;
  }
}

/**
 * Cheap pre-check: does the guild have at least the minimum cost for `opType`?
 * Uses the base (lite) tier cost as the floor.
 */
async function hasCredit(guildId, opType = 'ai_message') {
  if (!guildId) return true;
  const minCost = await resolveCost(opType, 'lite');
  if (minCost <= 0) return true; // free op
  const balance = await getBalance(guildId);
  return balance >= minCost;
}

/**
 * Enforce credit availability before consuming an LLM call.
 * Throws InsufficientCreditsError ONLY when enforcement is on.
 */
async function assertCredit(guildId, opType = 'ai_message') {
  if (!guildId) return;
  if (!(await isEnforced())) return;
  const minCost = await resolveCost(opType, 'lite');
  if (minCost <= 0) return;
  const balance = await getBalance(guildId);
  if (balance < minCost) {
    throw new InsufficientCreditsError(guildId, minCost, balance);
  }
}

/**
 * Charge a guild for one completed operation and record a usage event.
 *
 * Always records the usage event (metrics), even when the charge is skipped.
 * When enforcement is on and the balance cannot cover the cost, the
 * InsufficientCreditsError is re-thrown so the caller (agent loop) can stop
 * with a recharge message. When enforcement is off, the charge is silently
 * skipped and the operation proceeds.
 *
 * @param {string} guildId
 * @param {Object} opts
 * @param {string} [opts.userId]
 * @param {string} [opts.opType="ai_message"]
 * @param {string} [opts.costTier="lite"]
 * @param {string} [opts.model]
 * @param {Object} [opts.usage]        - LLM usage ({ prompt_tokens, completion_tokens, total_tokens })
 * @param {number} [opts.durationMs]
 * @param {boolean}[opts.success=true]
 * @param {string} [opts.reference]    - ties ledger/usage row to a source (e.g. messageId)
 * @returns {Promise<{ cost:number, balanceBefore:number|null, balanceAfter:number|null, charged:boolean }>}
 */
async function chargeGuild(guildId, opts = {}) {
  const {
    userId,
    opType = 'ai_message',
    costTier = 'lite',
    model,
    usage,
    durationMs,
    success = true,
    reference,
    client, // Discord client for notifications
  } = opts;

  const repos = getRepos();
  const cost = await resolveCost(opType, costTier);
  const enforce = await isEnforced();

  let balanceBefore = await getBalance(guildId);
  let balanceAfter = balanceBefore;
  let charged = false;

  if (cost > 0 && guildId) {
    try {
      const after = await repos.guildBalanceRepo.debit(guildId, cost, {
        type: 'debit',
        idempotencyKey: buildIdempotencyKey(guildId, opType, reference),
        description: opType,
        reference,
        userId,
      });
      balanceAfter = Number(after.balance) || 0;
      charged = true;

      // Check balance and notify if needed (Phase 9)
      if (client) {
        try {
          const notificationService = require('./notification.service.js').default;
          await notificationService.checkBalanceAndNotify(client, guildId, balanceAfter);
        } catch (err) {
          console.error('[Pricing] notification check failed:', err.message);
        }
      }
    } catch (err) {
      if (isInsufficientCreditsError(err)) {
        if (enforce) {
          // Record the failed (uncharged) attempt for observability, then bubble.
          await recordUsage(repos, guildId, {
            userId, opType, model, usage, durationMs,
            success: false, cost, balanceBefore, balanceAfter: balanceBefore,
            errorCode: 'INSUFFICIENT_CREDITS',
          });
          throw err;
        }
        // enforcement off → skip charge, continue
      } else {
        console.error('[Pricing] charge failed:', err.message);
      }
    }
  }

  await recordUsage(repos, guildId, {
    userId, opType, model, usage, durationMs, success, cost, balanceBefore, balanceAfter,
  });

  return { cost, balanceBefore, balanceAfter, charged };
}

async function recordUsage(repos, guildId, d) {
  if (!guildId) return;
  try {
    await repos.usageRepo.save(guildId, {
      userId: d.userId,
      type: OP_USAGE_TYPE[d.opType] || 'ai_call',
      model: d.model,
      inputTokens: d.usage?.prompt_tokens,
      outputTokens: d.usage?.completion_tokens,
      costMicroCredits: Math.round((d.cost || 0) * 1e6),
      balanceBefore: d.balanceBefore,
      balanceAfter: d.balanceAfter,
      durationMs: d.durationMs,
      success: d.success !== false,
      errorCode: d.errorCode,
      timestamp: new Date(),
    });
  } catch (err) {
    console.error('[Pricing] usage record failed:', err.message);
  }
}

/**
 * Get the primary and fallback model IDs for a given cost tier.
 * Returns null if no specific models are configured for the tier.
 * @param {string} tier - "lite" | "standard" | "pro" | "ultra"
 * @returns {Promise<{ primary: string|null, fallback: string|null } | null>}
 */
async function getTierModels(tier) {
  try {
    const tiers = await getRepos().pricingConfigRepo.getModelTiers();
    const tierData = tiers.find((t) => t.tier === tier);
    if (!tierData) return null;
    return {
      primary: tierData.primaryModelId || null,
      fallback: tierData.fallbackModelId || null,
      modelIds: tierData.modelIds || [tierData.primaryModelId, tierData.fallbackModelId].filter(Boolean),
    };
  } catch {
    return null;
  }
}

module.exports = {
  resolveCost,
  getAllowedTiers,
  getTierModels,
  getBalance,
  hasCredit,
  assertCredit,
  chargeGuild,
  isEnforced,
  InsufficientCreditsError,
  isInsufficientCreditsError,
};
