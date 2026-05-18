const { PermissionFlagsBits } = require('discord.js');

module.exports = {
  purge_all: async (msg, p) => {
    const c = msg.channel;
    const total = parseInt(p.count || p.amount) || 100;
    const fetched = await c.messages.fetch({ limit: Math.min(total, 100) });
    await c.bulkDelete(fetched, true);
    return `🧹 تم مسح ${fetched.size} رسالة`;
  },

  purge_user: async (msg, p) => {
    const c = msg.channel;
    const limit = parseInt(p.count || p.amount) || 50;
    const fetched = await c.messages.fetch({ limit: 100 });
    const target = fetched.filter(m => m.author.id === p.userId).first(limit);
    await c.bulkDelete(target, true);
    return `🧹 تم مسح ${target.length} رسالة من <@${p.userId}>`;
  },

  purge_bots: async (msg, p) => {
    const c = msg.channel;
    const limit = parseInt(p.count || p.amount) || 50;
    const fetched = await c.messages.fetch({ limit: 100 });
    const bots = fetched.filter(m => m.author.bot).first(limit);
    await c.bulkDelete(bots, true);
    return `🧹 تم مسح ${bots.length} رسالة بوتات`;
  },

  purge_links: async (msg, p) => {
    const c = msg.channel;
    const limit = parseInt(p.count || p.amount) || 50;
    const fetched = await c.messages.fetch({ limit: 100 });
    const links = fetched.filter(m => m.content && m.content.match(/https?:\/\//)).first(limit);
    await c.bulkDelete(links, true);
    return `🧹 تم مسح ${links.length} رسالة روابط`;
  },

  purge_attachments: async (msg, p) => {
    const c = msg.channel;
    const limit = parseInt(p.count || p.amount) || 50;
    const fetched = await c.messages.fetch({ limit: 100 });
    const attachments = fetched.filter(m => m.attachments.size > 0).first(limit);
    await c.bulkDelete(attachments, true);
    return `🧹 تم مسح ${attachments.length} رسالة مرفقات`;
  },

  lockdown: async (msg, p) => {
    await msg.channel.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: false });
    return `🔒 تم تطبيق الإغلاق التام على **${msg.channel.name}**`;
  },

  lockdown_all: async (msg, p) => {
    const channels = msg.guild.channels.cache.filter(c => c.type === 0);
    for (const [, c] of channels) {
      await c.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: false }).catch(() => {});
    }
    return `🔒 تم إغلاق جميع القنوات النصية`;
  },

  unlock_all: async (msg, p) => {
    const channels = msg.guild.channels.cache.filter(c => c.type === 0);
    for (const [, c] of channels) {
      await c.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: null }).catch(() => {});
    }
    return `🔓 تم فتح جميع القنوات النصية`;
  },

  slowmode_all: async (msg, p) => {
    const secs = parseInt(p.seconds || p.time) || 5;
    const channels = msg.guild.channels.cache.filter(c => c.type === 0);
    for (const [, c] of channels) {
      await c.setRateLimitPerUser(secs).catch(() => {});
    }
    return `⏱️ تم ضبط slowmode للكل: ${secs}ث`;
  },
};
