module.exports = {
  server_info: async (msg, p) => {
    const g = await msg.guild.fetch();
    const channels = msg.guild.channels.cache;
    const text = channels.filter(c => c.type === 0).size;
    const voice = channels.filter(c => c.type === 2).size;
    const cats = channels.filter(c => c.type === 4).size;
    return [
      `🏠 **${g.name}**`,
      `ID: \`${g.id}\``,
      `المالك: <@${g.ownerId}>`,
      `الأعضاء: ${g.memberCount}`,
      `البوسترز: ${g.premiumSubscriptionCount || 0}`,
      `القنوات: ${text} نصي | ${voice} صوتي | ${cats} فئة`,
      `الرتب: ${g.roles.cache.size}`,
      `تاريخ الإنشاء: <t:${Math.floor(g.createdTimestamp / 1000)}:R>`,
      `المستوى: ${g.verificationLevel}`,
    ].join('\n');
  },

  set_server_name: async (msg, p) => {
    await msg.guild.setName(p.name || p.newName);
    return `✏️ تم تغيير اسم السيرفر إلى **${p.name || p.newName}**`;
  },

  set_server_description: async (msg, p) => {
    await msg.guild.setDescription(p.description || '');
    return `📝 تم تحديث وصف السيرفر`;
  },

  set_server_icon: async (msg, p) => {
    await msg.guild.setIcon(p.icon || p.url);
    return `🖼️ تم تغيير أيقونة السيرفر`;
  },

  set_server_banner: async (msg, p) => {
    await msg.guild.setBanner(p.banner || p.url);
    return `🖼️ تم تغيير بانر السيرفر`;
  },

  set_server_splash: async (msg, p) => {
    await msg.guild.setSplash(p.splash || p.url);
    return `🖼️ تم تغيير صورة الدعوة`;
  },

  set_server_verification: async (msg, p) => {
    const levels = { none: 0, low: 1, medium: 2, high: 3, highest: 4 };
    const level = levels[p.level?.toLowerCase()] ?? parseInt(p.level) ?? 0;
    await msg.guild.setVerificationLevel(level);
    return `✅ تم تغيير مستوى التحقق`;
  },

  list_emojis: async (msg, p) => {
    const emojis = msg.guild.emojis.cache;
    if (!emojis.size) return 'لا يوجد إيموجي في السيرفر';
    return emojis.map(e => `${e} → \`${e.name}\` (${e.animated ? 'متحرك' : 'ثابت'})`).join('\n');
  },

  list_stickers: async (msg, p) => {
    const stickers = msg.guild.stickers.cache;
    if (!stickers.size) return 'لا يوجد ملصقات في السيرفر';
    return stickers.map(s => `🎨 **${s.name}** → \`${s.id}\``).join('\n');
  },

  list_channels: async (msg, p) => {
    const typeMap = { 0: '📝', 2: '🔊', 4: '📁', 5: '📢', 13: '🎤', 15: '📋' };
    const channels = msg.guild.channels.cache
      .filter(c => c.type !== 4)
      .sort((a, b) => a.position - b.position)
      .map(c => `${typeMap[c.type] || '#'} ${c} — **${c.name}**`);
    return channels.length ? channels.join('\n') : 'لا توجد قنوات';
  },

  invite_info: async (msg, p) => {
    return `🔗 https://discord.gg/${msg.guild.vanityURLCode || 'لا يوجد'}`;
  },

  boost_status: async (msg, p) => {
    const level = msg.guild.premiumTier;
    const count = msg.guild.premiumSubscriptionCount || 0;
    const next = level < 3 ? [2, 7, 14][level] * (level === 0 ? 2 : 1) : null;
    return [
      `🚀 **حالة البوست**`,
      `المستوى: ${'⭐'.repeat(level || 0)} (Tier ${level})`,
      `عدد البوسترز: ${count}`,
      next ? `المطلوب للمستوى التالي: ${next}` : 'الحد الأقصى ✅',
    ].join('\n');
  },

  list_bans: async (msg, p) => {
    const bans = await msg.guild.bans.fetch();
    if (!bans.size) return 'لا يوجد محظورين';
    return bans.map(b => `${b.user.tag} (\`${b.user.id}\`)${b.reason ? ': ' + b.reason : ''}`).join('\n');
  },

  list_invites: async (msg, p) => {
    const invites = await msg.guild.invites.fetch();
    if (!invites.size) return 'لا يوجد دعوات';
    return invites.map(i => `🔗 ${i.code} → **${i.channel?.name || 'غير معروف'}** (${i.uses || 0} استخدام)`).join('\n');
  },

  prune_members: async (msg, p) => {
    const days = parseInt(p.days) || 7;
    const pruned = await msg.guild.members.prune({ days, reason: p.reason || 'تنظيف بواسطة Flyt' });
    return `🧹 تم تنقية ${pruned} عضو`;
  },

  list_webhooks: async (msg, p) => {
    const webhooks = await msg.guild.fetchWebhooks();
    if (!webhooks.size) return 'لا يوجد ويب هوك';
    return webhooks.map(w => `🔗 **${w.name}** → \`${w.id}\` (في <#${w.channelId}>)`).join('\n');
  },
};
