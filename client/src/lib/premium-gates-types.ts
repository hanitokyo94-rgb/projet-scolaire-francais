/** Shared type + catalog for Premium Gates (client mirror of the server catalog). */

export type GateMode = "default" | "free" | "pro" | "max";

/**
 * Dashboard event-banner background for a live event (client mirror of the
 * server type): default animated mesh, a ready-made preset template, or an
 * admin-uploaded image / looping video.
 */
export type EventBannerBg =
  | { type: "default" }
  | { type: "preset"; id: string }
  | { type: "media"; url: string; kind: "image" | "video" };

export interface PremiumEvent {
  id: string;
  name: string;
  startAt: string;
  endAt: string;
  scope: { mode: "all" } | { mode: "custom"; pages: string[]; features: string[] };
  enabled: boolean;
  /** Optional custom banner background — falls back to the default mesh. */
  bannerBg?: EventBannerBg;
}

/**
 * Custom badge styling per page — replaces the default "MAX" chip with a
 * user-defined label / emoji / icon / color. Saved alongside the gates config
 * so admins can brand locked pages however they want.
 */
export interface PageBadgeConfig {
  /** Custom text label (e.g. "PRO", "VIP", "MAX UPDATE"). Empty = use tier default. */
  label?: string;
  /** Single emoji or short unicode glyph rendered before the label. */
  emoji?: string;
  /** Show a padlock icon (🔒) instead of the label. */
  lockIcon?: boolean;
  /** Tailwind color hint — purple/amber/emerald/sky/rose. Defaults to purple (MAX). */
  color?: "purple" | "amber" | "emerald" | "sky" | "rose";
  /** Pulse animation on the badge (draws attention). */
  pulse?: boolean;
}

/**
 * Per-page lock state — when a page is "max-locked", non-MAX users see the lock
 * icon in the sidebar and the page is blocked when they click it.
 */
export interface PageLockState {
  /** Page id (matches GATE_PAGES[].id). */
  pageId: string;
  /** When true, sidebar shows a purple lock badge before the page label. */
  locked: boolean;
  /** Custom badge styling — overrides the default "MAX" chip. */
  badge?: PageBadgeConfig;
  /** Custom tooltip / message shown when hovering the lock. */
  hint?: string;
}

export interface PremiumGatesConfig {
  version: 2;
  pages: Record<string, GateMode>;
  features: Record<string, GateMode>;
  limits: Record<string, number>;
  events: PremiumEvent[];
  /**
   * Per-page lock configuration — drives the sidebar lock badge.
   * Added in v2; older configs without this field fall back to the legacy
   * "badge: MAX" + "requiresMax" hard-coded navData behavior.
   */
  locks?: PageLockState[];
  /**
   * Global default badge for any page whose mode is "max" but no explicit
   * lock entry exists. Lets admins rebrand every MAX page at once.
   */
  defaultMaxBadge?: PageBadgeConfig;
}

/** Full inventory sweep of every server-management page — nothing left out. */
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
  { id: "tempvoice",      ar: "الرومات المؤقتة",   en: "Temp Voice" },
  { id: "rollback",       ar: "النسخ الاحتياطي",   en: "Rollback" },
  { id: "permissions",    ar: "إدارة الصلاحيات",   en: "Permissions" },
  { id: "server-setup",   ar: "إعداد السيرفر",     en: "Server Setup" },
  { id: "botprofile",     ar: "ملف البوت",         en: "Bot Profile" },
  { id: "characterai",    ar: "شخصية الذكاء",      en: "AI Character" },
  { id: "adan",           ar: "الأذان",             en: "Adan" },
  { id: "adkar",          ar: "الأذكار",            en: "Adkar" },
  { id: "quran",          ar: "المصحف",             en: "Quran" },
];

