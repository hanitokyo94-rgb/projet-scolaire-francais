const { resolveChannel } = require('../utils/helpers');
const managers = require('../managers');
const { MessageFlags } = require('discord.js');

module.exports = {
  start_giveaway: async (msg, p) => {
    const prize = p.prize || p.name || 'جائزة';
    const duration = parseInt(p.duration || p.minutes || p.time) || 60;
    const winners = parseInt(p.winners || p.count) || 1;
    const channelId = p.channelId || msg.channelId;
    const c = resolveChannel(msg, channelId) || msg.channel;
    if (!c) throw new Error('لم يتم العثور على القناة');

    const minInvites = parseInt(p.minInvites || p.invites || '0') || 0;
    const minAccountAgeDays = parseInt(p.minAccountAgeDays || p.minAge || '0') || 0;
    const minServerDays = parseInt(p.minServerDays || p.serverDays || '0') || 0;
    const requiredRoleId = p.roleId || p.requiredRole || null;

    const autoRerollIneligible = p.autoReroll !== undefined
      ? (p.autoReroll === true || p.autoReroll === 'true')
      : true;

    const requirements = {};
    if (minInvites > 0) requirements.minInvites = minInvites;
    if (minAccountAgeDays > 0) requirements.minAccountAgeDays = minAccountAgeDays;
    if (minServerDays > 0) requirements.minServerDays = minServerDays;
    if (requiredRoleId) requirements.requiredRoleId = requiredRoleId;

    // Entry mode: agent param wins, otherwise honor the guild's dashboard
    // SetupTab default (previously hardcoded to 'reaction' — the page's
    // "Button only" choice was silently ignored for agent-created giveaways).
    const { normalizeEntryMode, mergeGiveawaySettings, resolveEffectiveRequirements } = require('../../shared/config/giveaways-defaults');
    let settings = null;
    try {
      settings = mergeGiveawaySettings(
        await managers.giveaway.getMergedGiveawaySettings ? await managers.giveaway.getMergedGiveawaySettings(msg.guild.id) : null
      );
    } catch { settings = null; }
    settings = settings || mergeGiveawaySettings(null);
    const entryMode = normalizeEntryMode(
      p.entryMode || p.mode,
      normalizeEntryMode(settings.defaults.entryMode, 'reaction')
    );
    const endsAt = new Date(Date.now() + duration * 60 * 1000);

    const g = {
      guildId: msg.guild.id,
      channelId: c.id,
      messageId: null,
      prize,
      winnersCount: winners,
      winners,
      participants: [],
      hostedBy: msg.author.id,
      hostId: msg.author.id,
      hostTag: msg.author.tag || msg.author.username,
      endsAt: endsAt.toISOString(),
      endTime: endsAt.getTime(),
      createdAt: new Date().toISOString(),
      ended: false,
      status: 'active',
      entryMode,
      requirements: resolveEffectiveRequirements({ requirements, requiredRoleId }, settings),
      requiredRoleId: requiredRoleId || null,
      autoRerollIneligible,
    };

    const iconUrl = msg.guild.iconURL?.({ dynamic: true, size: 128 }) || undefined;
    const payload = await managers.giveaway.buildActiveGiveawayPayload(g, iconUrl);

    let gMsg;
    if (payload.isComponentsV2 === false) {
      gMsg = await c.send({ embeds: [payload.embed], content: payload.content, components: payload.components });
    } else {
      gMsg = await c.send({ components: [payload.container, ...payload.components], flags: MessageFlags.IsComponentsV2 });
    }
    g.messageId = gMsg.id;

    // Seed the entry reaction unless the giveaway is button-only.
    if (entryMode !== 'button') {
      const seedEmoji = settings.defaults.emoji || '🎉';
      await gMsg.react(seedEmoji).catch(() => gMsg.react('🎉').catch(() => {}));
    }

    const key = managers.giveaway.gKey(msg.guild.id, gMsg.id);
    const all = await managers.giveaway.loadGiveaways();
    all[key] = g;
    await managers.giveaway.saveGiveaways(all);

    setTimeout(() => managers.giveaway.endGiveaway(msg.client, key), duration * 60 * 1000);

    const modeText = entryMode === 'button' ? 'زر' : (entryMode === 'both' ? 'زر + تفاعل' : 'تفاعل');
    return `🎉 **تم بدء السحب على ${prize}** في ${c}\n> 🎯 الدخول: ${modeText}${g.requirements ? ` • بالشروط المحددة` : ''}`;
  },

  end_giveaway: async (msg, p) => {
    const messageId = p.messageId || p.id;
    if (!messageId) throw new Error('يرجى تقديم ID الرسالة');
    const key = managers.giveaway.gKey(msg.guild.id, messageId);
    const all = await managers.giveaway.loadGiveaways();
    if (!all[key]) throw new Error('لم يتم العثور على السحب');
    await managers.giveaway.endGiveaway(msg.client, key);
    return `✅ تم إنهاء السحب`;
  },

  reroll_giveaway: async (msg, p) => {
    const messageId = p.messageId || p.id;
    if (!messageId) throw new Error('يرجى تقديم ID الرسالة');
    const autoReroll = p.autoReroll !== undefined ? (p.autoReroll === true || p.autoReroll === 'true') : true;
    const res = await managers.giveaway.rerollGiveaway(msg.client, msg.guild.id, messageId, { autoRerollIneligible: autoReroll });
    return `🎉 الفائز الجديد: <@${res.winner.id}>`;
  },

  list_giveaways: async (msg, p) => {
    const all = await managers.giveaway.loadGiveaways();
    const guildGiveaways = Object.entries(all).filter(([k]) => k.startsWith(msg.guild.id));
    if (!guildGiveaways.length) return 'لا يوجد سحوبات نشطة';
    return guildGiveaways.map(([k, g]) => {
      const endsAt = new Date(g.endsAt || g.endTime);
      return endsAt > new Date()
        ? `🎉 **${g.prize}** — ينتهي <t:${Math.floor(endsAt.getTime() / 1000)}:R>`
        : `~~🎉 **${g.prize}** — انتهى~~`;
    }).join('\n');
  },
};
