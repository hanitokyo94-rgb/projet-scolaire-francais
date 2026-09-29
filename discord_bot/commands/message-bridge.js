'use strict';
// ─── Commands · message-bridge.js ────────────────────────────────────────────
// Lets dashboard-configured command aliases (and base names) trigger commands
// from plain chat messages — NO slash, NO prefix required:
//
//     "مصحف"          → runs the `quran` command (alias, no prefix)
//     "!مصحف"          → same (optional classic prefix)
//     "@Bot مصحف"      → same (mention counts as the prefix)
//
// The bridge wraps the raw message in a minimal interaction-like shim so the
// existing command definitions (which expect interaction.reply/deferReply/
// options.getString/...) run unchanged, then dispatches through the exact
// same gates the slash dispatcher uses (enabled / channels / roles /
// permission / cooldown). Works for any language — Arabic, symbols, emoji —
// because matching is plain text, not Discord's slash-name rules.

const MessageFlags = require('discord.js').MessageFlags;

/* ── Quote-aware tokenizer: `"two words"` counts as one argument ────────── */
function tokenize(argsStr) {
  const out = [];
  const rx = /"([^"]*)"|(\S+)/g;
  let m;
  while ((m = rx.exec(argsStr || '')) !== null) out.push(m[1] !== undefined ? m[1] : m[2]);
  return out;
}

const SNOWFLAKE_RX = /^\d{15,21}$/;
const USER_MENTION_RX = /^<@!?(\d{15,21})>$/;
const CHANNEL_MENTION_RX = /^<#(\d{15,21})>$/;
const ROLE_MENTION_RX = /^<@&(\d{15,21})>$/;

/* ── Options shim — maps positional message args onto the command's
       registered option definitions, by name, with type-aware resolution ── */
function buildOptionsShim(def, argsStr, message) {
  let defs = [];
  try {
    defs = Array.isArray(def.registration().options) ? def.registration().options : [];
  } catch { /* definitions without options */ }

  const tokens = tokenize(argsStr);

  // Type-plausibility: does this token LOOK like it belongs to this option
  // type? Used to decide whether trailing tokens belong to trailing
  // non-STRING options or are just the tail of a multi-word STRING.
  const plausible = (optDef, token) => {
    if (!optDef || token === undefined || token === null) return false;
    if (optDef.type === 4 || optDef.type === 5) return /^-?\d+/.test(String(token));
    if (optDef.type === 6) return USER_MENTION_RX.test(token) || SNOWFLAKE_RX.test(token);
    if (optDef.type === 7) return CHANNEL_MENTION_RX.test(token) || SNOWFLAKE_RX.test(token);
    if (optDef.type === 8) return ROLE_MENTION_RX.test(token) || SNOWFLAKE_RX.test(token);
    return true;
  };

  // Positional assignment. STRING options greedily take the rest of the
  // message, reserving trailing tokens for later non-STRING options ONLY
  // when those tokens actually look like their type (so
  // `ban @user "spam the chat"` keeps the whole quoted reason intact,
  // while `ban @user spam the chat 2` still feeds delete_days=2).
  const assigned = new Map(); // option name → { def, value }
  {
    let cursor = 0;
    for (let i = 0; i < defs.length; i++) {
      const o = defs[i];
      if (!o?.name) continue;
      if (o.type === 3) { // STRING
        let reserved = 0;
        for (let j = defs.length - 1; j > i; j--) {
          const d = defs[j];
          if (!d || d.type === 3) continue; // later STRINGs handled positionally
          const cand = tokens[tokens.length - 1 - reserved];
          if (cand !== undefined && plausible(d, cand)) reserved += 1;
        }
        const end = Math.max(cursor, tokens.length - reserved);
        assigned.set(o.name, { def: o, value: cursor < end ? tokens.slice(cursor, end).join(' ') : null });
        cursor = end;
      } else {
        assigned.set(o.name, { def: o, value: cursor < tokens.length ? tokens[cursor] : null });
        cursor += 1;
      }
    }
  }

  const get = (name) => assigned.get(name) || null;
  const rawId = (token, rx) => {
    if (!token) return null;
    const m = token.match(rx);
    return m ? m[1] : (SNOWFLAKE_RX.test(token) ? token : null);
  };

  return {
    // STRING
    getString: (name) => get(name)?.value ?? null,
    // INTEGER
    getInteger: (name) => {
      const v = get(name)?.value;
      if (v === null || v === undefined) return null;
      const n = parseInt(String(v).replace(/[^\d-]/g, ''), 10);
      return Number.isFinite(n) ? n : null;
    },
    getBoolean: (name) => {
      const v = String(get(name)?.value || '').toLowerCase();
      if (!v) return null;
      if (['1', 'true', 'yes', 'نعم', 'اي', 'إي'].includes(v)) return true;
      if (['0', 'false', 'no', 'لا'].includes(v)) return false;
      return null;
    },
    // USER (sync best-effort via mention cache)
    getUser: (name) => {
      const id = rawId(get(name)?.value, USER_MENTION_RX);
      if (!id) return null;
      return message.mentions?.users?.get(id) || message.client.users.cache.get(id) || null;
    },
    // MEMBER (async — fetches when not cached)
    getMember: async (name) => {
      const id = rawId(get(name)?.value, USER_MENTION_RX);
      if (!id) return null;
      const guild = message.guild;
      if (!guild) return null;
      return (
        message.mentions?.members?.get(id) ||
        guild.members.cache.get(id) ||
        await guild.members.fetch(id).catch(() => null)
      );
    },
    // CHANNEL
    getChannel: (name) => {
      const guild = message.guild;
      if (!guild) return null;
      const token = get(name)?.value;
      const id = rawId(token, CHANNEL_MENTION_RX);
      if (id) return guild.channels.cache.get(id) || null;
      if (token) return guild.channels.cache.find((c) => c.name === token) || null;
      return null;
    },
    // ROLE
    getRole: (name) => {
      const guild = message.guild;
      if (!guild) return null;
      const token = get(name)?.value;
      const id = rawId(token, ROLE_MENTION_RX);
      if (id) return guild.roles.cache.get(id) || null;
      if (token) return guild.roles.cache.find((r) => r.name === token) || null;
      return null;
    },
  };
}