export const GATE_FEATURES: { id: string; pageId: string; ar: string; en: string }[] = [
  // welcome — all 6 member-message surfaces
  { id: "welcome.post",             pageId: "welcome",        ar: "ترحيب بوست (رسالة القناة)", en: "Welcome post message" },
  { id: "welcome.image",            pageId: "welcome",        ar: "بطاقة الترحيب المصورة",     en: "Welcome image card" },
  { id: "welcome.image.background", pageId: "welcome",        ar: "خلفية البطاقة المخصصة",     en: "Custom card background" },
  { id: "welcome.goodbye",          pageId: "welcome",        ar: "رسالة المغادرة",            en: "Goodbye message" },
  { id: "welcome.greet",            pageId: "welcome",        ar: "الترحيب المؤقت",            en: "Greet (auto-delete)" },
  { id: "welcome.boost",            pageId: "welcome",        ar: "شكر الداعمين",              en: "Boost thank-you" },
  // notifications
  { id: "notifications.embed",      pageId: "notifications",  ar: "صيغة Embed المخصصة",        en: "Custom embed format" },
  { id: "notifications.roleMentions", pageId: "notifications", ar: "منشن الأدوار في التنبيه",  en: "Role mentions on alerts" },
  // autosystems
  { id: "autosystems.rules",        pageId: "autosystems",    ar: "قواعد إضافية",              en: "Extra rules" },
  { id: "autosystems.replyDm",      pageId: "autosystems",    ar: "الرد على الخاص (DM)",       en: "DM replies" },
  { id: "autosystems.regex",        pageId: "autosystems",    ar: "مطابقة Regex",              en: "Regex matching" },
  // level
  { id: "level.multipliers",        pageId: "level",          ar: "مضاعفات الخبرة",            en: "XP multipliers" },
  { id: "level.voiceXp",            pageId: "level",          ar: "خبرة القنوات الصوتية",      en: "Voice XP" },
  { id: "level.levelupDm",          pageId: "level",          ar: "رسالة الترقية الخاصة",      en: "Level-up DM" },
  // streak
  { id: "streak.vault",             pageId: "streak",         ar: "الخزنة",                    en: "Vault" },
  { id: "streak.decay",             pageId: "streak",         ar: "التلاشي",                   en: "Decay" },
  { id: "streak.gifting",           pageId: "streak",         ar: "الإهداء",                   en: "Gifting" },
  { id: "streak.raffle",            pageId: "streak",         ar: "السحوبات",                  en: "Raffle" },
  { id: "streak.shop",              pageId: "streak",         ar: "المتجر",                    en: "Shop" },
  { id: "streak.squads",            pageId: "streak",         ar: "الفرق",                     en: "Squads" },
  { id: "streak.milestoneRoles",    pageId: "streak",         ar: "أدوار الإنجازات",           en: "Milestone roles" },
  { id: "streak.freezes",           pageId: "streak",         ar: "تجميدات السلسلة",           en: "Streak freezes" },
  { id: "streak.antifarm",          pageId: "streak",         ar: "مكافحة التلاعب",            en: "Anti-farm" },
  { id: "streak.leaderboardPublish", pageId: "streak",        ar: "نشر الصدارة في قناة",       en: "Leaderboard publishing" },
  // suggestions
  { id: "suggestions.autoActions",  pageId: "suggestions",    ar: "أكتشنات تلقائية",           en: "Auto actions" },
  { id: "suggestions.statusColors", pageId: "suggestions",    ar: "ألوان الحالات",             en: "Status colors" },
  { id: "suggestions.anonymous",    pageId: "suggestions",    ar: "الاقتراحات المجهولة",       en: "Anonymous suggestions" },
  { id: "suggestions.threads",      pageId: "suggestions",    ar: "مناقشة بالثريدات",          en: "Discussion threads" },
  { id: "suggestions.templates",    pageId: "suggestions",    ar: "قوالب الحالات",             en: "Status templates" },
  // protection
  { id: "protection.aiNsfw",        pageId: "protection",     ar: "كشف NSFW بالذكاء",          en: "AI NSFW detection" },
  { id: "protection.autoRestore",   pageId: "protection",     ar: "استعادة السيرفر تلقائياً",  en: "Auto-restore" },
  { id: "protection.antiRaid",      pageId: "protection",     ar: "الحماية من الغزو",          en: "Anti-raid" },
  { id: "protection.antiNuke",      pageId: "protection",     ar: "حماية القنوات والرتب",      en: "Anti-nuke guards" },
  // autorole
  { id: "autorole.restore",         pageId: "autorole",       ar: "استعادة الأدوار عند العودة", en: "Restore roles on rejoin" },
  // custom-actions
  { id: "custom-actions.roleActions", pageId: "custom-actions", ar: "أكشنات إعطاء الرتب",     en: "Role actions" },
  // scheduler
  { id: "scheduler.agentTasks",     pageId: "scheduler",      ar: "مهام الوكيل الذكي",         en: "AI agent tasks" },
  { id: "scheduler.cron",           pageId: "scheduler",      ar: "كرون مخصص",                 en: "Custom cron" },
  // customize-msg
  { id: "customize-msg.dm",         pageId: "customize-msg",  ar: "قوالب DM الإدارية",         en: "Moderation DM templates" },
  { id: "customize-msg.verify",     pageId: "customize-msg",  ar: "نظام التفعيل",              en: "Verification panel" },
  // commands
  { id: "commands.cooldown",        pageId: "commands",       ar: "كولداون مخصص للأمر",        en: "Per-command cooldown" },
  { id: "commands.autoDelete",      pageId: "commands",       ar: "الحذف التلقائي للرسائل",    en: "Auto-delete messages" },
  // tickets
  { id: "tickets.customization",    pageId: "tickets",        ar: "تخصيص الأزرار والقائمة",    en: "Buttons & menu customization" },
  { id: "tickets.points",           pageId: "tickets",        ar: "نظام نقاط الدعم",           en: "Support points" },
  { id: "tickets.feedback",         pageId: "tickets",        ar: "قناة التقييم",              en: "Feedback channel" },
  { id: "tickets.supportHours",     pageId: "tickets",        ar: "ساعات الدعم",               en: "Support hours" },
  // colors
  { id: "colors.onJoin",            pageId: "colors",         ar: "رتب عند الدخول",            en: "On-join roles" },
  { id: "colors.palette",           pageId: "colors",         ar: "لوحة الألوان",              en: "Palette" },
  { id: "colors.cleanup",           pageId: "colors",         ar: "التنظيف التلقائي",          en: "Cleanup" },
  { id: "colors.image",             pageId: "colors",         ar: "اللوحة المصورة",            en: "Color image header" },
  // logs
  { id: "logs.advancedMapping",     pageId: "logs",           ar: "تخصيص القنوات المتقدم",     en: "Advanced channel mapping" },
  { id: "logs.presets",             pageId: "logs",           ar: "الإعدادات الجاهزة",         en: "Presets" },
  // applications
  { id: "applications.staffVoting", pageId: "applications",   ar: "تصويت الإدارة",             en: "Staff voting" },
  { id: "applications.autoDeny",    pageId: "applications",   ar: "رفض تلقائي",                en: "Auto deny" },
  { id: "applications.overflow",    pageId: "applications",   ar: "تجاوز الحد",                en: "Overflow" },
  { id: "applications.templates",   pageId: "applications",   ar: "القوالب الجاهزة",           en: "QuickStart templates" },
  { id: "applications.analytics",   pageId: "applications",   ar: "التحليلات المتقدمة",        en: "Advanced analytics" },
  // tempvoice
  { id: "tempvoice.panel",          pageId: "tempvoice",      ar: "لوحة التحكم المخصصة",       en: "Custom control panel" },
  // rollback
  { id: "rollback.restore",         pageId: "rollback",       ar: "استعادة السيرفر",           en: "Server restore" },
  { id: "rollback.import",          pageId: "rollback",       ar: "استيراد نسخة",              en: "Import backup" },
  // permissions
  { id: "permissions.roles",        pageId: "permissions",    ar: "أدوار لوحة مخصصة",          en: "Custom dashboard roles" },
  // server-setup
  { id: "serversetup.modelTier",    pageId: "server-setup",   ar: "مستوى الذكاء المتقدم",      en: "Advanced model tier" },
  { id: "serversetup.dataTransfer", pageId: "server-setup",   ar: "نقل بيانات السيرفر",        en: "Server data transfer" },
  // MAX pages (registered so events/admins can free them too)
  { id: "botprofile.page",          pageId: "botprofile",     ar: "تخصيص ملف البوت",           en: "Bot profile customization" },
  { id: "characterai.page",         pageId: "characterai",    ar: "شخصية الذكاء",              en: "AI character" },
  // Islamic features
  { id: "adan.azanNotifications",   pageId: "adan",          ar: "تنبيهات الأذان التلقائية",  en: "Automatic Adan notifications" },
  { id: "adan.prayerTimeRoles",     pageId: "adan",          ar: "أدوار أوقات الصلاة",        en: "Prayer-time roles" },
  { id: "adan.customAzanAudio",    pageId: "adan",          ar: "صوت أذان مخصص",              en: "Custom Adan audio" },
  { id: "adkar.autoPost",           pageId: "adkar",         ar: "نشر تلقائي للأذكار",         en: "Auto-post Adkar" },
  { id: "adkar.customAdkar",        pageId: "adkar",         ar: "أذكار مخصصة",                en: "Custom Adkar" },
  { id: "adkar.dmReminders",        pageId: "adkar",         ar: "تذكير خاص بالأذكار",         en: "DM Adkar reminders" },
  { id: "quran.reciterChoice",      pageId: "quran",         ar: "اختيار القارئ",              en: "Reciter selection" },
  { id: "quran.tafsir",             pageId: "quran",         ar: "التفسير",                    en: "Tafsir (interpretation)" },
  { id: "quran.multipleReaders",    pageId: "quran",         ar: "قُرّاء متعددون",              en: "Multiple reciters" },
];

