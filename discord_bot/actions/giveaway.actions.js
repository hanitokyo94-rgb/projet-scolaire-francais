const { resolveChannel } = require('../utils/helpers');
const managers = require('../managers');

module.exports = {
  start_giveaway: async (msg, p) => {
    const prize = p.prize || p.name || 'جائزة';
    const duration = parseInt(p.duration || p.minutes || p.time) || 60;
    const winners = parseInt(p.winners || p.count) || 1;
    const channelId = p.channelId || msg.channelId;
    const c = resolveChannel(msg, channelId);
    const endsAt = new Date(Date.now() + duration * 60 * 1000);
    const gMsg = await c.send(`🎉 **سحب على ${prize}** 🎉\n⏰ ينتهي: <t:${Math.floor(endsAt.getTime() / 1000)}:R>\n👥 الفائزون: ${winners}\n\nتفاعل بـ 🎉 للمشاركة!`);
    await gMsg.react('🎉');
    const key = managers.giveaway.gKey(msg.guild.id, gMsg.id);
    const all = await managers.giveaway.loadGiveaways();
    all[key] = {
      guildId: msg.guild.id,
      channelId,
      messageId: gMsg.id,
      prize,
      winners,
      endsAt: endsAt.toISOString(),
      createdAt: new Date().toISOString(),
    };
    await managers.giveaway.saveGiveaways(all);
    setTimeout(() => managers.giveaway.endGiveaway(msg.client, key), duration * 60 * 1000);
    return `🎉 تم بدء السحب على **${prize}** في ${c}`;
  },

  end_giveaway: async (msg, p) => {
    const messageId = p.messageId;
    if (!messageId) throw new Error('يرجى تقديم ID الرسالة');
    const key = managers.giveaway.gKey(msg.guild.id, messageId);
    const all = await managers.giveaway.loadGiveaways();
    if (!all[key]) throw new Error('لم يتم العثور على السحب');
    await managers.giveaway.endGiveaway(msg.client, key);
    return `✅ تم إنهاء السحب`;
  },

  reroll_giveaway: async (msg, p) => {
    const messageId = p.messageId;
    if (!messageId) throw new Error('يرجى تقديم ID الرسالة');
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    const m = await c.messages.fetch(messageId).catch(() => null);
    if (!m) throw new Error('الرسالة غير موجودة');
    const reaction = m.reactions.cache.find(r => r.emoji.name === '🎉');
    if (!reaction) throw new Error('لا يوجد متفاعلون');
    const users = await reaction.users.fetch();
    const filtered = users.filter(u => !u.bot);
    const entries = Array.from(filtered.values());
    if (!entries.length) throw new Error('لا يوجد متسابقون');
    const winner = entries[Math.floor(Math.random() * entries.length)];
    return `🎉 الفائز الجديد: <@${winner.id}>`;
  },

  list_giveaways: async (msg, p) => {
    const all = await managers.giveaway.loadGiveaways();
    const guildGiveaways = Object.entries(all).filter(([k]) => k.startsWith(msg.guild.id));
    if (!guildGiveaways.length) return 'لا يوجد سحوبات نشطة';
    return guildGiveaways.map(([k, g]) => {
      const endsAt = new Date(g.endsAt);
      return endsAt > new Date()
        ? `🎉 **${g.prize}** — ينتهي <t:${Math.floor(endsAt.getTime() / 1000)}:R>`
        : `~~🎉 **${g.prize}** — انتهى~~`;
    }).join('\n');
  },
};
