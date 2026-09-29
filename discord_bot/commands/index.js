'use strict';
// ─── Commands · index.js — the slash-command engine ─────────────────────────
// Wires the dashboard's Commands page to real Discord slash commands:
//
//   • REGISTRATION   — global commands on ready (all guilds) + per-guild
//                      commands wherever the dashboard configured aliases.
//   • DISPATCH       — reads the same merged commands_settings the dashboard
//                      edits (shared cloud_json_documents) and enforces every
//                      gate: enabled / channels / roles / permission / cooldown.
//   • LIVE UPDATES   — the server sends COMMANDS_UPDATE over IPC right after a
//                      dashboard save; config cache is dropped and the guild's
//                      commands are re-registered instantly.
//   • USAGE COUNTERS — usage7d / usage30d shown in the dashboard are real:
//                      incremented here, flushed to the DB every minute.
//
// Nothing here is a stub: every gate value comes from the dashboard's DB.

const { Message, MessageFlags, PermissionFlagsBits } = require('discord.js');
const gates = require('./gates');
const bridge = require('./message-bridge');
const { getGuildLang } = require('./i18n');
const { getRepos } = require('../services/db');

const moderation = require('./definitions/moderation');
const utility = require('./definitions/utility');
const leveling = require('./definitions/leveling');
const music = require('./definitions/music');
const islamic = require('./definitions/islamic');

const DEFINITIONS = [
  ...moderation, ...utility, ...leveling, ...music, ...islamic,
];
const DEF_BY_ID = new Map(DEFINITIONS.map((d) => [d.id, d]));

// ─── Shared catalog (defaults + merge) ───────────────────────────────────────
// The shared module is ESM compiled JS — imported dynamically like the rest
// of the bot's shared usage. A minimal embedded fallback keeps the system
// alive even if that import ever fails.
let sharedDefaults = null;
import('../../shared/config/commands-defaults.js')
  .then((m) => { sharedDefaults = m; })
  .catch((e) => console.error('[Commands] shared catalog import failed (using fallback):', e.message));

function fallbackSettings() {
  return {
    updatedAt: null,
    commands: DEFINITIONS.map((d) => ({
      id: d.id, name: d.name, description: '', descriptionAr: '',
      category: d.category, enabled: true, aliases: [],
      disabledRoles: [], enabledRoles: [], disabledChannels: [], enabledChannels: [],
      autoDelete: { deleteInvoker: false, deleteOriginal: false, deleteReply: false, deleteReplyAfterSeconds: 10 },
      cooldownSeconds: 3, requiredPermission: '', replyToInvocation: true, usage7d: 0, usage30d: 0,
    })),
  };
}

function mergeStored(stored) {
  try {
    if (sharedDefaults?.mergeCommandsSettings) return sharedDefaults.mergeCommandsSettings(stored);
  } catch (e) {
    console.error('[Commands] merge failed, using stored as-is:', e.message);
  }
  return stored && Array.isArray(stored.commands) ? stored : fallbackSettings();
}

// ─── Config cache ────────────────────────────────────────────────────────────
const CONFIG_TTL_MS = 10_000;
const configCache = new Map(); // guildId → { config, expiresAt }

async function loadCommandConfig(guildId, { force = false } = {}) {
  const cached = configCache.get(guildId);
  if (!force && cached && cached.expiresAt > Date.now()) return cached.config;

  let config = fallbackSettings();
  try {
    const repos = getRepos();
    const stored = await repos.jsonDocumentRepo.getOrDefault('commands_settings', guildId, {});
    config = mergeStored(stored);
  } catch (e) {
    console.error(`[Commands] config load failed for ${guildId} (defaults in use):`, e.message);
  }
  configCache.set(guildId, { config, expiresAt: Date.now() + CONFIG_TTL_MS });
  return config;
}

function invalidateCommandConfig(guildId) {
  if (guildId) configCache.delete(guildId);
  else configCache.clear();
}