export const GATE_LIMITS: { key: string; pageId: string; ar: string; en: string; builtin: number }[] = [
  { key: "notifications.tracks", pageId: "notifications",   ar: "قنوات التتبع لكل منصة",   en: "Tracked channels per platform", builtin: 2 },
  { key: "autosystems.rules", pageId: "autosystems",       ar: "قواعد لكل نظام",          en: "Rules per system",              builtin: 2 },
  { key: "level.rewardRoles", pageId: "level",       ar: "أدوار المكافأة",          en: "Reward roles",                  builtin: 2 },
  { key: "autorole.inviteRules", pageId: "autorole",    ar: "قواعد الأدوار بالدعوات",  en: "Invite-based role rules",       builtin: 1 },
  { key: "custom-actions.panels", pageId: "custom-actions",   ar: "لوحات الأكشنات المخصصة",  en: "Custom Actions panels",         builtin: 3 },
  { key: "scheduler.tasks", pageId: "scheduler",         ar: "المهام المجدولة",         en: "Scheduled tasks",               builtin: 2 },
  { key: "tickets.panels", pageId: "tickets",          ar: "لوحات التذاكر",           en: "Ticket panels",                 builtin: 1 },
  { key: "applications.panels", pageId: "applications",     ar: "لوحات الطلبات",           en: "Application panels",            builtin: 2 },
  { key: "applications.buttons", pageId: "applications",    ar: "أزرار التقديم",           en: "Application buttons",           builtin: 5 },
  { key: "rollback.backups", pageId: "rollback",        ar: "النسخ الاحتياطية",        en: "Server backups",                builtin: 3 },
];

