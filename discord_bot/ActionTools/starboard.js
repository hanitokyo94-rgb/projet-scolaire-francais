// ─────────────────────────────────────────────────────────────────────────────
// Starboard system (bot side) — consumes the exact settings document the
// dashboard "لوحة النجوم" page writes: jsonDocumentRepo namespace
// "starboard_settings" keyed by guildId (shared/config/starboard-defaults.ts).
//
// Flow:
//   messageReactionAdd(⭐)   → count stars → post/edit the star card
//   messageReactionRemove(⭐) → recount → edit or remove the card
//   messageDelete (source)   → remove the card + forget the record
//
// The star card NEVER lives in the source channel — it is posted into the
// configured starboard channel, and the source channel is skipped entirely
// when it IS the starboard channel (no loops).
// ─────────────────────────────────────────────────────────────────────────────

const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');

const SETTINGS_NS = 'starboard_settings'; // shared with the dashboard
const DATA_NS = 'starboard';              // bot runtime data (records index)

const MAX_RECORDS = 300; // prune cap per guild

// ── JS port of shared/config/starboard-defaults.ts (bot is CommonJS) ────────
function defaultSettings() {
  return {
    version: 1,
    enabled: false,
    channels: { starboard: null, logs: null },
    rules: {
      emoji: '⭐',
      threshold: 3,
      selfStar: false,
      botMessages: false,
      nsfw: false,
      removeOnUnstar: true,
      requiredColor: null,
      ignoredChannels: [],
      ignoredRoles: [],
    },
    display: {
      color: '#FACC15',
      colorHigh: '#F97316',
      highThreshold: 10,
      showAuthor: true,
      showChannel: true,
      showTimestamp: true,
      jumpLink: true,
      maxEmbeds: 2,
    },
    rewards: { enabled: false, roleId: null, removeAfterHours: 0 },
  };
}

function mergeSettings(raw) {
  const d = defaultSettings();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw;
  const clampInt = (v, min, max, fb) => {
    const n = Math.floor(Number(v));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb;
  };
  const strArr = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x).slice(0, 50) : []);
  const color = (v, fb) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : fb);
  return {
    version: 1,
    enabled: typeof r.enabled === 'boolean' ? r.enabled : d.enabled,
    channels: {
      starboard: typeof r.channels?.starboard === 'string' ? r.channels.starboard : null,
      logs: typeof r.channels?.logs === 'string' ? r.channels.logs : null,
    },
    rules: {
      emoji: typeof r.rules?.emoji === 'string' && r.rules.emoji.trim() ? r.rules.emoji.trim() : d.rules.emoji,
      threshold: clampInt(r.rules?.threshold, 1, 100, d.rules.threshold),
      selfStar: typeof r.rules?.selfStar === 'boolean' ? r.rules.selfStar : d.rules.selfStar,
      botMessages: typeof r.rules?.botMessages === 'boolean' ? r.rules.botMessages : d.rules.botMessages,
      nsfw: typeof r.rules?.nsfw === 'boolean' ? r.rules.nsfw : d.rules.nsfw,
      removeOnUnstar: typeof r.rules?.removeOnUnstar === 'boolean' ? r.rules.removeOnUnstar : d.rules.removeOnUnstar,
      requiredColor: typeof r.rules?.requiredColor === 'string' ? r.rules.requiredColor : null,
      ignoredChannels: strArr(r.rules?.ignoredChannels),
      ignoredRoles: strArr(r.rules?.ignoredRoles),
    },
    display: {
      color: color(r.display?.color, d.display.color),
      colorHigh: color(r.display?.colorHigh, d.display.colorHigh),
      highThreshold: clampInt(r.display?.highThreshold, 1, 500, d.display.highThreshold),
      showAuthor: typeof r.display?.showAuthor === 'boolean' ? r.display.showAuthor : d.display.showAuthor,
      showChannel: typeof r.display?.showChannel === 'boolean' ? r.display.showChannel : d.display.showChannel,
      showTimestamp: typeof r.display?.showTimestamp === 'boolean' ? r.display.showTimestamp : d.display.showTimestamp,
      jumpLink: typeof r.display?.jumpLink === 'boolean' ? r.display.jumpLink : d.display.jumpLink,
      maxEmbeds: clampInt(r.display?.maxEmbeds, 0, 4, d.display.maxEmbeds),
    },
    rewards: {
      enabled: typeof r.rewards?.enabled === 'boolean' ? r.rewards.enabled : d.rewards.enabled,
      roleId: typeof r.rewards?.roleId === 'string' ? r.rewards.roleId : null,
      removeAfterHours: clampInt(r.rewards?.removeAfterHours, 0, 720, d.rewards.removeAfterHours),
    },
  };
}

