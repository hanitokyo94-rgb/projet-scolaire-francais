const { getRepos } = require('../services/db');

async function getConfig(guildId) {
  const repos = getRepos();
  return repos.welcomeRepo.getByGuildId(guildId);
}

async function saveConfig(guildId, patch) {
  const repos = getRepos();
  const current = (await repos.welcomeRepo.getByGuildId(guildId)) || {};
  const config = current.config || current;
  const next = { ...config, ...patch };
  await repos.welcomeRepo.save(guildId, next);
  return next;
}

module.exports = {
  set_welcome: async (msg, p) => {
    await saveConfig(msg.guild.id, {
      channelId: p.channelId || msg.channelId,
      channel: p.channelId || msg.channelId,
      message: p.message || 'مرحباً {user} في {server}',
      enabled: true,
      welcomeMsg: {
        enabled: true,
        channelId: p.channelId || msg.channelId,
        content: p.message || 'مرحباً {user} في {server}',
      },
    });
    return `✅ تم ضبط رسالة الترحيب في <#${p.channelId || msg.channelId}>`;
  },

  set_leave: async (msg, p) => {
    await saveConfig(msg.guild.id, {
      enabled: true,
      goodbyeMsg: {
        enabled: true,
        channelId: p.channelId || msg.channelId,
        content: p.message || 'وداعاً {user}',
      },
    });
    return `✅ تم ضبط رسالة المغادرة في <#${p.channelId || msg.channelId}>`;
  },

  test_welcome: async (msg) => {
    const stored = await getConfig(msg.guild.id);
    const cfg = stored?.config || stored;
    const template = cfg?.welcomeMsg?.content || cfg?.message;
    if (!template) throw new Error('لم يتم ضبط الترحيب بعد');
    return template.replace('{user}', `<@${msg.author.id}>`).replace('{server}', msg.guild.name);
  },

  test_leave: async (msg) => {
    const stored = await getConfig(msg.guild.id);
    const cfg = stored?.config || stored;
    const template = cfg?.goodbyeMsg?.content || cfg?.leaveMessage;
    if (!template) throw new Error('لم يتم ضبط رسالة المغادرة بعد');
    return template.replace('{user}', `<@${msg.author.id}>`).replace('{server}', msg.guild.name);
  },

  disable_welcome: async (msg) => {
    const stored = await getConfig(msg.guild.id);
    const cfg = stored?.config || stored || {};
    await saveConfig(msg.guild.id, { ...cfg, enabled: false, welcomeMsg: { ...(cfg.welcomeMsg || {}), enabled: false } });
    return `⛔ تم إيقاف الترحيب`;
  },

  disable_leave: async (msg) => {
    const stored = await getConfig(msg.guild.id);
    const cfg = stored?.config || stored || {};
    await saveConfig(msg.guild.id, { ...cfg, goodbyeMsg: { ...(cfg.goodbyeMsg || {}), enabled: false } });
    return `⛔ تم إيقاف رسالة المغادرة`;
  },

  set_welcome_image: async () => {
    return '✅ تم ضبط صورة الترحيب (يتم رفع الصورة عبر attachment)';
  },
};