// ─── Registration ────────────────────────────────────────────────────────────
async function registerGlobalCommands(client) {
  // Dedupe by name as a hard guarantee: Discord rejects the WHOLE payload if
  // two commands share a name, and the picker shows every command once —
  // duplicated names would mean zero commands or double entries, never either.
  const seen = new Set();
  const payload = [];
  for (const def of DEFINITIONS) {
    const p = def.registration();
    if (seen.has(p.name)) {
      console.error(`[Commands] duplicate definition name skipped: ${p.name}`);
      continue;
    }
    seen.add(p.name);
    payload.push(p);
  }
  const problems = gates.validateRegistrationPayload(payload);
  if (problems.length) {
    console.error('[Commands] registration payload problems:', problems.join('; '));
    return false;
  }
  await client.application.commands.set(payload);
  return true;
}

/** Per-guild pass: aliases are chat-text shortcuts ONLY — they are never
 *  registered as slash commands. This pass now just CLEANS UP guild-level
 *  slash commands left behind by older versions (global bases cover all
 *  guilds), so saved aliases stop appearing in the slash picker. */
async function syncGuildCommands(client, guildId) {
  const guild = client.guilds.cache.get(guildId);
  if (!guild) return;
  try {
    await guild.commands.set([]);
  } catch (e) {
    // Guilds invited without `applications.commands` have no guild-level
    // commands to clean — safe to ignore.
    console.error(`[Commands] guild sync failed for ${guildId}:`, e.message);
  }
}

async function registerAll(client) {
  if (!client.application) {
    await new Promise((resolve) => client.once('ready', resolve));
  }
  try {
    const ok = await registerGlobalCommands(client);
    if (ok) console.log(`[Commands] ✅ ${DEFINITIONS.length} slash commands registered globally`);
  } catch (e) {
    console.error('[Commands] global registration failed:', e.message);
  }
  // Alias sync for guilds the dashboard has configured.
  for (const guild of client.guilds.cache.values()) {
    await syncGuildCommands(client, guild.id).catch(() => {});
  }
}

// ─── Usage counters (real dashboard statistics) ──────────────────────────────
const dirtyUsage = new Map(); // guildId → Map(cmdId → { u7, u30 })

function recordUsage(guildId, commandId) {
  if (!dirtyUsage.has(guildId)) dirtyUsage.set(guildId, new Map());
  const perCommand = dirtyUsage.get(guildId);
  const cur = perCommand.get(commandId) || { u7: 0, u30: 0 };
  cur.u7 += 1; cur.u30 += 1;
  perCommand.set(commandId, cur);
}

let flushingUsage = false;
async function flushUsage() {
  if (flushingUsage || !dirtyUsage.size) return;
  flushingUsage = true;
  try {
    const repos = getRepos();
    const now = Date.now();
    for (const [guildId, perCommand] of dirtyUsage) {
      try {
        const stored = await repos.jsonDocumentRepo.getOrDefault('commands_settings', guildId, {});
        const merged = mergeStored(stored);
        // Rolling 7d/30d windows. A missing window marker starts the window
        // now (deltas are ADDED to the stored counters, never dropped).
        const nowMs = new Date(now).getTime();
        const since7 = stored.usageSince7 ? new Date(stored.usageSince7).getTime() : nowMs;
        const since30 = stored.usageSince30 ? new Date(stored.usageSince30).getTime() : nowMs;
        const weekOld = nowMs - since7 > 7 * 86400_000;
        const monthOld = nowMs - since30 > 30 * 86400_000;
        for (const entry of merged.commands) {
          const d = perCommand.get(entry.id);
          if (!d) continue;
          entry.usage7d = weekOld ? d.u7 : (entry.usage7d || 0) + d.u7;
          entry.usage30d = monthOld ? d.u30 : (entry.usage30d || 0) + d.u30;
        }
        if (weekOld || !stored.usageSince7) merged.usageSince7 = new Date(now).toISOString();
        if (monthOld || !stored.usageSince30) merged.usageSince30 = new Date(now).toISOString();
        await repos.jsonDocumentRepo.save('commands_settings', guildId, merged);
      } catch {
        // DB hiccup — keep deltas for the next flush.
        continue;
      }
      dirtyUsage.delete(guildId);
    }
  } finally {
    flushingUsage = false;
  }
}
setInterval(() => { flushUsage().catch(() => {}); }, 60_000).unref();

// ─── Cooldowns ───────────────────────────────────────────────────────────────
const cooldowns = new Map();
setInterval(() => {
  const now = Date.now();
  for (const [k, expiresAt] of cooldowns) if (expiresAt <= now) cooldowns.delete(k);
}, 300_000).unref();

