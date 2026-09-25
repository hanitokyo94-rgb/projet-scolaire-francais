const { getRepos } = require('../services/db');

module.exports = {
  get_protection: async (msg, p) => {
    const repos = getRepos();
    const config = await repos.protectionRepo.getByGuildId(msg.guild.id);
    if (!config) return '🛡️ لا توجد إعدادات حماية ذكية مسجلة حالياً لهذا السيرفر.';
    return `🛡️ **إعدادات الحماية الذكية الحالية:**\n\`\`\`json\n${JSON.stringify(config, null, 2)}\n\`\`\``;
  },

  save_protection: async (msg, p) => {
    const repos = getRepos();
    const current = (await repos.protectionRepo.getByGuildId(msg.guild.id)) || {};

    const nextConfig = {
      enabled: p.enabled !== undefined ? p.enabled === 'true' : (current.enabled ?? true),
      antiSpam: {
        enabled: p.antiSpamEnabled !== undefined ? p.antiSpamEnabled === 'true' : (current.antiSpam?.enabled ?? false),
        action: p.antiSpamAction || current.antiSpam?.action || 'delete',
        limit: p.antiSpamLimit !== undefined ? parseInt(p.antiSpamLimit) : (current.antiSpam?.limit ?? 5),
        interval: p.antiSpamInterval !== undefined ? parseInt(p.antiSpamInterval) : (current.antiSpam?.interval ?? 5),
        duration: p.antiSpamDuration !== undefined ? parseInt(p.antiSpamDuration) : (current.antiSpam?.duration ?? 60),
      },
      antiLink: {
        enabled: p.antiLinkEnabled !== undefined ? p.antiLinkEnabled === 'true' : (current.antiLink?.enabled ?? false),
        action: p.antiLinkAction || current.antiLink?.action || 'delete',
        limit: p.antiLinkLimit !== undefined ? parseInt(p.antiLinkLimit) : (current.antiLink?.limit ?? 3),
        interval: p.antiLinkInterval !== undefined ? parseInt(p.antiLinkInterval) : (current.antiLink?.interval ?? 10),
      },
      antiNSFW: {
        enabled: p.antiNSFWEnabled !== undefined ? p.antiNSFWEnabled === 'true' : (current.antiNSFW?.enabled ?? false),
        action: p.antiNSFWAction || current.antiNSFW?.action || 'delete',
      },
      antiBot: {
        enabled: p.antiBotEnabled !== undefined ? p.antiBotEnabled === 'true' : (current.antiBot?.enabled ?? false),
        action: p.antiBotAction || current.antiBot?.action || 'ban',
      },
      antiMassMention: {
        enabled: p.antiMassMentionEnabled !== undefined ? p.antiMassMentionEnabled === 'true' : (current.antiMassMention?.enabled ?? false),
        action: p.antiMassMentionAction || current.antiMassMention?.action || 'timeout',
        limit: p.antiMassMentionLimit !== undefined ? parseInt(p.antiMassMentionLimit) : (current.antiMassMention?.limit ?? 5),
        interval: p.antiMassMentionInterval !== undefined ? parseInt(p.antiMassMentionInterval) : (current.antiMassMention?.interval ?? 10),
        duration: p.antiMassMentionDuration !== undefined ? parseInt(p.antiMassMentionDuration) : (current.antiMassMention?.duration ?? 300),
      },
      antiSwear: current.antiSwear || { enabled: true, action: 'delete', sensitivity: 'medium', logMild: true, mildWords: [], profanityWords: [], slurWords: [], whitelistWords: [], disabledDefaultWords: [], words: [] },
      antiWords: current.antiWords || { enabled: false, words: [], action: 'delete' },
      logChannelId: p.logChannelId !== undefined ? p.logChannelId.replace(/[<#>]/g, '') : (current.logChannelId || ''),
      whitelistedRoles: current.whitelistedRoles || [],
      whitelistedUsers: current.whitelistedUsers || [],
      autoRestore: current.autoRestore || { enabled: false, backupTimestamp: 0, restoreChannels: true, restoreRoles: true }
    };

    await repos.protectionRepo.save(msg.guild.id, nextConfig);
    return '✅ تم تحديث إعدادات الحماية الذكية للسيرفر بنجاح ونقلها لقاعدة البيانات!';
  },
};
