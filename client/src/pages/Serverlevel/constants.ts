export const TABS = [
  { id: "main",       label: "الرئيسية",        labelEn: "Main Settings" },
  { id: "xp",         label: "إعدادات XP",       labelEn: "XP Configuration" },
  { id: "rewards",    label: "أدوار المكافأة",   labelEn: "Reward Roles" },
  { id: "messages",   label: "رسائل الترقية",    labelEn: "Level-Up Messages" },
  { id: "exclusions", label: "الاستثناءات",       labelEn: "XP Exclusions" },
  { id: "multipliers",label: "المضاعفات",          labelEn: "Multipliers" },
];

export type ServerLevelConfig = typeof DEFAULT_SETTINGS;

export const DEFAULT_SETTINGS = {
  enabled: false,
  xpText:     { min: 5,  max: 45, cooldown: 240 },
  xpVoice:    { min: 2,  max: 15, cooldown: 60  },
  xpReaction: { min: 1,  max: 5,  cooldown: 60  },
  notifications: {
    textChannel: "", textType: "text",
    textMessage: "مبروك [User]! وصلت للمستوى [Level]! 🎉",
    voiceChannel: "", voiceType: "text",
    voiceMessage: "[User] وصل للمستوى الصوتي [Level]! 🎙️",
    reactionChannel: "", reactionType: "text",
    reactionMessage: "[User] وصل للمستوى [Level] عن طريق التفاعلات! ❤️",
    dmEnabled: false,
    dmType: "text",
    dmMessage: "أهلاً [User]! وصلت للمستوى [Level] وحصلت على رتبة [Role]! 🏆",
  },
  rewardRoles: [] as any[],
  exclusions: { roles: [] as string[], channels: [] as string[], voiceChannels: [] as string[] },
  roleMultipliers: [] as any[],
  channelMultipliers: [] as any[],
};

export function uid() { return Math.random().toString(36).slice(2, 9); }

export function normalizeServerLevel(raw: Partial<ServerLevelConfig> | null | undefined): ServerLevelConfig {
  const r = raw ?? {};
  return {
    ...DEFAULT_SETTINGS,
    ...r,
    notifications: { ...DEFAULT_SETTINGS.notifications, ...(r.notifications ?? {}) },
    exclusions: { ...DEFAULT_SETTINGS.exclusions, ...(r.exclusions ?? {}) },
    rewardRoles: r.rewardRoles ?? [],
    roleMultipliers: r.roleMultipliers ?? [],
    channelMultipliers: r.channelMultipliers ?? [],
  };
}