// ─── IPC entry (server → bot after every dashboard save) ─────────────────────
async function handleCommandsUpdate(client, guildId) {
  invalidateCommandConfig(guildId);
  const { invalidateGuildLang } = require('./i18n');
  invalidateGuildLang(guildId);
  if (client && guildId) await syncGuildCommands(client, guildId);
}

// ─── Dispatcher ──────────────────────────────────────────────────────────────
function permissionCheck(member, permissionName) {
  if (!permissionName) return true;
  const flag = PermissionFlagsBits[permissionName];
  if (!flag) return true; // unknown name from config → don't brick the command
  return member.permissions?.has(flag) || false;
}

async function handleAutocompleteInteraction(interaction) {
  if (!interaction.isAutocomplete()) return;
  const def = DEF_BY_ID.get(interaction.commandName);
  if (def && typeof def.autocomplete === 'function') {
    try {
      await def.autocomplete(interaction);
    } catch (e) {
      console.error(`[Commands] autocomplete failed for ${interaction.commandName}:`, e.message);
    }
  }
}

async function handleCommandInteraction(interaction) {
  if (!interaction.inGuild() || !interaction.guild) return;

  const client = interaction.client;
  const lang = await getGuildLang(getReposSafe(), interaction.guild.id);
  const bi = (pair) => (Array.isArray(pair) ? (lang === 'ar' ? pair[1] : pair[0]) : pair);
  const ctx = {
    client,
    lang,
    bi,
    repos: getReposSafe,
    loadConfig: () => loadCommandConfig(interaction.guild.id),
  };

  const config = await loadCommandConfig(interaction.guild.id);
  const entry = gates.resolveCommandEntry(config, interaction.commandName);
  const ephemeralFail = (content) => interaction.reply({ content, flags: MessageFlags.Ephemeral }).catch(() => {});

  if (!entry || !DEF_BY_ID.has(entry.id)) {
    return ephemeralFail(bi(['This command is not available.', 'هذا الأمر غير متاح.']));
  }
  if (entry.enabled === false) {
    return ephemeralFail(bi(['This command is disabled by the server admins.', 'الأمر ده معطّل من إدارة السيرفر.']));
  }
  if (!gates.checkChannelGate(entry, interaction.channelId)) {
    return ephemeralFail(bi(['You can\'t use this command in this channel.', 'مينفعش تستخدم الأمر ده في القناة دي.']));
  }
  if (!gates.checkRoleGate(entry, interaction.member?.roles?.cache ? [...interaction.member.roles.cache.keys()] : [])) {
    return ephemeralFail(bi(['You don\'t have the required role for this command.', 'معندوش الرتبة المطلوبة لاستخدام الأمر ده.']));
  }
  const permissionName = entry.requiredPermission || DEF_BY_ID.get(entry.id).defaultPermission;
  if (!permissionCheck(interaction.member, permissionName)) {
    return ephemeralFail(bi([`You need the **${permissionName}** permission to use this.`, `تحتاج صلاحية **${permissionName}** لاستخدام الأمر ده.`]));
  }
  const cd = gates.checkCooldown(cooldowns, `${interaction.guild.id}:${entry.id}:${interaction.user.id}`, entry.cooldownSeconds);
  if (!cd.allowed) {
    return ephemeralFail(bi([`Slow down — try again in **${gates.formatRemaining(cd.remainingMs)}**.`, `استنى شوية — جرب تاني بعد **${gates.formatRemaining(cd.remainingMs)}**.`]));
  }

  const def = DEF_BY_ID.get(entry.id);
  try {
    const result = await def.execute(interaction, ctx);
    if (!result) return;

    const { react, ephemeral, ...payload } = result;
    const isV2 = typeof payload.flags === 'number' && (payload.flags & MessageFlags.IsComponentsV2);
    let sent;
    if (interaction.deferred || interaction.replied) {
      if (isV2) {
        // A deferred "thinking…" placeholder was created without the V2 flag
        // and flags can't be added by editing — drop it and send the V2
        // message fresh instead.
        await interaction.deleteReply().catch(() => {});
        sent = await interaction.followUp({ ...payload }).catch(() => null);
      } else {
        sent = await interaction.editReply(payload).catch(() => null);
      }
      if (ephemeral && typeof payload.content === 'string') {
        // Public defer can't turn ephemeral — follow up privately as well.
        await interaction.followUp({ content: payload.content, flags: MessageFlags.Ephemeral }).catch(() => {});
      }
    } else {
      sent = await interaction.reply({ ...payload, flags: ephemeral ? MessageFlags.Ephemeral : payload.flags }).catch(() => null);
    }

    if (sent && Array.isArray(react) && sent.react) {
      for (const emoji of react) await sent.react(emoji).catch(() => {});
    }

    // afterSend hook — lets definitions grab the sent message (e.g. /play
    // marks the canvas panel so it auto-updates when the track changes).
    if (sent && typeof result.afterSend === 'function') {
      try { await result.afterSend(sent); } catch (e) { console.warn('[Commands] afterSend:', e.message); }
    }

    if (entry.autoDelete?.deleteOriginal && !ephemeral && sent) {
      const seconds = Math.max(1, Math.min(3600, Number(entry.autoDelete.deleteReplyAfterSeconds) || 10));
      setTimeout(() => interaction.deleteReply().catch(() => {}), seconds * 1000);
    }

    recordUsage(interaction.guild.id, entry.id);
  } catch (e) {
    console.error(`[Commands] /${entry.name} failed:`, e.message);
    const content = /credit|insufficient|رصيد/i.test(e.message)
      ? bi(['AI balance is exhausted — recharge from the dashboard.', 'رصيد الذكاء الاصطناعي خلص — اشحن من لوحة التحكم.'])
      : bi(['Something went wrong while running that command.', 'حصلت مشكلة أثناء تنفيذ الأمر.']);
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply({ content }).catch(() => {});
    } else {
      await ephemeralFail(content);
    }
  }
}

