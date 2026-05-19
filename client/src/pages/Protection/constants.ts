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

export const DEFAULT_SETTINGS = {
  enabled: false,
  antiSpam: { enabled: true, limit: 5, action: "timeout" },
  antiLink: { enabled: true, action: "delete" },
  antiWords: { enabled: true, words: [], action: "delete" },
  antiSwear: { enabled: true, words: ["كلمة1", "كلمة2"], action: "delete" },
  antiRaid: { enabled: true, minAccountAgeDays: 7, action: "kick" },
  antiBot: { enabled: true, action: "kick" },
  antiMassMention: { enabled: true, limit: 5, action: "timeout" },
  antiChannelCreate: { enabled: true, limit: 3, action: "kick" },
  antiChannelDelete: { enabled: true, limit: 2, action: "ban" },
  antiRoleCreate: { enabled: true, limit: 3, action: "kick" },
  antiRoleDelete: { enabled: true, limit: 2, action: "ban" },
  antiNSFW: { enabled: false, action: "delete" },
  whitelistedRoles: [] as string[],
  whitelistedUsers: [] as string[],
  autoRestore: {
    enabled: false,
    backupTimestamp: null as string | null,
    restoreChannels: true,
    restoreRoles: true,
  },
  logChannelId: null as string | null,
};
