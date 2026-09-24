// Default Server/Discord Logs configuration — shared by server, bot, and dashboard

export interface LogsConfig {
  version: number;
  enabled: boolean;
  locale: "ar" | "en" | "fr";
  timeFormat: "12h" | "24h" | "relative";
  dateFormat: "iso" | "discord" | "local";

  // Ignore lists
  ignoredChannels: string[];  // Array of channel IDs
  ignoredRoles: string[];     // Array of role IDs
  ignoreBots: boolean;        // Ignore bot-triggered actions or actions targetting bots

  // Dispatch Settings
  webhookMode: boolean;       // If true, logs will use Discord Webhooks (fast and custom avatars)
  embedStyle: "modern" | "compact" | "classic" | "minimal";
  verbosity: "minimal" | "standard" | "verbose";

  colors: {
    join: string;
    leave: string;
    delete: string;
    update: string;
    ban: string;
    automod: string;
  };

  channels: {
    members: string | null;       // Join/Leave, Nickname/Avatar/Role changes, Ban/Unban
    messages: string | null;      // Deletes, Edits, Bulk Deletes, attachments, stickers
    voice: string | null;         // VC Joins/Moves/Leaves, Streams, Mute/Deafen
    server: string | null;        // Channels, Roles, Emoji changes, Invites
    automod: string | null;       // AutoMod keywords blocks, Webhooks, timeouts
    [key: string]: string | null; // Detailed event channel overrides
  };

  events: Record<string, boolean>;
  showAdvancedChannels?: boolean;
  updatedAt?: string;
}

export function defaultLogsConfig(): LogsConfig {
  return {
    version: 1,
    enabled: false,
    locale: "ar",
    timeFormat: "12h",
    dateFormat: "local",
    showAdvancedChannels: false,
    ignoredChannels: [],
    ignoredRoles: [],
    ignoreBots: true,
    webhookMode: false,
    embedStyle: "modern",
    verbosity: "standard",
    colors: {
      join: "#2ECC71",
      leave: "#95A5A6",
      delete: "#E74C3C",
      update: "#E67E22",
      ban: "#9B59B6",
      automod: "#E74C3C"
    },
    channels: {
      members: null,
      messages: null,
      voice: null,
      server: null,
      automod: null,
    },
    events: {
      memberJoin: true,
      memberLeave: true,
      memberUpdate: true,
      memberBan: true,
      memberUnban: true,
      memberTimeout: true,
      memberBoost: true,
      avatarChange: true,
      messageDelete: true,
      messageEdit: true,
      messageDeleteBulk: true,
      attachmentLog: true,
      voiceJoin: true,
      voiceLeave: true,
      voiceMove: true,
      voiceMuteDeafen: true,
      voiceStreaming: true,
      channelCreate: true,
      channelDelete: true,
      channelUpdate: true,
      roleCreate: true,
      roleDelete: true,
      roleUpdate: true,
      emojiUpdate: true,
      inviteLog: true,
      webhookLog: true,
      guildUpdate: true,
      automodLog: true,
      applicationLog: true,
    }
  };
}

export function mergeLogsConfig(stored: unknown): LogsConfig {
  const base = defaultLogsConfig();
  if (!stored || typeof stored !== "object") return base;
  const s = stored as Record<string, any>;

  return {
    ...base,
    ...s,
    colors: { ...base.colors, ...(s.colors || {}) },
    channels: { ...base.channels, ...(s.channels || {}) },
    events: { ...base.events, ...(s.events || {}) },
    ignoredChannels: Array.isArray(s.ignoredChannels) ? s.ignoredChannels : [],
    ignoredRoles: Array.isArray(s.ignoredRoles) ? s.ignoredRoles : [],
  };
}
