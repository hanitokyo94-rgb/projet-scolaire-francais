const path = require('path');
const fs = require('fs');

module.exports = {
  warn: async (msg, p) => {
    const dataPath = path.join(global.BOT_ROOT || path.join(__dirname, '..', '..'), 'data', 'warnings.json');
    let data = {};
    try { data = JSON.parse(fs.readFileSync(dataPath, 'utf8')); } catch {}
    if (!data[msg.guild.id]) data[msg.guild.id] = {};
    if (!data[msg.guild.id][p.userId]) data[msg.guild.id][p.userId] = [];
    data[msg.guild.id][p.userId].push({
      reason: p.reason || 'مخالفة',
      by: msg.author.id,
      date: new Date().toISOString(),
    });
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
    return `⚠️ تم تحذير <@${p.userId}>${p.reason ? ': ' + p.reason : ''}`;
  },

  warnings: async (msg, p) => {
    const dataPath = path.join(global.BOT_ROOT || path.join(__dirname, '..', '..'), 'data', 'warnings.json');
    let data = {};
    try { data = JSON.parse(fs.readFileSync(dataPath, 'utf8')); } catch {}
    const warns = data[msg.guild.id]?.[p.userId] || [];
    if (!warns.length) return `<@${p.userId}> ليس لديه تحذيرات`;
    return warns.map((w, i) => `${i + 1}. ${w.reason} — <@${w.by}> (${new Date(w.date).toLocaleDateString()})`).join('\n');
  },

  clear_warnings: async (msg, p) => {
    const dataPath = path.join(global.BOT_ROOT || path.join(__dirname, '..', '..'), 'data', 'warnings.json');
    let data = {};
    try { data = JSON.parse(fs.readFileSync(dataPath, 'utf8')); } catch {}
    if (data[msg.guild.id]) data[msg.guild.id][p.userId] = [];
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
    return `✅ تم مسح جميع تحذيرات <@${p.userId}>`;
  },

  remove_warn: async (msg, p) => {
    const dataPath = path.join(global.BOT_ROOT || path.join(__dirname, '..', '..'), 'data', 'warnings.json');
    let data = {};
    try { data = JSON.parse(fs.readFileSync(dataPath, 'utf8')); } catch {}
    const warns = data[msg.guild.id]?.[p.userId] || [];
    const idx = parseInt(p.index || p.number) - 1;
    if (idx < 0 || idx >= warns.length) throw new Error('رقم التحذير غير صحيح');
    warns.splice(idx, 1);
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
    return `🗑️ تم إزالة التحذير رقم ${p.index || p.number} من <@${p.userId}>`;
  },
};
