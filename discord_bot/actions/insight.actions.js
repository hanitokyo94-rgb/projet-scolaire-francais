'use strict';

/**
 * Insight Actions — وصول الوكيل لمحادثات السيرفر (للأدمن فقط)
 * ─────────────────────────────────────────────────────────────
 * read_channel_history : آخر رسائل روم محددة (مع فلتر اختياري: مستخدم أو كلمة)
 * search_messages      : بحث عن كلمة في روم محددة أو كل رومات النص
 * read_user_messages   : كل رسائل مستخدم معين (في روم أو بكل السيرفر)
 *
 * كل الأدوات مقفلة على أدمن السيرفر — المستخدم العادي يرفض فوراً.
 */

const { PermissionFlagsBits, ChannelType } = require('discord.js');

const MAX_PER_CHANNEL = 100;      // أقصى رسائل تُجلب من كل روم
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;
const MAX_CHANNELS_SCAN = 20;     // أقصى عدد رومات تُفحص في البحث الشامل
const SNIPPET_LEN = 160;

function isDiscordAdmin(msg) {
  return !!msg.member?.permissions?.has(PermissionFlagsBits.Administrator)
    || msg.author.id === msg.guild?.ownerId;
}

function requireAdmin(msg, actionLabel) {
  if (!isDiscordAdmin(msg)) {
    throw new Error('Permission Denied: قراءة محادثات السيرفر متاحة للأدمن فقط (' + actionLabel + ')');
  }
}

function fmtTime(ts) {
  try {
    return `<t:${Math.floor(ts / 1000)}:f>`;
  } catch {
    return new Date(ts).toISOString();
  }
}

function cleanContent(content) {
  return String(content || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, SNIPPET_LEN);
}

function formatLine(m) {
  const stickerPart = m.stickers?.size ? ` [ملصق: ${m.stickers.map(s => s.name).join(', ')}]` : '';
  const attPart = m.attachments?.size ? ` [مرفقات: ${m.attachments.size}]` : '';
  const content = cleanContent(m.content) || stickerPart || attPart || '(بدون نص)';
  return `• ${fmtTime(m.createdTimestamp)} — **${m.author?.tag || '؟'}** (\`${m.author?.id}\`): ${content}${stickerPart}${attPart}`;
}

function matchesFilters(m, { userId, keyword }) {
  if (userId && m.author?.id !== userId) return false;
  if (keyword) {
    const hay = `${m.content}`.toLowerCase();
    if (!hay.includes(String(keyword).toLowerCase())) return false;
  }
  return true;
}

/** يجلب آخر رسائل روم واحد مع فلاتر */
async function collectFromChannel(channel, { userId, keyword }, need) {
  const out = [];
  let before;
  // نجلب حتى 3 صفحات × 100 للبحث الأعمق في الروم النشط
  for (let round = 0; round < 3 && out.length < need; round++) {
    const opts = { limit: MAX_PER_CHANNEL };
    if (before) opts.before = before;
    const fetched = await channel.messages.fetch(opts).catch(() => null);
    if (!fetched || !fetched.size) break;
    before = fetched.last().id;
    for (const m of fetched.values()) {
      if (matchesFilters(m, { userId, keyword })) out.push(m);
      if (out.length >= need) break;
    }
  }
  return out;
}

function resolveUser(msg, key) {
  if (!key) return null;
  const id = String(key).replace(/[<@!>]/g, '').trim();
  const member = msg.guild.members.cache.get(id)
    || msg.guild.members.cache.find(m =>
      m.user.username.toLowerCase() === id.toLowerCase()
      || m.displayName.toLowerCase() === id.toLowerCase()
      || m.user.tag.toLowerCase() === id.toLowerCase());
  return member?.user || null;
}

function textChannels(guild) {
  return guild.channels.cache
    .filter(c => c.type === ChannelType.GuildText || c.type === ChannelType.GuildAnnouncement)
    .sort((a, b) => b.lastMessageId - a.lastMessageId)  // الأنشط أولاً
    .values();
}

