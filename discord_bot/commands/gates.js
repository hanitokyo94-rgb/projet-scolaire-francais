'use strict';
// ─── Commands · gates.js ─────────────────────────────────────────────────────
// Pure, dependency-free logic for the slash-command system: config resolution,
// dashboard gates (channels / roles / enabled / permission / cooldown), alias
// sanitizing and registration-payload building & validation.
// Kept free of heavy requires so it can be unit-tested in plain node.

const DISCORD_NAME_RE = /^[-a-z0-9_\u00C0-\u024F\u1F00-\u1FFF]{1,32}$/;

/** Resolve the catalog entry for an invoked command name (primary name or alias).
 *  Case-insensitive on both: Discord registers lowercase names, but aliases
 *  stored by older dashboard versions may keep their original casing. */
function resolveCommandEntry(config, invokedName) {
  const commands = Array.isArray(config?.commands) ? config.commands : [];
  const name = typeof invokedName === 'string' ? invokedName.trim().toLowerCase() : '';
  if (!name) return null;
  const byName = commands.find((c) => c.name === name);
  if (byName) return byName;
  return (
    commands.find(
      (c) => Array.isArray(c.aliases) && c.aliases.some((a) => typeof a === 'string' && a.toLowerCase() === name),
    ) || null
  );
}

/** Channel gates: enabledChannels (allowlist) wins, then disabledChannels. */
function checkChannelGate(entry, channelId) {
  if (!entry) return false;
  if (Array.isArray(entry.enabledChannels) && entry.enabledChannels.length > 0) {
    return entry.enabledChannels.includes(channelId);
  }
  if (Array.isArray(entry.disabledChannels) && entry.disabledChannels.includes(channelId)) {
    return false;
  }
  return true;
}

/** Role gates: enabledRoles (allowlist) wins, then disabledRoles. */
function checkRoleGate(entry, memberRoleIds) {
  if (!entry) return false;
  const roles = Array.isArray(memberRoleIds) ? memberRoleIds : [];
  if (Array.isArray(entry.enabledRoles) && entry.enabledRoles.length > 0) {
    return roles.some((r) => entry.enabledRoles.includes(r));
  }
  if (Array.isArray(entry.disabledRoles) && entry.disabledRoles.includes('*')) {
    // "*" means "everyone blocked unless in enabledRoles" — handled above when
    // enabledRoles is set; here it blocks everyone without an allowlist.
    return false;
  }
  if (Array.isArray(entry.disabledRoles) && entry.disabledRoles.some((r) => roles.includes(r))) {
    return false;
  }
  return true;
}

/**
 * Cooldown bucket: `key` = `${guildId}:${commandId}:${userId}`.
 * Mutates `map` when allowed. Returns { allowed, remainingMs }.
 */
function checkCooldown(map, key, cooldownSeconds, now) {
  const seconds = Math.max(0, Number(cooldownSeconds) || 0);
  if (seconds <= 0) return { allowed: true, remainingMs: 0 };
  const nowMs = Number(now) || Date.now();
  const expiresAt = map.get(key) || 0;
  if (expiresAt > nowMs) return { allowed: false, remainingMs: expiresAt - nowMs };
  map.set(key, nowMs + seconds * 1000);
  return { allowed: true, remainingMs: 0 };
}

/** Human-friendly remaining-cooldown text. */
function formatRemaining(ms) {
  const s = Math.max(1, Math.ceil(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h`;
}

/**
 * Sanitize a dashboard alias into a valid slash-command name.
 * Returns null when the alias cannot be a legal slash name or collides
 * with an already-taken name.
 */
function sanitizeAlias(raw, takenNames, currentAliases) {
  if (typeof raw !== 'string') return null;
  const name = raw.trim().toLowerCase().replace(/\s+/g, '_');
  if (!name || name.length > 32) return null;
  if (!DISCORD_NAME_RE.test(name)) return null;
  if (takenNames.has(name) || (currentAliases || []).has(name)) return null;
  return name;
}

/**
 * Build the per-guild registration payload from the command definitions +
 * the guild's merged dashboard config (primary commands + sanitized aliases).
 * Aliases are separate guild-level slash commands that dispatch to the same
 * definition — they only exist where the dashboard configured them.
 *
 * Discord caps guild commands at 100: bases are pushed first (mandatory),
 * then aliases fill the remaining slots in command order, so the bulk
 * set() call never fails and never drops a primary command. Aliases are
 * deduped across commands too — a duplicate name would reject the whole
 * payload server-side.
 */
function buildGuildRegistrationPayload(defs, config) {
  const entries = Array.isArray(config?.commands) ? config.commands : [];
  const entryById = new Map(entries.map((e) => [String(e?.id), e]));
  const taken = new Set(defs.map((d) => d.name));
  const aliasTaken = new Set(); // aliases claimed across ALL commands
  const payloads = [];

  // Bases first — every primary command gets its slot.
  const bases = defs.map((def) => def.registration());
  payloads.push(...bases);

  // Up to 10 sanitized aliases per command, as `<alias>` guild commands
  // reusing the same registration payload but under the alias name.
  for (let i = 0; i < defs.length; i++) {
    const def = defs[i];
    const entry = entryById.get(def.id);
    if (!entry || !Array.isArray(entry.aliases)) continue;
    const used = new Set();
    for (const raw of entry.aliases.slice(0, 10)) {
      if (payloads.length >= 100) return payloads; // guild slot limit reached
      const alias = sanitizeAlias(raw, taken, used);
      if (!alias || aliasTaken.has(alias)) continue;
      used.add(alias);
      aliasTaken.add(alias);
      payloads.push({ ...bases[i], name: alias });
    }
  }
  return payloads;
}

/** Validate a registration payload against Discord's hard limits (for tests). */
function validateRegistrationPayload(payloads) {
  const problems = [];
  if (!Array.isArray(payloads)) return ['payload is not an array'];
  if (payloads.length > 100) problems.push(`payload exceeds 100 commands (${payloads.length})`);
  const seen = new Set();
  for (const p of payloads) {
    const id = `${p?.name}`;
    if (seen.has(id)) problems.push(`duplicate command name: ${id}`);
    seen.add(id);
    if (!p?.name || !DISCORD_NAME_RE.test(p.name)) problems.push(`invalid name: ${p?.name}`);
    if (typeof p?.description !== 'string' || p.description.length < 1 || p.description.length > 100) {
      problems.push(`invalid description length for ${id}`);
    }
    const opts = Array.isArray(p?.options) ? p.options : [];
    if (opts.length > 25) problems.push(`too many options for ${id}`);
    for (const o of opts) {
      if (typeof o?.name !== 'string' || !DISCORD_NAME_RE.test(o.name)) problems.push(`invalid option name in ${id}: ${o?.name}`);
      if (typeof o?.description !== 'string' || o.description.length < 1 || o.description.length > 100) {
        problems.push(`invalid option description in ${id}`);
      }
      const choices = Array.isArray(o?.choices) ? o.choices : [];
      if (choices.length > 25) problems.push(`too many choices for ${id}.${o.name}`);
    }
  }
  return problems;
}

module.exports = {
  resolveCommandEntry,
  checkChannelGate,
  checkRoleGate,
  checkCooldown,
  formatRemaining,
  sanitizeAlias,
  buildGuildRegistrationPayload,
  validateRegistrationPayload,
};