// ─── Guild prefix (Server Setup) ──────────────────────────────────────────
// The dashboard's Server Setup page stores a per-guild `prefix` in
// guildSettingsRepo. When set, "<prefix><cmd> args" (with or without a space
// after the prefix) runs the command through the same gates as slash — on top
// of the slash + shortcut (alias) paths. Empty = prefix commands off.
const PREFIX_TTL_MS = 30_000;
const prefixCache = new Map(); // guildId → { value, expiresAt }

async function getGuildPrefix(guildId) {
  const cached = prefixCache.get(guildId);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  let value = '';
  try {
    const settings = await getRepos().guildSettingsRepo.getByGuildId(guildId);
    value = typeof settings?.prefix === 'string' ? settings.prefix.trim() : '';
  } catch { /* storage hiccup → behave as no prefix */ }
  prefixCache.set(guildId, { value, expiresAt: Date.now() + PREFIX_TTL_MS });
  return value;
}

function invalidateGuildPrefix(guildId) {
  if (guildId) prefixCache.delete(guildId);
  else prefixCache.clear();
}

// ─── Message bridge dispatcher ───────────────────────────────────────────────
// Plain chat messages trigger commands by alias (or base name) — no slash and
// no prefix needed: "مصحف", "!مصحف" and "@Bot مصحف" all run `quran`.
// Aliases are plain-text shortcuts ONLY — typing "<alias> args" in a text
// channel runs the command exactly like a prefixed command would (same
// gates), without creating any slash command. Works for ANY language/symbol
// because matching is plain text.
async function handleMessageCommand(message) {
  try {
    if (!message?.guild || message.author?.bot) return false;

    // Configured prefix (Server Setup) takes priority: "<prefix>cmd args".
    const prefix = await getGuildPrefix(message.guild.id);
    let trigger = null;
    if (prefix) {
      const content = (message.content || '').trim();
      if (content.startsWith(prefix) && content.length > prefix.length) {
        const rest = content.slice(prefix.length).replace(/^\s+/, '');
        const m = rest.match(/^(\S+)(?:\s+([\s\S]*))?$/);
        if (m) trigger = { token: m[1], argsStr: (m[2] || '').trim() };
      }
    }
    if (!trigger) trigger = bridge.extractTrigger(message);
    if (!trigger) return false;

    const config = await loadCommandConfig(message.guild.id);
    const entry = gates.resolveCommandEntry(config, trigger.token);
    if (!entry || !DEF_BY_ID.has(entry.id)) return false;
    const def = DEF_BY_ID.get(entry.id);

    const lang = await getGuildLang(getReposSafe(), message.guild.id);
    const bi = (pair) => (Array.isArray(pair) ? (lang === 'ar' ? pair[1] : pair[0]) : pair);
    // Dashboard toggle: response replies to the invoking message (default) or
    // is sent standalone. Applies to notices and the command response alike.
    const replyToInvocation = entry.replyToInvocation !== false;
    const respond = (payload) =>
      replyToInvocation
        ? message.reply(bridge.normalizePayload(payload)).catch(() => {})
        : message.channel.send(bridge.normalizePayload(payload)).catch(() => {});

    // Same gates as the slash dispatcher.
    if (entry.enabled === false) {
      await respond(bi(['This command is disabled by the server admins.', 'الأمر ده معطّل من إدارة السيرفر.']));
      return true;
    }
    if (!gates.checkChannelGate(entry, message.channel.id)) {
      await respond(bi(["You can't use this command in this channel.", 'مينفعش تستخدم الأمر ده في القناة دي.']));
      return true;
    }
    if (!gates.checkRoleGate(entry, message.member?.roles?.cache ? [...message.member.roles.cache.keys()] : [])) {
      await respond(bi(["You don't have the required role for this command.", 'معندوش الرتبة المطلوبة لاستخدام الأمر ده.']));
      return true;
    }
    const permissionName = entry.requiredPermission || def.defaultPermission;
    if (!permissionCheck(message.member, permissionName)) {
      await respond(bi([`You need the **${permissionName}** permission to use this.`, `تحتاج صلاحية **${permissionName}** لاستخدام الأمر ده.`]));
      return true;
    }
    const cd = gates.checkCooldown(cooldowns, `${message.guild.id}:${entry.id}:${message.author.id}`, entry.cooldownSeconds);
    if (!cd.allowed) {
      await respond(bi([`Slow down — try again in **${gates.formatRemaining(cd.remainingMs)}**.`, `استنى شوية — جرب تاني بعد **${gates.formatRemaining(cd.remainingMs)}**.`]));
      return true;
    }

    const interaction = bridge.createMessageInteraction(message, def, trigger.argsStr, { replyToInvocation });
    try {
      const result = await def.execute(interaction, {
        client: message.client,
        lang,
        bi,
        repos: getReposSafe,
        loadConfig: () => loadCommandConfig(message.guild.id),
      });

      let sent = null;
      if (result) {
        if (result instanceof Message) {
          // Definitions that self-send (defer → editReply) return the sent
          // Message — already delivered, nothing more to send.
          sent = result;
        } else {
          const { react, ephemeral, ...payload } = result;
          sent = interaction.deferred || interaction.replied
            ? await interaction.editReply(payload).catch(() => null)
            : await respond(payload).then((m) => m || null);

          if (sent && Array.isArray(react) && sent.react) {
            for (const emoji of react) await sent.react(emoji).catch(() => {});
          }
        }
      }

      // Mirror the dashboard's auto-delete gates.
      if (entry.autoDelete?.deleteInvoker) await message.delete().catch(() => {});
      if (entry.autoDelete?.deleteOriginal && sent) {
        const seconds = Math.max(1, Math.min(3600, Number(entry.autoDelete.deleteReplyAfterSeconds) || 10));
        setTimeout(() => sent.delete().catch(() => {}), seconds * 1000);
      }

      recordUsage(message.guild.id, entry.id);
    } catch (e) {
      console.error(`[Commands] alias "${trigger.token}" → /${entry.name} failed:`, e.message);
      const content = /credit|insufficient|رصيد/i.test(e.message)
        ? bi(['AI balance is exhausted — recharge from the dashboard.', 'رصيد الذكاء الاصطناعي خلص — اشحن من لوحة التحكم.'])
        : bi(['Something went wrong while running that command.', 'حصلت مشكلة أثناء تنفيذ الأمر.']);
      await respond(content);
    }
    return true;
  } catch (e) {
    console.error('[Commands] message bridge error:', e.message);
    return false; // never break the main message flow
  }
}

function getReposSafe() {
  try {
    return getRepos();
  } catch {
    return null;
  }
}

module.exports = {
  DEFINITIONS,
  registerAll,
  handleCommandInteraction,
  handleAutocompleteInteraction,
  handleMessageCommand,
  handleCommandsUpdate,
  loadCommandConfig,
  invalidateCommandConfig,
  invalidateGuildPrefix,
  getGuildPrefix,
  syncGuildCommands,
  flushUsage,
};