export const EMPTY_GATES_CONFIG: PremiumGatesConfig = {
  version: 2,
  pages: {},
  features: {},
  limits: {},
  events: [],
  locks: [],
  defaultMaxBadge: { label: "MAX", color: "purple", lockIcon: false, pulse: false },
};

/**
 * Resolve the effective badge for a page — merges per-page lock config with
 * the global defaultMaxBadge. Used by both the sidebar renderer and the
 * premium-gates admin tab preview.
 */
export function resolvePageBadge(
  pageId: string,
  cfg: PremiumGatesConfig | undefined | null,
  mode: GateMode,
): PageBadgeConfig | null {
  if (!cfg) return null;
  // Only pages with mode === "max" get a badge by default
  const effectiveMode = cfg.pages[pageId] ?? mode;
  if (effectiveMode !== "max") return null;

  // Look for an explicit per-page lock entry
  const lockEntry = cfg.locks?.find((l) => l.pageId === pageId);
  if (lockEntry?.badge) return { ...cfg.defaultMaxBadge, ...lockEntry.badge };
  if (lockEntry?.locked === false) return null;

  // Fall back to the global default
  return cfg.defaultMaxBadge ?? null;
}

/**
 * Is a given page locked for non-MAX users? Resolves the lock state from the
 * gates config + the page mode. Pages with `pages[pageId] === "free"` are
 * always unlocked (admin freed them).
 */
export function isPageLocked(
  pageId: string,
  cfg: PremiumGatesConfig | undefined | null,
): boolean {
  if (!cfg) return false;
  // Explicit lock entry overrides everything
  const lockEntry = cfg.locks?.find((l) => l.pageId === pageId);
  if (lockEntry) return lockEntry.locked;
  // Else: locked when page mode === "max" (and not freed by admin/event)
  const mode = cfg.pages[pageId];
  if (mode === "free") return false;
  return mode === "max";
}

/** Badge color → tailwind classes (purple is the MAX default — true violet, not pink). */
export const BADGE_COLORS: Record<NonNullable<PageBadgeConfig["color"]>, { bg: string; text: string; border: string; ring: string; dot: string }> = {
  purple: {
    bg: "bg-violet-500/15",
    text: "text-violet-400",
    border: "border-violet-500/40",
    ring: "ring-violet-500/30",
    dot: "bg-violet-400",
  },
  amber: {
    bg: "bg-amber-500/15",
    text: "text-amber-400",
    border: "border-amber-500/40",
    ring: "ring-amber-500/30",
    dot: "bg-amber-400",
  },
  emerald: {
    bg: "bg-emerald-500/15",
    text: "text-emerald-400",
    border: "border-emerald-500/40",
    ring: "ring-emerald-500/30",
    dot: "bg-emerald-400",
  },
  sky: {
    bg: "bg-sky-500/15",
    text: "text-sky-400",
    border: "border-sky-500/40",
    ring: "ring-sky-500/30",
    dot: "bg-sky-400",
  },
  rose: {
    bg: "bg-rose-500/15",
    text: "text-rose-400",
    border: "border-rose-500/40",
    ring: "ring-rose-500/30",
    dot: "bg-rose-400",
  },
};
