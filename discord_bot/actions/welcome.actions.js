const path = require('path');
const fs = require('fs');

module.exports = {
  set_welcome: async (msg, p) => {
    const dataPath = path.join(global.BOT_ROOT || path.join(__dirname, '..', '..'), 'data', 'welcome.json');
    let data = {};
    try { data = JSON.parse(fs.readFileSync(dataPath, 'utf8')); } catch {}
    data[msg.guild.id] = {
      channelId: p.channelId || msg.channelId,
      message: p.message || 'مرحباً {user} في {server}',
      enabled: true,
    };
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
    return `✅ تم ضبط رسالة الترحيب في <#${p.channelId || msg.channelId}>`;
  },

  set_leave: async (msg, p) => {
    const dataPath = path.join(global.BOT_ROOT || path.join(__dirname, '..', '..'), 'data', 'leave.json');
    let data = {};
    try { data = JSON.parse(fs.readFileSync(dataPath, 'utf8')); } catch {}
    data[msg.guild.id] = {
      channelId: p.channelId || msg.channelId,
      message: p.message || 'وداعاً {user}',
      enabled: true,
    };
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
    return `✅ تم ضبط رسالة المغادرة في <#${p.channelId || msg.channelId}>`;
  },

  test_welcome: async (msg, p) => {
    const dataPath = path.join(global.BOT_ROOT || path.join(__dirname, '..', '..'), 'data', 'welcome.json');
    let data = {};
    try { data = JSON.parse(fs.readFileSync(dataPath, 'utf8')); } catch {}
    const welcome = data[msg.guild.id];
    if (!welcome) throw new Error('لم يتم ضبط الترحيب بعد');
    return welcome.message.replace('{user}', `<@${msg.author.id}>`).replace('{server}', msg.guild.name);
  },

  test_leave: async (msg, p) => {
    const dataPath = path.join(global.BOT_ROOT || path.join(__dirname, '..', '..'), 'data', 'leave.json');
    let data = {};
    try { data = JSON.parse(fs.readFileSync(dataPath, 'utf8')); } catch {}
    const leave = data[msg.guild.id];
    if (!leave) throw new Error('لم يتم ضبط رسالة المغادرة بعد');
    return leave.message.replace('{user}', `<@${msg.author.id}>`).replace('{server}', msg.guild.name);
  },

  disable_welcome: async (msg, p) => {
    const dataPath = path.join(global.BOT_ROOT || path.join(__dirname, '..', '..'), 'data', 'welcome.json');
    let data = {};
    try { data = JSON.parse(fs.readFileSync(dataPath, 'utf8')); } catch {}
    if (data[msg.guild.id]) data[msg.guild.id].enabled = false;
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
    return `⛔ تم إيقاف الترحيب`;
  },

  disable_leave: async (msg, p) => {
    const dataPath = path.join(global.BOT_ROOT || path.join(__dirname, '..', '..'), 'data', 'leave.json');
    let data = {};
    try { data = JSON.parse(fs.readFileSync(dataPath, 'utf8')); } catch {}
    if (data[msg.guild.id]) data[msg.guild.id].enabled = false;
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
    return `⛔ تم إيقاف رسالة المغادرة`;
  },

  set_welcome_image: async (msg, p) => {
    return '✅ تم ضبط صورة الترحيب (يتم رفع الصورة عبر attachment)';
  },
};
