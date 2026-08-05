'use strict';

/**
 * Auto-deny sweeper for stale application submissions.
 *
 * A button with `autoDeny.enabled` denies any submission still `pending` after
 * `autoDeny.afterDays`. Modelled on `ticket/idle-checker.js`: a distributed lock
 * per guild when Redis is up, a plain 5-minute interval otherwise.
 *
 * The denial runs through `applyDecision`, the same path a moderator's Deny
 * button takes — so the applicant's DM, the workflow's `onDeny` actions and the
 * audit log all happen exactly as they would manually. `applyDecision` claims
 * the record before doing anything, so a moderator deciding at the same instant
 * as the sweep wins and the sweep becomes a no-op.
 */

const { loadAllConfigs, loadSubmissions, parseSubmissionKey } = require('./store');

let withLock = null;
try {
  withLock = require('../../../shared/redis/locks.js').withLock;
} catch {
  /* not yet available */
}

const CHECK_INTERVAL = 5 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Sweeps one guild. Never throws — a bad guild must not stop the others. */
async function processGuild(client, guildId, config) {
  // Index buttons that actually want sweeping, so a guild with auto-deny off
  // everywhere costs one config read and no submission read at all.
  const targets = new Map();
  for (const panel of config.panels || []) {
    for (const button of panel.buttons || []) {
      if (!button?.autoDeny?.enabled) continue;
      targets.set(`${panel.id}:${button.id}`, { panel, button });
    }
  }
  if (!targets.size) return 0;

  const guild = client.guilds.cache.get(guildId) || (await client.guilds.fetch(guildId).catch(() => null));
  if (!guild) return 0;

  const submissions = await loadSubmissions(guildId);
  const now = Date.now();
  let denied = 0;

  // Required lazily: applications-handler requires this module's siblings, and a
  // top-level require here would close the cycle.
  const { applyDecision } = require('../applications-handler');

  for (const [userId, byKey] of Object.entries(submissions || {})) {
    if (!byKey || typeof byKey !== 'object') continue;

    for (const [key, sub] of Object.entries(byKey)) {
      if (!sub || sub.status !== 'pending' || !sub.timestamp) continue;

      const { panelId, buttonId } = parseSubmissionKey(key);
      const target = targets.get(`${panelId}:${buttonId}`);
      if (!target) continue;

      // afterDays 0 would deny instantly on the next tick, which is a footgun in
      // a numeric input — treat it as "not configured".
      const days = Number(target.button.autoDeny.afterDays) || 0;
      if (days <= 0) continue;
      if (now - sub.timestamp < days * DAY_MS) continue;

      const ok = await applyDecision({
        client,
        guild,
        panel: target.panel,
        button: target.button,
        applicantId: userId,
        accepted: false,
        reason: `Automatically denied after ${days} day(s) without a decision.`,
        deciderId: null,
      }).catch((err) => {
        console.error(`[Applications] auto-deny failed for ${userId} in ${guildId}:`, err.message);
        return false;
      });

      if (ok) denied++;
    }
  }

  if (denied) console.log(`[Applications] Auto-denied ${denied} stale submission(s) in guild ${guildId}`);
  return denied;
}

async function sweepGuild(client, guildId, config) {
  const run = () => processGuild(client, guildId, config);
  if (!withLock) return run();
  try {
    return await withLock(`applications-autodeny:${guildId}`, 30000, run);
  } catch {
    // Lock busy — another instance is sweeping this guild.
    return 0;
  }
}

async function sweepAll(client) {
  let guilds = [];
  try {
    guilds = await loadAllConfigs();
  } catch (err) {
    console.error('[Applications] Auto-deny sweep could not read configs:', err.message);
    return;
  }

  for (const { guildId, config } of guilds) {
    try {
      await sweepGuild(client, guildId, config);
    } catch (err) {
      console.error(`[Applications] Auto-deny sweep failed for guild ${guildId}:`, err.message);
    }
  }
}

function startAutoDenySweeper(client) {
  setInterval(() => {
    sweepAll(client).catch((err) => console.error('[Applications] Auto-deny sweep error:', err.message));
  }, CHECK_INTERVAL);

  console.log('[Applications] Auto-deny sweeper started (5min interval, lock-per-guild)');
}

module.exports = { startAutoDenySweeper, sweepAll, processGuild };
