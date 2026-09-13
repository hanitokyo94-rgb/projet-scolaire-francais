/** Shared type + catalog for Premium Gates (client mirror of the server catalog). */

export type GateMode = "default" | "free" | "pro" | "max";

export interface PremiumEvent {
  id: string;
  name: string;
  startAt: string;
  endAt: string;
  scope: { mode: "all" } | { mode: "custom"; pages: string[]; features: string[] };
  enabled: boolean;
}

export interface PremiumGatesConfig {
  version: 1;
  pages: Record<string, GateMode>;
  features: Record<string, GateMode>;
  limits: Record<string, number>;
  events: PremiumEvent[];
}

export const GATE_PAGES: { id: string; ar: string; en: string }[] = [
  { id: "welcome",        ar: "الترحيب",           en: "Welcome" },
  { id: "notifications",  ar: "الإشعارات",         en: "Notifications" },
  { id: "autosystems",    ar: "الأنظمة التلقائية", en: "Auto Systems" },
  { id: "level",          ar: "مستوى السيرفر",     en: "Server Level" },
  { id: "streak",         ar: "الستريك",           en: "Streak" },
  { id: "suggestions",    ar: "الاقتراحات",        en: "Suggestions" },
  { id: "protection",     ar: "الحماية",           en: "Protection" },
  { id: "autorole",       ar: "الرتب التلقائية",   en: "Auto Role" },
  { id: "custom-actions", ar: "الأكشنات المخصصة",  en: "Custom Actions" },
  { id: "scheduler",      ar: "المجدول",           en: "Scheduler" },
  { id: "customize-msg",  ar: "الرسائل المخصصة",   en: "Customize Msg" },
  { id: "commands",       ar: "إدارة الأوامر",     en: "Commands" },
  { id: "tickets",        ar: "التذاكر",           en: "Tickets" },
  { id: "colors",         ar: "ألوان الرتب",       en: "Color Roles" },
  { id: "logs",           ar: "سجلات السيرفر",     en: "Server Logs" },
  { id: "applications",   ar: "الطلبات",           en: "Applications" },
  { id: "botprofile",     ar: "ملف البوت",         en: "Bot Profile" },
  { id: "characterai",    ar: "شخصية الذكاء",      en: "AI Character" },
];

export const GATE_FEATURES: { id: string; pageId: string; ar: string; en: string }[] = [
  { id: "welcome.post",             pageId: "welcome",        ar: "ترحيب بوست (رسالة القناة)", en: "Welcome post message" },
  { id: "notifications.embed",      pageId: "notifications",  ar: "صيغة Embed المخصصة",        en: "Custom embed format" },
  { id: "autosystems.rules",        pageId: "autosystems",    ar: "قواعد إضافية",              en: "Extra rules" },
  { id: "level.multipliers",        pageId: "level",          ar: "مضاعفات الخبرة",            en: "XP multipliers" },
  { id: "streak.vault",             pageId: "streak",         ar: "الخزنة",                    en: "Vault" },
  { id: "streak.decay",             pageId: "streak",         ar: "التلاشي",                   en: "Decay" },
  { id: "streak.gifting",           pageId: "streak",         ar: "الإهداء",                   en: "Gifting" },
  { id: "streak.raffle",            pageId: "streak",         ar: "السحوبات",                  en: "Raffle" },
  { id: "streak.shop",              pageId: "streak",         ar: "المتجر",                    en: "Shop" },
  { id: "streak.squads",            pageId: "streak",         ar: "الفرق",                     en: "Squads" },
  { id: "suggestions.autoActions",  pageId: "suggestions",    ar: "أكتشنات تلقائية",           en: "Auto actions" },
  { id: "suggestions.statusColors", pageId: "suggestions",    ar: "ألوان الحالات",             en: "Status colors" },
  { id: "protection.aiNsfw",        pageId: "protection",     ar: "كشف NSFW بالذكاء",          en: "AI NSFW detection" },
  { id: "protection.autoRestore",   pageId: "protection",     ar: "استعادة السيرفر تلقائياً",  en: "Auto-restore" },
  { id: "customize-msg.dm",         pageId: "customize-msg",  ar: "قوالب DM الإدارية",         en: "Moderation DM templates" },
  { id: "commands.cooldown",        pageId: "commands",       ar: "كولداون مخصص للأمر",        en: "Per-command cooldown" },
  { id: "tickets.customization",    pageId: "tickets",        ar: "تخصيص الأزرار والقائمة",    en: "Buttons & menu customization" },
  { id: "colors.onJoin",            pageId: "colors",         ar: "رتب عند الدخول",            en: "On-join roles" },
  { id: "colors.palette",           pageId: "colors",         ar: "لوحة الألوان",              en: "Palette" },
  { id: "colors.cleanup",           pageId: "colors",         ar: "التنظيف التلقائي",          en: "Cleanup" },
  { id: "logs.advancedMapping",     pageId: "logs",           ar: "تخصيص القنوات المتقدم",     en: "Advanced channel mapping" },
  { id: "applications.staffVoting", pageId: "applications",   ar: "تصويت الإدارة",             en: "Staff voting" },
  { id: "applications.autoDeny",    pageId: "applications",   ar: "رفض تلقائي",                en: "Auto deny" },
  { id: "applications.overflow",    pageId: "applications",   ar: "تجاوز الحد",                en: "Overflow" },
];

export const GATE_LIMITS: { key: string; ar: string; en: string; builtin: number }[] = [
  { key: "notifications.tracks",   ar: "قنوات التتبع لكل منصة",   en: "Tracked channels per platform", builtin: 2 },
  { key: "autosystems.rules",       ar: "قواعد لكل نظام",          en: "Rules per system",              builtin: 2 },
  { key: "level.rewardRoles",       ar: "أدوار المكافأة",          en: "Reward roles",                  builtin: 2 },
  { key: "autorole.inviteRules",    ar: "قواعد الأدوار بالدعوات",  en: "Invite-based role rules",       builtin: 1 },
  { key: "custom-actions.panels",   ar: "لوحات الأكشنات المخصصة",  en: "Custom Actions panels",         builtin: 3 },
  { key: "scheduler.tasks",         ar: "المهام المجدولة",         en: "Scheduled tasks",               builtin: 2 },
];

export const EMPTY_GATES_CONFIG: PremiumGatesConfig = {
  version: 1,
  pages: {},
  features: {},
  limits: {},
  events: [],
};