// ── Store access (same pattern as suggestions.js) ───────────────────────────
const SETTINGS_TTL = 30_000;
const settingsCache = new Map(); // guildId -> { at, value }

function repos() {
  const { getRepos } = require('../services/db');
  return getRepos();
}

async function loadSettings(guildId) {
  const hit = settingsCache.get(guildId);
  if (hit && Date.now() - hit.at < SETTINGS_TTL) return hit.value;
  try {
    const raw = await repos().jsonDocumentRepo.getOrDefault(SETTINGS_NS, guildId, {});
    const value = mergeSettings(raw);
    settingsCache.set(guildId, { at: Date.now(), value });
    return value;
  } catch (err) {
    console.error('[Starboard] settings load failed:', err.message);
    return null;
  }
}

async function loadData(guildId) {
  const raw = (await repos().jsonDocumentRepo.getOrDefault(DATA_NS, guildId, {})) || {};
  return {
    records: raw.records && typeof raw.records === 'object' ? raw.records : {},
  };
}

function prune(data) {
  const keys = Object.keys(data.records);
  if (keys.length > MAX_RECORDS) {
    const keep = keys
      .sort((a, b) => (data.records[a]?.starredAt || '').localeCompare(data.records[b]?.starredAt || ''))
      .slice(-MAX_RECORDS);
    data.records = Object.fromEntries(keep.map((k) => [k, data.records[k]]));
  }
  return data;
}

const saveData = (guildId, data) =>
  repos().jsonDocumentRepo.save(DATA_NS, guildId, prune(data)).catch((e) =>
    console.error('[Starboard] data save failed:', e.message),
  );

// ── Helpers ──────────────────────────────────────────────────────────────────
function emojiKey(emoji) {
  // Unicode emoji → the character itself; custom emoji → "<:name:id>"
  return typeof emoji === 'string' ? emoji : emoji?.identifier || emoji?.name || '';
}

function matchesStarEmoji(reactionEmoji, configured) {
  const key = emojiKey(reactionEmoji);
  if (!key) return false;
  if (key === configured) return true;
  // Custom emoji: compare id when the config stores <:name:id>
  const id = reactionEmoji?.id;
  if (id && configured.includes(id)) return true;
  // Config may store a bare name for custom emoji
  if (reactionEmoji?.name && configured === `<:${reactionEmoji.name}:${id}>`) return true;
  return false;
}

async function countStars(reaction, settings, userId, adding) {
  // fetch full message with reactions — reaction.message.reactions may be
  // undefined on partial/uncached messages, so guard before .cache access
  const msg = reaction.message;
  const starReaction = msg.reactions?.cache?.find?.(
    (r) => matchesStarEmoji(r.emoji, settings.rules.emoji),
  );
  if (!starReaction) return adding ? 1 : 0;
  try {
    if (starReaction.partial) await starReaction.fetch().catch(() => {});
    const users = await starReaction.users.fetch().catch(() => new Map());
    let ids = [...users.keys()];
    if (!settings.rules.selfStar && msg.author) ids = ids.filter((id) => id !== msg.author.id);
    return ids.length;
  } catch {
    return 0;
  }
}