/* ── Payload normalization: string payloads + strip chat-invalid flags ────── */
function normalizePayload(payload) {
  if (typeof payload === 'string') return { content: payload };
  if (!payload || typeof payload !== 'object') return { content: String(payload ?? '') };
  const { flags, ...rest } = payload;
  // Components V2 MUST keep its flag or Discord rejects the components —
  // plain messages can carry it (channel.send/reply both accept it).
  // Everything else (ephemeral etc.) doesn't apply to plain messages.
  if (typeof flags === 'number' && flags & MessageFlags.IsComponentsV2) {
    delete rest.content;
    delete rest.embeds;
    return { ...rest, flags };
  }
  return rest;
}

/* ── Interaction shim — the subset of discord.js Interaction that the
       command definitions actually touch ─────────────────────────────────── */
function createMessageInteraction(message, def, argsStr, opts = {}) {
  const state = { deferred: false, sent: null };

  // Dashboard toggle (Commands page → "Reply to the original user message"):
  // when ON (default) every response — direct or deferred — is a Discord reply
  // referencing the invoking message; when OFF responses are standalone
  // messages in the same channel.
  const replyToInvocation = opts.replyToInvocation !== false;

  const sendStandalone = async (payload) => {
    const p = normalizePayload(payload);
    return message.channel.send(p);
  };

  const sendReply = async (payload) => {
    const p = normalizePayload(payload);
    try { return await message.reply(p); } catch { return message.channel.send(p); }
  };

  const send = async (payload) =>
    replyToInvocation ? sendReply(payload) : sendStandalone(payload);

  return {
    id: `msgbridge_${Date.now()}_${Math.floor(Math.random() * 1e6)}`,
    guildId: message.guildId,
    guild: message.guild,
    channel: message.channel,
    user: message.author,
    member: message.member,
    client: message.client,
    inGuild: () => Boolean(message.guild),
    // Mirror Interaction#appPermissions so definitions that check the bot's
    // LIVE channel permissions (e.g. /clear, /open) behave identically when
    // invoked via prefix/alias. Best-effort computed snapshot from cache.
    get appPermissions() {
      try {
        return message.guild?.members?.me?.permissionsIn(message.channel) || null;
      } catch {
        return null;
      }
    },
    get deferred() { return state.deferred; },
    get replied() { return Boolean(state.sent); },
    options: buildOptionsShim(def, argsStr, message),

    async deferReply() {
      state.deferred = true;
      try { await message.channel.sendTyping(); } catch { /* missing perms */ }
      return null;
    },
    async editReply(payload) {
      state.sent = await send(payload);
      return state.sent;
    },
    async reply(payload) {
      state.sent = await send(payload);
      return state.sent;
    },
    async followUp(payload) { return sendStandalone(payload); },
    async deleteReply() {
      try { await state.sent?.delete(); } catch { /* already gone */ }
      state.sent = null;
    },
  };
}

/** Extract the trigger token + args from a raw message (or null).
 *  Strips a leading bot mention and optional `/` or `!` prefixes. */
function extractTrigger(message) {
  let content = (message.content || '').trim();
  if (!content) return null;
  const me = message.client?.user;
  if (me?.id) content = content.replace(new RegExp(`^<@!?${me.id}>\\s*`, 'i'), '').trim();
  content = content.replace(/^[\/!]\s*/, '').trim();
  if (!content) return null;
  const m = content.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  if (!m) return null;
  return { token: m[1], argsStr: (m[2] || '').trim() };
}

module.exports = {
  tokenize,
  buildOptionsShim,
  normalizePayload,
  createMessageInteraction,
  extractTrigger,
  MessageFlags,
};
