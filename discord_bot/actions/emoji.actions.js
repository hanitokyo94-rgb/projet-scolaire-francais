module.exports = {
  create_emoji: async (msg, p) => {
    const e = await msg.guild.emojis.create({
      attachment: p.url || p.image,
      name: p.name,
      reason: p.reason || 'تم الإنشاء بواسطة Flyt',
    });
    return `✅ تم إنشاء الإيموجي ${e} (\`${e.name}\`)`;
  },

  delete_emoji: async (msg, p) => {
    const e = msg.guild.emojis.cache.find(e => e.name === p.name || e.id === p.emojiId);
    if (!e) throw new Error('الإيموجي غير موجود');
    await e.delete();
    return `🗑️ تم حذف الإيموجي \`${e.name}\``;
  },

  rename_emoji: async (msg, p) => {
    const e = msg.guild.emojis.cache.find(e => e.name === p.oldName || e.id === p.emojiId);
    if (!e) throw new Error('الإيموجي غير موجود');
    await e.setName(p.newName);
    return `✏️ تم تغيير اسم الإيموجي إلى \`${p.newName}\``;
  },
};
