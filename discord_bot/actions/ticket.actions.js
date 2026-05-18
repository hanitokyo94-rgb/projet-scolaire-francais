const { resolveChannel } = require('../utils/helpers');

module.exports = {
  create_ticket: async (msg, p) => {
    const name = p.name || `ticket-${msg.author.username}`;
    const c = await msg.guild.channels.create({
      name: name.toLowerCase().replace(/\s+/g, '-'),
      type: 0,
      parent: p.categoryId || undefined,
      permissionOverwrites: [
        { id: msg.guild.roles.everyone.id, deny: ['ViewChannel'] },
        { id: msg.author.id, allow: ['ViewChannel', 'SendMessages', 'ReadMessageHistory'] },
      ],
    });
    await c.send(`🎫 مرحباً <@${msg.author.id}>، تذكرتك في **${c.name}**`);
    return `🎫 تم إنشاء التذكرة **${c.name}** (${c})`;
  },

  close_ticket: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    if (c.name.startsWith('ticket-') || c.name.startsWith('ticket')) {
      await c.delete('تم إغلاق التذكرة');
      return `🗑️ تم إغلاق التذكرة **${c.name}**`;
    }
    throw new Error('هذه القناة ليست تذكرة');
  },

  add_user_to_ticket: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    await c.permissionOverwrites.edit(p.userId, { ViewChannel: true, SendMessages: true, ReadMessageHistory: true });
    return `✅ تم إضافة <@${p.userId}> إلى التذكرة`;
  },

  remove_user_from_ticket: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    await c.permissionOverwrites.delete(p.userId);
    return `✅ تم إزالة <@${p.userId}> من التذكرة`;
  },

  rename_ticket: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    await c.setName(p.name || p.newName);
    return `✏️ تم تغيير اسم التذكرة إلى **${p.name || p.newName}**`;
  },
};
