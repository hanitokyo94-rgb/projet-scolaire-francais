const { getRepos } = require('../services/db');

module.exports = {
  rank: async (msg, p) => {
    const repos = getRepos();
    const targetUserId = p.userId || msg.author.id;
    const userData = await repos.levelRepo.getByUserId(msg.guild.id, targetUserId) || { xp: 0, level: 1 };
    return `📊 **<@${targetUserId}>**\nالمستوى: **${userData.level}**\nXP: **${userData.xp}**`;
  },

  set_level: async (msg, p) => {
    const repos = getRepos();
    const targetUserId = p.userId || msg.author.id;
    const userData = await repos.levelRepo.getByUserId(msg.guild.id, targetUserId) || { xp: 0, level: 1 };
    userData.level = parseInt(p.level) || 1;
    await repos.levelRepo.save(msg.guild.id, targetUserId, userData);
    return `✅ تم تعيين مستوى <@${targetUserId}> إلى **${p.level}**`;
  },

  add_xp: async (msg, p) => {
    const repos = getRepos();
    const targetUserId = p.userId || msg.author.id;
    const userData = await repos.levelRepo.getByUserId(msg.guild.id, targetUserId) || { xp: 0, level: 1 };
    userData.xp = (userData.xp || 0) + (parseInt(p.amount) || 10);
    const xpForNext = userData.level * 100;
    if (userData.xp >= xpForNext) {
      userData.level = (userData.level || 1) + 1;
      userData.xp = 0;
      await repos.levelRepo.save(msg.guild.id, targetUserId, userData);
      return `🎉 **<@${targetUserId}>** رفع المستوى! الآن المستوى **${userData.level}**`;
    }
    await repos.levelRepo.save(msg.guild.id, targetUserId, userData);
    return `✅ تم إضافة ${p.amount} XP لـ <@${targetUserId}>`;
  },

  leaderboard: async (msg, p) => {
    const repos = getRepos();
    const guildData = await repos.levelRepo.getByGuildId(msg.guild.id);
    if (!guildData) return 'لا توجد بيانات مستويات';
    const sorted = Object.entries(guildData).sort((a, b) => b[1].level - a[1].level || b[1].xp - a[1].xp);
    const top = sorted.slice(0, 10);
    return top.map(([id, d], i) => `${i + 1}. <@${id}> — المستوى **${d.level}** (${d.xp} XP)`).join('\n');
  },

  reset_levels: async (msg, p) => {
    const repos = getRepos();
    const guildData = await repos.levelRepo.getByGuildId(msg.guild.id);
    if (guildData) {
      for (const userId of Object.keys(guildData)) {
        await repos.levelRepo.save(msg.guild.id, userId, { xp: 0, level: 1 });
      }
    }
    return `🔄 تم إعادة ضبط جميع المستويات`;
  },

  set_xp_rate: async (msg, p) => {
    const repos = getRepos();
    const settings = await repos.guildSettingsRepo.getByGuildId(msg.guild.id) || {};
    settings.xpRate = parseInt(p.rate || p.amount) || 1;
    await repos.guildSettingsRepo.save(msg.guild.id, settings);
    return `✅ تم ضبط معدل XP إلى **${settings.xpRate}**`;
  },

  level_rewards: async (msg, p) => {
    return `🏆 مكافآت المستويات: قيد التطوير`;
  },
};