module.exports = {
  read_channel_history: async (msg, p) => {
    requireAdmin(msg, 'read_channel_history');

    const { resolveChannel } = require('../utils/helpers');
    const channel = resolveChannel(msg, p.channel || p.channelId);
    const limit = Math.min(Math.max(parseInt(p.limit, 10) || DEFAULT_LIMIT, 1), MAX_LIMIT);

    const user = p.user || p.from ? resolveUser(msg, p.user || p.from) : null;
    if ((p.user || p.from) && !user) throw new Error('المستخدم غير موجود');
    const keyword = p.keyword || p.word || null;

    const messages = await collectFromChannel(channel, { userId: user?.id, keyword }, limit);
    if (!messages.length) {
      return `ما لقيت رسائل مطابقة في **${channel.name}**${keyword ? ` للكلمة "${keyword}"` : ''}${user ? ` للمستخدم ${user.tag}` : ''}`;
    }

    const header = `💬 آخر ${messages.length} رسالة في **#${channel.name}**`
      + (user ? ` — المستخدم **${user.tag}**` : '')
      + (keyword ? ` — كلمة البحث: "${keyword}"` : '');
    return [header, ...messages.reverse().map(formatLine)].join('\n');
  },

  search_messages: async (msg, p) => {
    requireAdmin(msg, 'search_messages');

    const keyword = String(p.keyword || p.word || p.query || '').trim();
    if (!keyword || keyword.length < 2) throw new Error('حدد كلمة بحث keyword=... (حرفين على الأقل)');
    const limit = Math.min(Math.max(parseInt(p.limit, 10) || 15, 1), 30);

    let results = [];
    let scanned = 0;

    if (p.channel || p.channelId) {
      const { resolveChannel } = require('../utils/helpers');
      const channel = resolveChannel(msg, p.channel || p.channelId);
      results = await collectFromChannel(channel, { keyword }, limit);
      scanned = 1;
    } else {
      for (const channel of textChannels(msg.guild)) {
        if (scanned >= MAX_CHANNELS_SCAN || results.length >= limit) break;
        const found = await collectFromChannel(channel, { keyword }, limit - results.length);
        results.push(...found.map(m => ({ m, channelName: channel.name })));
        scanned++;
      }
    }

    if (!results.length) {
      return `🔍 ما لقيت أي رسالة فيها "${keyword}" في ${scanned ? `الروم المحدد` : `${scanned} روم`} المفحوصة`;
    }

    const lines = results.slice(0, limit).map(r => {
      const m = r.channelName ? r.m : r;
      const chan = r.channelName ? ` (#${r.channelName})` : '';
      return `• ${fmtTime(m.createdTimestamp)} — **${m.author?.tag || '؟'}** (\`${m.author?.id}\`)${chan}: ${cleanContent(m.content) || '(بدون نص)'}`;
    });
    return [`🔍 نتائج البحث عن "${keyword}" (${results.length} نتيجة، فحص ${scanned} روم):`, ...lines].join('\n');
  },

  read_user_messages: async (msg, p) => {
    requireAdmin(msg, 'read_user_messages');

    const user = resolveUser(msg, p.user || p.userId || p.member);
    if (!user) throw new Error('المستخدم غير موجود — حدد user=@العضو أو user=آيدي');
    const limit = Math.min(Math.max(parseInt(p.limit, 10) || 20, 1), MAX_LIMIT);

    let results = [];
    let scanned = 0;

    if (p.channel || p.channelId) {
      const { resolveChannel } = require('../utils/helpers');
      const channel = resolveChannel(msg, p.channel || p.channelId);
      results = await collectFromChannel(channel, { userId: user.id }, limit);
      scanned = 1;
    } else {
      for (const channel of textChannels(msg.guild)) {
        if (scanned >= MAX_CHANNELS_SCAN || results.length >= limit) break;
        const found = await collectFromChannel(channel, { userId: user.id }, limit - results.length);
        results.push(...found.map(m => ({ m, channelName: channel.name })));
        scanned++;
      }
    }

    if (!results.length) {
      return `ما لقيت رسائل من **${user.tag}** في آخر ${scanned} روم مفحوصة`;
    }

    results.sort((a, b) => (b.m.createdTimestamp) - (a.m.createdTimestamp));
    const lines = results.slice(0, limit).map(r =>
      `• ${fmtTime(r.m.createdTimestamp)}${r.channelName ? ` (#${r.channelName})` : ''}: ${cleanContent(r.m.content) || '(بدون نص)'}`
    );
    return [`💬 رسائل **${user.tag}** (\`${user.id}\`) — ${results.length} رسالة من آخر ${scanned} روم:`, ...lines].join('\n');
  },
};
