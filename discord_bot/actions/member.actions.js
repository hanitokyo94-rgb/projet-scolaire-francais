const { resolveRole, resolveChannel, mem } = require('../utils/helpers');

module.exports = {
  kick_member: async (msg, p) => {
    const member = await mem(msg.guild, p.userId);
    if (!member) throw new Error('العضو غير موجود');
    await member.kick(p.reason || 'تم الطرد بواسطة Flyt');
    return `👢 تم طرد **${member.user.username}** من السيرفر`;
  },

  ban_member: async (msg, p) => {
    const member = await mem(msg.guild, p.userId);
    const days = parseInt(p.deleteMessageDays) || 0;
    const reason = p.reason || 'تم الحظر بواسطة Flyt';
    const targetId = member ? member.id : p.userId;
    if (member) {
      await member.ban({ deleteMessageSeconds: days * 86400, reason });
    } else {
      await msg.guild.bans.create(targetId, { deleteMessageSeconds: days * 86400, reason });
    }
    return `🔨 تم حظر <@${targetId}> من السيرفر`;
  },

  unban_member: async (msg, p) => {
    let targetId = p.userId;
    if (p.userId && !/^\d{17,20}$/.test(p.userId)) {
      const bans = await msg.guild.bans.fetch().catch(() => null);
      if (bans) {
        const searchStr = String(p.userId).replace(/^@/, '').toLowerCase();
        const found = bans.find(b => 
          b.user.id === searchStr ||
          b.user.username.toLowerCase() === searchStr ||
          b.user.tag?.toLowerCase() === searchStr
        );
        if (found) targetId = found.user.id;
      }
    }
    await msg.guild.bans.remove(targetId, p.reason || 'تم إلغاء الحظر');
    return `✅ تم إلغاء حظر <@${targetId}>`;
  },

  timeout_member: async (msg, p) => {
    const member = await mem(msg.guild, p.userId);
    if (!member) throw new Error('العضو غير موجود');
    const minutes = parseInt(p.minutes) || 10;
    await member.timeout(minutes * 60 * 1000, p.reason || 'تم الإسكات بواسطة Flyt');
    return `🔇 تم إسكات **${member.user.username}** لمدة ${minutes} دقيقة`;
  },

  remove_timeout: async (msg, p) => {
    const member = await mem(msg.guild, p.userId);
    if (!member) throw new Error('العضو غير موجود');
    await member.timeout(null);
    return `🔊 تم إلغاء الإسكات عن **${member.user.username}**`;
  },

  warn_member: async (msg, p) => {
    return `⚠️ تم تحذير <@${p.userId}>${p.reason ? ': ' + p.reason : ''}`;
  },

  move_member: async (msg, p) => {
    const member = await mem(msg.guild, p.userId);
    if (!member) throw new Error('العضو غير موجود');
    const target = resolveChannel(msg, p.channelId);
    if (!target || target.type !== 2) throw new Error('القناة المستهدفة ليست صوتية');
    await member.voice.setChannel(target.id);
    return `📦 تم نقل **${member.user.username}** إلى **${target.name}**`;
  },

  move_all_members: async (msg, p) => {
    const source = resolveChannel(msg, p.fromChannelId);
    const target = resolveChannel(msg, p.toChannelId);
    if (!source || source.type !== 2) throw new Error('المصدر ليس قناة صوتية');
    if (!target || target.type !== 2) throw new Error('الهدف ليس قناة صوتية');
    let count = 0;
    for (const [, m] of source.members) {
      await m.voice.setChannel(target.id).catch(() => {});
      count++;
    }
    return `📦 تم نقل ${count} عضو من **${source.name}** إلى **${target.name}**`;
  },

  disconnect_member: async (msg, p) => {
    const member = await mem(msg.guild, p.userId);
    if (!member) throw new Error('العضو غير موجود');
    if (member.voice.channelId) {
      await member.voice.disconnect();
      return `🔌 تم فصل **${member.user.username}** من الصوت`;
    }
    return `${member.user.username} ليس في روم صوتي`;
  },

  mute_member: async (msg, p) => {
    const member = await mem(msg.guild, p.userId);
    if (!member) throw new Error('العضو غير موجود');
    await member.voice.setMute(true);
    return `🔇 تم كتم **${member.user.username}** في الصوت`;
  },

  unmute_member: async (msg, p) => {
    const member = await mem(msg.guild, p.userId);
    if (!member) throw new Error('العضو غير موجود');
    await member.voice.setMute(false);
    return `🔊 تم إلغاء كتم **${member.user.username}** في الصوت`;
  },

  deafen_member: async (msg, p) => {
    const member = await mem(msg.guild, p.userId);
    if (!member) throw new Error('العضو غير موجود');
    await member.voice.setDeaf(true);
    return `🙉 تم إصماع **${member.user.username}** في الصوت`;
  },

  undeafen_member: async (msg, p) => {
    const member = await mem(msg.guild, p.userId);
    if (!member) throw new Error('العضو غير موجود');
    await member.voice.setDeaf(false);
    return `🙉 تم إلغاء إصماع **${member.user.username}** في الصوت`;
  },

  set_nickname: async (msg, p) => {
    const member = await mem(msg.guild, p.userId);
    if (!member) throw new Error('العضو غير موجود');
    await member.setNickname(p.nickname || p.name || '');
    return `✏️ تم تغيير اللقب لـ **${member.user.username}**`;
  },

  reset_nickname: async (msg, p) => {
    const member = await mem(msg.guild, p.userId);
    if (!member) throw new Error('العضو غير موجود');
    await member.setNickname(null);
    return `🔄 تم إعادة تعيين اللقب لـ **${member.user.username}**`;
  },

  add_reaction: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    const m = await c.messages.fetch(p.messageId).catch(() => null);
    if (!m) throw new Error('الرسالة غير موجودة');
    await m.react(p.emoji);
    return `✅ تم إضافة التفاعل **${p.emoji}**`;
  },

  user_info: async (msg, p) => {
    const member = await mem(msg.guild, p.userId);
    const user = member ? member.user : (await msg.client.users.fetch(p.userId).catch(() => null));
    if (!user) throw new Error('المستخدم غير موجود');
    const roles = member ? member.roles.cache.filter(r => r.name !== '@everyone').map(r => r.name).join(', ') || 'بدون رتب' : 'غير موجود في السيرفر';
    const joined = member ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>` : 'غير موجود';
    return [
      `👤 **${user.username}** (${user.displayName || user.globalName || ''})`,
      `ID: \`${user.id}\``,
      `تاريخ الانضمام: ${joined}`,
      `تاريخ الحساب: <t:${Math.floor(user.createdTimestamp / 1000)}:R>`,
      `البوت: ${user.bot ? 'نعم' : 'لا'}`,
      `الرتب: ${roles}`,
    ].join('\n');
  },

  avatar: async (msg, p) => {
    const member = await mem(msg.guild, p.userId || p.user);
    const user = member ? member.user : (await msg.client.users.fetch(p.userId || p.user).catch(() => null));
    if (!user) throw new Error('المستخدم غير موجود');
    return user.displayAvatarURL({ size: 2048, extension: 'png' });
  },

  member_count: async (msg, p) => {
    const total = msg.guild.memberCount;
    const humans = msg.guild.members.cache.filter(m => !m.user.bot).size;
    const bots = msg.guild.members.cache.filter(m => m.user.bot).size;
    return `👥 **${msg.guild.name}**\nالإجمالي: ${total}\nأعضاء: ${humans}\nبوتات: ${bots}`;
  },

  server_avatar: async (msg, p) => {
    return msg.guild.iconURL({ size: 2048, extension: 'png' }) || 'لا يوجد';
  },

  banner: async (msg, p) => {
    const g = await msg.guild.fetch();
    return g.bannerURL({ size: 2048, extension: 'png' }) || 'لا يوجد بانر';
  },

  boosters_count: async (msg, p) => {
    return `🚀 عدد البوسترز: **${msg.guild.premiumSubscriptionCount || 0}**`;
  },

  boosters_list: async (msg, p) => {
    const boosts = msg.guild.members.cache.filter(m => m.premiumSince);
    if (!boosts.size) return 'لا يوجد بوسترز';
    return boosts.map(m => `${m.user} — <t:${Math.floor(m.premiumSinceTimestamp / 1000)}:R>`).join('\n');
  },
};