function buildStarCard(settings, message, starCount) {
  const high = starCount >= settings.display.highThreshold;
  const color = high ? settings.display.colorHigh : settings.display.color;
  const starEmoji = settings.rules.emoji || '⭐';

  const embed = new EmbedBuilder()
    .setColor(color)
    .setDescription(
      `${message.content?.slice(0, 3900) || ''}` +
      (message.attachments?.size && settings.display.maxEmbeds > 0 ? '\n📎 ' + '_مرفقات في الرسالة الأصلية_' : ''),
    )
    .setFooter({ text: `${starEmoji} ${starCount} • ${message.id}` });

  if (settings.display.showAuthor && message.author) {
    embed.setAuthor({
      name: message.author.username || 'مستخدم',
      iconURL: message.author.displayAvatarURL?.() || undefined,
    });
  }
  if (settings.display.showChannel && message.channel) {
    embed.addFields({ name: 'القناة', value: `<#${message.channelId}>`, inline: true });
  }
  if (settings.display.showTimestamp) {
    embed.addFields({
      name: 'التاريخ',
      value: `<t:${Math.floor((message.createdTimestamp || Date.now()) / 1000)}:R>`,
      inline: true,
    });
  }

  // Re-embed up to N image attachments directly on the card
  if (settings.display.maxEmbeds > 0 && message.attachments?.size) {
    const images = [...message.attachments.values()]
      .filter((a) => a.contentType?.startsWith('image/'))
      .slice(0, settings.display.maxEmbeds);
    if (images[0]) embed.setImage(images[0].url);
  }

  const payload = { embeds: [embed] };
  if (settings.display.jumpLink) {
    payload.components = [
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setLabel('الرسالة الأصلية')
          .setStyle(ButtonStyle.Link)
          .setURL(message.url),
      ),
    ];
  }
  return payload;
}

async function logStarEvent(guild, settings, text) {
  if (!settings.channels.logs) return;
  try {
    const ch = guild.channels.cache.get(settings.channels.logs);
    if (ch?.isTextBased()) await ch.send({ content: text.slice(0, 1900) }).catch(() => {});
  } catch { /* cosmetic */ }
}

async function grantReward(guild, settings, authorId) {
  if (!settings.rewards.enabled || !settings.rewards.roleId) return;
  try {
    const member = await guild.members.fetch(authorId).catch(() => null);
    if (!member) return;
    const role = guild.roles.cache.get(settings.rewards.roleId);
    if (!role || !guild.members.me?.permissions.has(PermissionFlagsBits.ManageRoles)) return;
    if (role.position >= (guild.members.me?.roles?.highest?.position || 0)) return;
    if (!member.roles.cache.has(role.id)) {
      await member.roles.add(role, 'Starboard reward').catch(() => {});
    }
  } catch { /* best-effort */ }
}

// ── Core pipeline ────────────────────────────────────────────────────────────
async function processStar(guild, message, starCount, settings) {
  const data = await loadData(guild.id);
  const record = data.records[message.id];

  const boardChannel = settings.channels.starboard
    ? guild.channels?.cache?.get(settings.channels.starboard) ?? null
    : null;
  if (!boardChannel?.isTextBased()) return;

  // Below threshold → maybe remove the card
  if (starCount < settings.rules.threshold) {
    if (record?.cardChannelId && settings.rules.removeOnUnstar) {
      try {
        const card = await boardChannel.messages.fetch(record.cardMessageId).catch(() => null);
        if (card) await card.delete();
      } catch { /* already gone */ }
      delete data.records[message.id];
      await saveData(guild.id, data);
      await logStarEvent(guild, settings, `⭐↩️ أُزيلت رسالة <@${message.author?.id}> من لوحة النجوم (العدد ${starCount}).`);
    }
    return;
  }

  const payload = buildStarCard(settings, message, starCount);

  if (record?.cardMessageId) {
    // Edit the existing card in place
    try {
      const card = await boardChannel.messages.fetch(record.cardMessageId).catch(() => null);
      if (card) {
        await card.edit(payload).catch(() => {});
        record.stars = starCount;
        record.updatedAt = new Date().toISOString();
        data.records[message.id] = record;
        await saveData(guild.id, data);
        return;
      }
      // card gone → fall through and repost
      delete data.records[message.id];
    } catch { /* repost below */ }
  }

  // Post a new card
  try {
    const sent = await boardChannel.send({
      content: `${settings.rules.emoji} **${starCount}** — <#${message.channelId}>`,
      ...payload,
    });
    data.records[message.id] = {
      cardChannelId: boardChannel.id,
      cardMessageId: sent.id,
      channelId: message.channelId,
      authorId: message.author?.id || null,
      stars: starCount,
      starredAt: new Date().toISOString(),
    };
    await saveData(guild.id, data);
    await logStarEvent(guild, settings, `${settings.rules.emoji} رسالة <@${message.author?.id}> وصلت لوحة النجوم بعدد **${starCount}** من <#${message.channelId}>.`);
    await grantReward(guild, settings, message.author?.id);
  } catch (err) {
    console.error('[Starboard] post card failed:', err.message);
  }
}

