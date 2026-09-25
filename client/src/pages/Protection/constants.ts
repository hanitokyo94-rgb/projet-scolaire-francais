export const RULES = [
  { id: 'antiSpam', title: 'حماية من السبام', desc: 'تحديد عدد الرسائل المسموحة' },
  { id: 'antiLink', title: 'منع الروابط', desc: 'حذف الرسائل التي تحتوي على روابط' },
  { id: 'antiSwear', title: 'حماية من السب', desc: 'اكتشاف الكلمات البذيئة والسب' },
  { id: 'antiRaid', title: 'حماية من الغزو (Anti-Raid)', desc: 'منع الحسابات الجديدة والمشبوهة' },
  { id: 'antiBot', title: 'حماية من البوتات', desc: 'طرد البوتات غير الموثوقة' },
  { id: 'antiMassMention', title: 'منع المنشن الجماعي', desc: 'الحد من التذكيرات الجماعية المزعجة' },
  { id: 'antiChannelCreate', title: 'إنشاء القنوات', desc: 'الحد من إنشاء القنوات المتكرر' },
  { id: 'antiChannelDelete', title: 'حذف القنوات', desc: 'منع حذف القنوات بشكل جماعي' },
  { id: 'antiRoleDelete', title: 'حذف الرتب', desc: 'حماية الرتب من الحذف العشوائي' },
  { id: 'antiNSFW', title: 'حماية من المحتوى الإباحي (NSFW)', desc: 'كشف الصور +18 والدم والمحتوى الصريح باستخدام الذكاء الاصطناعي' },
];

export const ACTION_LABELS: Record<string, string> = {
  delete: "حذف فقط",
  warn: "تحذير",
  timeout: "إسكات (Timeout)",
  kick: "طرد",
  ban: "باند",
};

export type SensitivityLevel = "low" | "medium" | "high";
export type WordSeverity = "mild" | "profanity" | "slur";

export interface AntiSwearConfig {
  enabled: boolean;
  action: string;
  sensitivity: SensitivityLevel;
  logMild: boolean;
  mildWords: string[];
  profanityWords: string[];
  slurWords: string[];
  whitelistWords: string[];
  disabledDefaultWords: string[];
  words: string[];
}

export interface ProtectionConfig {
  activated: boolean;
  enabled: boolean;
  antiSpam: { enabled: boolean; limit: number; action: string };
  antiLink: { enabled: boolean; action: string };
  antiWords: { enabled: boolean; words: string[]; action: string };
  antiSwear: AntiSwearConfig;
  antiRaid: { enabled: boolean; minAccountAgeDays: number; action: string };
  antiBot: { enabled: boolean; action: string };
  antiMassMention: { enabled: boolean; limit: number; action: string };
  antiChannelCreate: { enabled: boolean; limit: number; action: string };
  antiChannelDelete: { enabled: boolean; limit: number; action: string };
  antiRoleCreate: { enabled: boolean; limit: number; action: string };
  antiRoleDelete: { enabled: boolean; limit: number; action: string };
  antiNSFW: { enabled: boolean; action: string };
  whitelistedRoles: string[];
  whitelistedUsers: string[];
  autoRestore: {
    enabled: boolean;
    backupTimestamp: string | null;
    restoreChannels: boolean;
    restoreRoles: boolean;
  };
  logChannelId: string | null;
}

export const DEFAULT_SETTINGS: ProtectionConfig = {
  activated: false,
  enabled: false,
  antiSpam: { enabled: true, limit: 5, action: "timeout" },
  antiLink: { enabled: true, action: "delete" },
  antiWords: { enabled: true, words: [], action: "delete" },
  antiSwear: {
    enabled: true,
    action: "delete",
    sensitivity: "medium",
    logMild: true,
    mildWords: [],
    profanityWords: [],
    slurWords: [],
    whitelistWords: [],
    disabledDefaultWords: [],
    words: [],
  },
  antiRaid: { enabled: true, minAccountAgeDays: 7, action: "kick" },
  antiBot: { enabled: true, action: "kick" },
  antiMassMention: { enabled: true, limit: 5, action: "timeout" },
  antiChannelCreate: { enabled: true, limit: 3, action: "kick" },
  antiChannelDelete: { enabled: true, limit: 2, action: "ban" },
  antiRoleCreate: { enabled: true, limit: 3, action: "kick" },
  antiRoleDelete: { enabled: true, limit: 2, action: "ban" },
  antiNSFW: { enabled: false, action: "delete" },
  whitelistedRoles: [],
  whitelistedUsers: [],
  autoRestore: {
    enabled: false,
    backupTimestamp: null,
    restoreChannels: true,
    restoreRoles: true,
  },
  logChannelId: null,
};

export function normalizeProtection(raw: Partial<ProtectionConfig> | null | undefined): ProtectionConfig {
  const r = raw ?? {};
  const rawAntiSwear = (r.antiSwear ?? {}) as Partial<AntiSwearConfig>;
  return {
    ...DEFAULT_SETTINGS,
    ...r,
    antiSpam: { ...DEFAULT_SETTINGS.antiSpam, ...(r.antiSpam ?? {}) },
    antiLink: { ...DEFAULT_SETTINGS.antiLink, ...(r.antiLink ?? {}) },
    antiWords: { ...DEFAULT_SETTINGS.antiWords, ...(r.antiWords ?? {}) },
    antiSwear: {
      ...DEFAULT_SETTINGS.antiSwear,
      ...rawAntiSwear,
      sensitivity: rawAntiSwear.sensitivity || "medium",
      logMild: rawAntiSwear.logMild !== false,
      mildWords: Array.isArray(rawAntiSwear.mildWords) ? rawAntiSwear.mildWords : [],
      profanityWords: Array.isArray(rawAntiSwear.profanityWords) ? rawAntiSwear.profanityWords : [],
      slurWords: Array.isArray(rawAntiSwear.slurWords) ? rawAntiSwear.slurWords : [],
      whitelistWords: Array.isArray(rawAntiSwear.whitelistWords) ? rawAntiSwear.whitelistWords : [],
      disabledDefaultWords: Array.isArray(rawAntiSwear.disabledDefaultWords) ? rawAntiSwear.disabledDefaultWords : [],
      words: Array.isArray(rawAntiSwear.words) ? rawAntiSwear.words : [],
    },
    antiRaid: { ...DEFAULT_SETTINGS.antiRaid, ...(r.antiRaid ?? {}) },
    antiBot: { ...DEFAULT_SETTINGS.antiBot, ...(r.antiBot ?? {}) },
    antiMassMention: { ...DEFAULT_SETTINGS.antiMassMention, ...(r.antiMassMention ?? {}) },
    antiChannelCreate: { ...DEFAULT_SETTINGS.antiChannelCreate, ...(r.antiChannelCreate ?? {}) },
    antiChannelDelete: { ...DEFAULT_SETTINGS.antiChannelDelete, ...(r.antiChannelDelete ?? {}) },
    antiRoleCreate: { ...DEFAULT_SETTINGS.antiRoleCreate, ...(r.antiRoleCreate ?? {}) },
    antiRoleDelete: { ...DEFAULT_SETTINGS.antiRoleDelete, ...(r.antiRoleDelete ?? {}) },
    antiNSFW: { ...DEFAULT_SETTINGS.antiNSFW, ...(r.antiNSFW ?? {}) },
    whitelistedRoles: r.whitelistedRoles ?? [],
    whitelistedUsers: r.whitelistedUsers ?? [],
    autoRestore: { ...DEFAULT_SETTINGS.autoRestore, ...(r.autoRestore ?? {}) },
  };
}
