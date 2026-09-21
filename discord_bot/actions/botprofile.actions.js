'use strict';

const { getRepos } = require('../services/db');

async function loadBotProfile(guildId) {
  try {
    const repos = getRepos();
    return (await repos.jsonDocumentRepo.getOrDefault('bot_profile', guildId, {})) || {};
  } catch {
    return {};
  }
}

module.exports = {
  // ── تغيير اسم البوت في السيرفر ──
  set_bot_guild_nickname: async (msg, p) => {
    const nick = (p?.nickname || p?.name || '').trim();
    if (!nick) throw new Error('يرجى كتابة الاسم المستعار الجديد للبوت');

    const me = msg.guild.members.me;
    if (!me) throw new Error('تعذر العثور على عضوية البوت في السيرفر');

    await me.setNickname(nick, 'DORX Bot Profile');

    const current = await loadBotProfile(msg.guild.id);
    current.nickname = nick;
    const repos = getRepos();
    await repos.jsonDocumentRepo.save('bot_profile', msg.guild.id, current);

    return `✨ تم تغيير اسم البوت في هذا السيرفر بنجاح إلى: **${nick}**`;
  },

  // ── تعديل بايو البوت في السيرفر ──
  set_bot_guild_bio: async (msg, p) => {
    const bio = (p?.bio || p?.description || '').trim();
    const current = await loadBotProfile(msg.guild.id);
    current.bio = bio;
    const repos = getRepos();
    await repos.jsonDocumentRepo.save('bot_profile', msg.guild.id, current);

    return `📝 تم تحديث النبذة التعريفية (Bio) للبوت في هذا السيرفر بنجاح.`;
  },

  // ── قراءة وحفظ ملف البوت ──
  get_bot_profile: async (msg) => {
    const current = await loadBotProfile(msg.guild.id);
    const me = msg.guild.members.me;
    return `🤖 **ملف البوت في السيرفر:**\n• الاسم: **${me?.displayName || me?.user?.username}**\n• البايو: ${current.bio || 'لا يوجد بايو مخصص'}\n• البانر: ${current.bannerUrl ? 'مخصص' : 'افتراضي'}`;
  },

  save_bot_profile: async (msg, p) => {
    const current = await loadBotProfile(msg.guild.id);
    const updated = { ...current, ...(p?.data || p || {}) };
    const repos = getRepos();
    await repos.jsonDocumentRepo.save('bot_profile', msg.guild.id, updated);
    return `✅ تم تحديث ملف البوت للسيرفر بنجاح!`;
  },
};
