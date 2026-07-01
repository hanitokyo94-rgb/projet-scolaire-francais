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

  get_welcome: async (msg, p) => {
    const config = await getConfig(msg.guild.id);
    if (!config) return '👋 لا توجد إعدادات ترحيب مسجلة حالياً لهذا السيرفر.';
    return `👋 **إعدادات الترحيب والمغادرة الحالية:**\n\`\`\`json\n${JSON.stringify(config, null, 2)}\n\`\`\``;
  },

  save_welcome: async (msg, p) => {
    const current = (await getConfig(msg.guild.id)) || {};

    const nextConfig = {
      enabled: p.welcomeEnabled !== undefined ? p.welcomeEnabled === 'true' : (current.enabled ?? true),
      channelId: p.welcomeChannelId !== undefined ? p.welcomeChannelId.replace(/[<#>]/g, '') : (current.channelId || msg.channelId),
      welcomeMsg: {
        enabled: p.welcomeEnabled !== undefined ? p.welcomeEnabled === 'true' : (current.welcomeMsg?.enabled ?? true),
        type: p.welcomeType || current.welcomeMsg?.type || 'embed',
        content: p.welcomeDescription || current.welcomeMsg?.content || 'مرحبًا بك {user} في السيرفر! 🎉',
        embedTitle: p.welcomeTitle || current.welcomeMsg?.embedTitle || '👋 مرحبًا بك!',
        embedDescription: p.welcomeDescription || current.welcomeMsg?.embedDescription || 'أهلاً بك {user}',
        embedColor: 15235085,
      },
      goodbyeMsg: {
        enabled: p.leaveEnabled !== undefined ? p.leaveEnabled === 'true' : (current.goodbyeMsg?.enabled ?? true),
        type: p.leaveType || current.goodbyeMsg?.type || 'embed',
        content: p.leaveDescription || current.goodbyeMsg?.content || 'وداعًا {user} 💔',
        embedTitle: p.leaveTitle || current.goodbyeMsg?.embedTitle || '💔 وداعًا!',
        embedDescription: p.leaveDescription || current.goodbyeMsg?.embedDescription || 'وداعًا {user}',
        embedColor: 15548997,
      },
      boostMsg: current.boostMsg || { enabled: false, channelId: '', type: 'embed', content: '', embedColor: 16705372, embedTitle: '🎉 شكرًا للدعم!', embedDescription: 'شكرًا {user} على الـ boost!' },
      greet: current.greet || { enabled: false, channelId: '', message: 'أهلاً {user}', duration: 60 },
      image: current.image || { enabled: false, useDefault: true, backgroundPath: '', welcomeText: 'أهلاً بك' }
    };

    await saveConfig(msg.guild.id, nextConfig);
    return '✅ تم تحديث إعدادات الترحيب والمغادرة بالكامل في قاعدة البيانات!';
  },
};
