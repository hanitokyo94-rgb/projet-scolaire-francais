const { getRepos } = require('../services/db');

module.exports = {
  get_levels: async (msg, p) => {
    const repos = getRepos();
    const settings = await repos.guildSettingsRepo.getByGuildId(msg.guild.id) || {};
    const config = settings.levelSetup;
    if (!config) return '📊 لا توجد إعدادات متطورة لنظام المستويات مسجلة حالياً.';
    return `📊 **إعدادات المستويات الحالية:**\n\`\`\`json\n${JSON.stringify(config, null, 2)}\n\`\`\``;
  },

  save_levels: async (msg, p) => {
    const repos = getRepos();
    const settings = await repos.guildSettingsRepo.getByGuildId(msg.guild.id) || {};
    const current = settings.levelSetup || {};

    const nextConfig = {
      enabled: p.enabled !== undefined ? p.enabled === 'true' : (current.enabled ?? true),
      xpText: {
        min: p.xpTextMin !== undefined ? parseInt(p.xpTextMin) : (current.xpText?.min ?? 5),
        max: p.xpTextMax !== undefined ? parseInt(p.xpTextMax) : (current.xpText?.max ?? 25),
        cooldown: p.xpTextCooldown !== undefined ? parseInt(p.xpTextCooldown) : (current.xpText?.cooldown ?? 60),
      },
      xpVoice: {
        min: p.xpVoiceMin !== undefined ? parseInt(p.xpVoiceMin) : (current.xpVoice?.min ?? 10),
        max: p.xpVoiceMax !== undefined ? parseInt(p.xpVoiceMax) : (current.xpVoice?.max ?? 30),
        cooldown: p.xpVoiceCooldown !== undefined ? parseInt(p.xpVoiceCooldown) : (current.xpVoice?.cooldown ?? 60),
      },
      xpReaction: {
        min: p.xpReactionMin !== undefined ? parseInt(p.xpReactionMin) : (current.xpReaction?.min ?? 3),
        max: p.xpReactionMax !== undefined ? parseInt(p.xpReactionMax) : (current.xpReaction?.max ?? 10),
        cooldown: p.xpReactionCooldown !== undefined ? parseInt(p.xpReactionCooldown) : (current.xpReaction?.cooldown ?? 30),
      },
      notifications: {
        textChannel: p.textChannel !== undefined ? p.textChannel.replace(/[<#>]/g, '') : (current.notifications?.textChannel || ''),
        textType: p.textType || current.notifications?.textType || 'embed',
        textMessage: p.textMessage !== undefined ? p.textMessage : (current.notifications?.textMessage || 'تهانينا {user}! لقد وصلت للمستوى {level} 🎉'),
        voiceChannel: current.notifications?.voiceChannel || '',
        voiceType: current.notifications?.voiceType || 'text',
        voiceMessage: current.notifications?.voiceMessage || '',
        reactionChannel: current.notifications?.reactionChannel || '',
        reactionType: current.notifications?.reactionType || 'text',
        reactionMessage: current.notifications?.reactionMessage || '',
        dmEnabled: p.dmEnabled !== undefined ? p.dmEnabled === 'true' : (current.notifications?.dmEnabled ?? false),
        dmType: current.notifications?.dmType || 'text',
        dmMessage: current.notifications?.dmMessage || '',
      },
      rewardRoles: current.rewardRoles || [],
      exclusions: current.exclusions || { roles: [], channels: [], voiceChannels: [] },
      roleMultipliers: current.roleMultipliers || [],
      channelMultipliers: current.channelMultipliers || [],
    };

    settings.levelSetup = nextConfig;
    await repos.guildSettingsRepo.save(msg.guild.id, settings);
    return '✅ تم تحديث إعدادات المستويات المتطورة في قاعدة البيانات بنجاح!';
  },
};
