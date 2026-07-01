'use strict';

const PRESETS = {
  gaming: {
    locale: "ar",
    timeFormat: "12h",
    dateFormat: "local",
    ignoreBots: true,
    webhookMode: false,
    embedStyle: "modern",
    verbosity: "standard",
    events: {
      memberJoin: true,
      memberLeave: true,
      memberBan: true,
      memberTimeout: true,
      voiceJoin: true,
      voiceLeave: true,
      voiceMove: true,
      voiceStreaming: true,
      automodLog: true,
      messageDelete: false,
      messageEdit: false,
      roleUpdate: false,
      channelUpdate: false,
    }
  },
  community: {
    locale: "ar",
    timeFormat: "12h",
    dateFormat: "local",
    ignoreBots: true,
    webhookMode: true,
    embedStyle: "modern",
    verbosity: "standard",
    events: {
      memberJoin: true,
      memberLeave: true,
      memberBan: true,
      memberUnban: true,
      memberTimeout: true,
      messageDelete: true,
      messageEdit: true,
      messageDeleteBulk: true,
      voiceJoin: true,
      voiceLeave: true,
      voiceMove: true,
      channelCreate: true,
      channelDelete: true,
      roleCreate: true,
      roleDelete: true,
      automodLog: true,
    }
  },
  support: {
    locale: "ar",
    timeFormat: "24h",
    dateFormat: "iso",
    ignoreBots: false,
    webhookMode: false,
    embedStyle: "classic",
    verbosity: "verbose",
    events: {
      memberTimeout: true,
      messageDelete: true,
      messageEdit: true,
      messageDeleteBulk: true,
      channelCreate: true,
      channelDelete: true,
      channelUpdate: true,
      roleCreate: true,
      roleDelete: true,
      roleUpdate: true,
      automodLog: true,
    }
  },
  minimal: {
    locale: "ar",
    timeFormat: "relative",
    dateFormat: "discord",
    ignoreBots: true,
    webhookMode: false,
    embedStyle: "minimal",
    verbosity: "minimal",
    events: {
      memberJoin: true,
      memberLeave: true,
      memberBan: true,
      messageDelete: true,
      messageEdit: true,
    }
  }
};

/**
 * Applies a preset to the base configuration
 */
function applyPreset(baseConfig, presetName) {
  const preset = PRESETS[presetName];
  if (!preset) return baseConfig;

  return {
    ...baseConfig,
    ...preset,
    colors: { ...baseConfig.colors },
    channels: { ...baseConfig.channels },
    ignoredChannels: [...baseConfig.ignoredChannels],
    ignoredRoles: [...baseConfig.ignoredRoles],
    events: { ...baseConfig.events, ...preset.events },
    updatedAt: new Date().toISOString()
  };
}

module.exports = {
  PRESETS,
  applyPreset
};
