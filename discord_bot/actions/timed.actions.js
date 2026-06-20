const { resolveChannel } = require('../utils/helpers');
const managers = require('../managers');

module.exports = {
  schedule_message: async (msg, p) => {
    const time = parseInt(p.time || p.seconds) || 60;
    const channelId = p.channelId || msg.channelId;
    const content = p.message || p.content;
    managers.timer.schedule(msg.guild.id, channelId, content, Date.now() + time * 1000);
    return `⏰ تم جدولة رسالة بعد ${time} ثانية في <#${channelId}>`;
  },

  schedule_repeating: async (msg, p) => {
    const interval = parseInt(p.interval || p.minutes) || 60;
    const channelId = p.channelId || msg.channelId;
    const content = p.message || p.content;
    managers.timer.scheduleRepeating(msg.guild.id, channelId, content, interval * 60 * 1000);
    return `🔄 تم جدولة رسالة متكررة كل ${interval} دقيقة في <#${channelId}>`;
  },

  cancel_scheduled: async (msg, p) => {
    const timerId = p.timerId || p.id;
    if (timerId) {
      managers.timer.cancel(timerId);
      return `✅ تم إلغاء المؤقت ${timerId}`;
    }
    managers.timer.cancelAll(msg.guild.id);
    return `✅ تم إلغاء جميع المؤقتات في هذا السيرفر`;
  },

  list_scheduled: async (msg, p) => {
    const timers = managers.timer.list(msg.guild.id);
    if (!timers.length) return 'لا توجد مؤقتات مجدولة';
    return timers.map((t, i) => `${i + 1}. ${t.content?.slice(0, 50)} — <t:${Math.floor(t.fireAt / 1000)}:R>`).join('\n');
  },

  delayed_action: async (msg, p) => {
    const seconds = parseInt(p.seconds || p.delay) || 10;
    const actionName = p.action || p.name;
    setTimeout(async () => {
      try {
        const actions = require('./index');
        if (actions[actionName]) {
          await actions[actionName](msg, p);
        }
      } catch {}
    }, seconds * 1000);
    return `⏱️ سيتم تنفيذ **${actionName}** بعد ${seconds} ثانية`;
  },

  auto_role_on_join: async (msg, p) => {
    const dataPath = require('path').join(global.BOT_ROOT || require('path').join(__dirname, '..', '..'), 'data', 'autorole.json');
    const fs = require('fs');
    let data = {};
    try { data = JSON.parse(fs.readFileSync(dataPath, 'utf8')); } catch {}
    data[msg.guild.id] = { roleId: p.roleId, enabled: true };
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
    return `✅ تم ضبط الرتبة التلقائية للوافدين الجدد`;
  },

  auto_role_remove: async (msg, p) => {
    const dataPath = require('path').join(global.BOT_ROOT || require('path').join(__dirname, '..', '..'), 'data', 'autorole.json');
    const fs = require('fs');
    let data = {};
    try { data = JSON.parse(fs.readFileSync(dataPath, 'utf8')); } catch {}
    if (data[msg.guild.id]) data[msg.guild.id].enabled = false;
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
    return `⛔ تم إيقاف الرتبة التلقائية`;
  },
};
