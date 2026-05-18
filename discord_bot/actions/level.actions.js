const path = require('path');
const fs = require('fs');

module.exports = {
  rank: async (msg, p) => {
    const dataPath = path.join(__dirname, '../../data/levels.json');
    let data = {};
    try { data = JSON.parse(fs.readFileSync(dataPath, 'utf8')); } catch {}
    const userData = data[msg.guild.id]?.[msg.author.id] || { xp: 0, level: 1 };
    return `📊 **${msg.author.username}**\nالمستوى: **${userData.level}**\nXP: **${userData.xp}**`;
  },

  set_level: async (msg, p) => {
    const dataPath = path.join(__dirname, '../../data/levels.json');
    let data = {};
    try { data = JSON.parse(fs.readFileSync(dataPath, 'utf8')); } catch {}
    if (!data[msg.guild.id]) data[msg.guild.id] = {};
    if (!data[msg.guild.id][p.userId]) data[msg.guild.id][p.userId] = { xp: 0, level: 1 };
    data[msg.guild.id][p.userId].level = parseInt(p.level) || 1;
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
    return `✅ تم تعيين مستوى <@${p.userId}> إلى **${p.level}**`;
  },

  add_xp: async (msg, p) => {
    const dataPath = path.join(__dirname, '../../data/levels.json');
    let data = {};
    try { data = JSON.parse(fs.readFileSync(dataPath, 'utf8')); } catch {}
    if (!data[msg.guild.id]) data[msg.guild.id] = {};
    if (!data[msg.guild.id][p.userId]) data[msg.guild.id][p.userId] = { xp: 0, level: 1 };
    data[msg.guild.id][p.userId].xp += parseInt(p.amount) || 10;
    const xpForNext = data[msg.guild.id][p.userId].level * 100;
    if (data[msg.guild.id][p.userId].xp >= xpForNext) {
      data[msg.guild.id][p.userId].level += 1;
      data[msg.guild.id][p.userId].xp = 0;
      fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
      return `🎉 **${msg.author.username}** رفع المستوى! الآن المستوى **${data[msg.guild.id][p.userId].level}**`;
    }
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
    return `✅ تم إضافة ${p.amount} XP لـ <@${p.userId}>`;
  },

  leaderboard: async (msg, p) => {
    const dataPath = path.join(__dirname, '../../data/levels.json');
    let data = {};
    try { data = JSON.parse(fs.readFileSync(dataPath, 'utf8')); } catch {}
    const guildData = data[msg.guild.id];
    if (!guildData) return 'لا توجد بيانات مستويات';
    const sorted = Object.entries(guildData).sort((a, b) => b[1].level - a[1].level || b[1].xp - a[1].xp);
    const top = sorted.slice(0, 10);
    return top.map(([id, d], i) => `${i + 1}. <@${id}> — المستوى **${d.level}** (${d.xp} XP)`).join('\n');
  },

  reset_levels: async (msg, p) => {
    const dataPath = path.join(__dirname, '../../data/levels.json');
    let data = {};
    try { data = JSON.parse(fs.readFileSync(dataPath, 'utf8')); } catch {}
    data[msg.guild.id] = {};
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
    return `🔄 تم إعادة ضبط جميع المستويات`;
  },

  set_xp_rate: async (msg, p) => {
    const dataPath = path.join(__dirname, '../../data/settings.json');
    let data = {};
    try { data = JSON.parse(fs.readFileSync(dataPath, 'utf8')); } catch {}
    if (!data[msg.guild.id]) data[msg.guild.id] = {};
    data[msg.guild.id].xpRate = parseInt(p.rate || p.amount) || 1;
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
    return `✅ تم ضبط معدل XP إلى **${data[msg.guild.id].xpRate}**`;
  },

  level_rewards: async (msg, p) => {
    return `🏆 مكافآت المستويات: قيد التطوير`;
  },
};