// ── Gate checks ──────────────────────────────────────────────────────────────
async function shouldTrack(message, settings, guild) {
  if (!settings?.enabled) return false;
  if (!settings.channels.starboard) return false;
  if (message.channelId === settings.channels.starboard) return false; // never track the board itself
  if (settings.rules.ignoredChannels.includes(message.channelId)) return false;
  if (!settings.rules.botMessages && message.author?.bot) return false;
  if (!settings.rules.nsfw && message.channel?.nsfw) return false;
  if (settings.rules.ignoredRoles.length && message.member) {
    if (settings.rules.ignoredRoles.some((r) => message.member.roles.cache.has(r))) return false;
  }
  return true;
}

// ── Public hooks (wired from message.handler.js) ─────────────────────────────
async function handleReactionAdd(reaction, user) {
  try {
    if (reaction.partial) await reaction.fetch().catch(() => {});
    const message = reaction.message;
    const guild = message.guild;
    if (!guild) return;

    const settings = await loadSettings(guild.id);
    if (!settings?.enabled) return;
    if (!matchesStarEmoji(reaction.emoji, settings.rules.emoji)) return;
    if (!(await shouldTrack(message, settings, guild))) return;

    // required color role gate
    if (settings.rules.requiredColor) {
      try {
        const voter = await guild.members.fetch(user.id).catch(() => null);
        if (!voter?.roles.cache.has(settings.rules.requiredColor)) return;
      } catch { return; }
    }

    const starCount = await countStars(reaction, settings, user.id, true);
    await processStar(guild, message, starCount, settings);
  } catch (err) {
    console.error('[Starboard] reactionAdd error:', err.message, '\n', err.stack?.split('\n').slice(1, 5).join('\n'));
  }
}

async function handleReactionRemove(reaction, user) {
  try {
    if (reaction.partial) await reaction.fetch().catch(() => {});
    const message = reaction.message;
    const guild = message.guild;
    if (!guild) return;

    const settings = await loadSettings(guild.id);
    if (!settings?.enabled) return;
    if (!matchesStarEmoji(reaction.emoji, settings.rules.emoji)) return;

    const data = await loadData(guild.id);
    if (!data.records[message.id]) return; // not on the board — skip work

    if (!(await shouldTrack(message, settings, guild))) return;

    const starCount = await countStars(reaction, settings, user.id, false);
    await processStar(guild, message, starCount, settings);
  } catch (err) {
    console.error('[Starboard] reactionRemove error:', err.message);
  }
}

async function handleMessageDelete(message) {
  try {
    if (!message.guild) return;
    const data = await loadData(message.guild.id);
    const record = data.records[message.id];
    if (!record) return;

    const settings = await loadSettings(message.guild.id);
    if (settings?.channels.starboard && record.cardChannelId) {
      try {
        const board = message.guild.channels.cache.get(settings.channels.starboard);
        const card = await board?.messages.fetch(record.cardMessageId).catch(() => null);
        if (card) await card.delete();
      } catch { /* already gone */ }
    }
    delete data.records[message.id];
    await saveData(message.guild.id, data);
  } catch (err) {
    console.error('[Starboard] messageDelete error:', err.message);
  }
}

// Dashboard stats feed (server side reads the same namespace)
async function getStats(guildId) {
  const data = await loadData(guildId);
  const records = Object.entries(data.records).map(([messageId, rec]) => ({
    messageId,
    ...rec,
  }));
  records.sort((a, b) => (b.stars || 0) - (a.stars || 0) || (b.starredAt || '').localeCompare(a.starredAt || ''));
  const totalStars = records.reduce((s, r) => s + (r.stars || 0), 0);
  const authors = new Set(records.map((r) => r.authorId).filter(Boolean));
  return {
    total: records.length,
    totalStars,
    uniqueAuthors: authors.size,
    top: records.slice(0, 10),
  };
}

module.exports = {
  SETTINGS_NS,
  DATA_NS,
  handleReactionAdd,
  handleReactionRemove,
  handleMessageDelete,
  getStats,
};
