import { pgJsonDocuments } from "../db/postgres/repos/pg-json-document.repo.js";
import { cacheGet, cacheDel } from "../../shared/redis/cache.js";
import { AdminPanelService } from "./admin-panel.service.js";

/**
 * Premium Gates — single source of truth for which dashboard pages,
 * features and free-tier limits are paid vs free, plus time-boxed events
 * (e.g. Drox anniversary) that temporarily unlock things for everyone.
 *
 * Storage: one JSON document (namespace "premium_gates", key "global").
 * Cached in Redis (60s) and invalidated on every admin save.
 */

export type GateMode = "default" | "free" | "pro" | "max";

/** Custom badge styling per page (client mirror: premium-gates-types.ts). */
export interface PageBadgeConfig {
  label?: string;
  emoji?: string;
  lockIcon?: boolean;
  color?: "purple" | "amber" | "emerald" | "sky" | "rose";
  pulse?: boolean;
}

/** Per-page lock entry — reinforces/hides the sidebar lock badge for a page. */
export interface PageLockState {
  pageId: string;
  locked: boolean;
  badge?: PageBadgeConfig;
  hint?: string;
}

/**
 * Dashboard event-banner background — the animated promo surface users see
 * on /dashboard while the event is live.
 *  - "default": built-in animated blue mesh gradient
 *  - "preset":  one of the ready-made animated templates (shadergradient-style)
 *  - "media":   admin-uploaded image (png/jpg/webp/gif) or looping video (mp4/webm)
 */
export type EventBannerBg =
  | { type: "default" }
  | { type: "preset"; id: string }
  | { type: "media"; url: string; kind: "image" | "video" };

export interface PremiumEvent {
  id: string;
  name: string;
  /** ISO timestamps — the window is inclusive. */
  startAt: string;
  endAt: string;
  /** "all" unlocks every page+feature; "custom" unlocks only the listed ids. */
  scope: { mode: "all" } | { mode: "custom"; pages: string[]; features: string[] };
  enabled: boolean;
  /** Optional custom banner background — falls back to the default mesh. */
  bannerBg?: EventBannerBg;
}

export interface PremiumGatesConfig {
  version: 1;
  /** pageId → mode. "default" = built-in behaviour (PRO gates). */
  pages: Record<string, GateMode>;
  /** featureId → mode ("default" = built-in). */
  features: Record<string, GateMode>;
  /** limitKey → free-tier max (-1 = unlimited for free users too). */
  limits: Record<string, number>;
  events: PremiumEvent[];
  /** Per-page lock config — drives the sidebar lock badge (v2). */
  locks?: PageLockState[];
  /** Global default badge for MAX pages (v2). */
  defaultMaxBadge?: PageBadgeConfig;
}

export interface EffectiveGates {
  pages: Record<string, GateMode>;
  features: Record<string, GateMode>;
  limits: Record<string, number>;
  activeEvent: { id: string; name: string; startAt: string; endAt: string; bannerBg?: EventBannerBg } | null;
  /** Per-page lock config — drives the sidebar lock badge (v2). */
  locks?: PageLockState[];
  /** Global default badge for MAX pages (v2). */
  defaultMaxBadge?: PageBadgeConfig;
}

/** ── Catalog: every gateable page / feature / limit, with admin-facing labels ──
 *  Full inventory sweep of every server-management page — nothing left out.
 */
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
];

/** Sidebar lock ids beyond GATE_PAGES — admin-tab child entries (welcome tabs,
 *  tickets tabs, suggestions tabs, applications tabs). Locks saved with these
 *  ids drive the sidebar badge for the matching ?tab= URL. Must mirror the
 *  REAL nav tabs: suggestion?tab=overview, tickets?tab=overview,
 *  applications?tab=submissions|analytics. */
export const LOCK_CHILD_IDS = new Set<string>([
  "welcome.image", "welcome.goodbye", "welcome.greet", "welcome.boost",
  "suggestions.overview", "suggestions.settings",
  "tickets.overview",
  "applications.submissions", "applications.analytics",
]);

function isLockablePageId(id: unknown): id is string {
  return typeof id === "string" && (GATE_PAGES.some((p) => p.id === id) || LOCK_CHILD_IDS.has(id));
}

const BADGE_COLORS = new Set(["purple", "amber", "emerald", "sky", "rose"]);

function sanitizeBadge(raw: unknown): PageBadgeConfig | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const b = raw as Partial<PageBadgeConfig>;
  const out: PageBadgeConfig = {};
  if (typeof b.label === "string" && b.label.trim()) out.label = b.label.trim().slice(0, 24);
  if (typeof b.emoji === "string" && b.emoji.trim()) out.emoji = b.emoji.trim().slice(0, 8);
  if (b.lockIcon === true) out.lockIcon = true;
  if (typeof b.color === "string" && BADGE_COLORS.has(b.color)) out.color = b.color as PageBadgeConfig["color"];
  if (b.pulse === true) out.pulse = true;
  return Object.keys(out).length > 0 ? out : undefined;
}

function sanitizeLocks(raw: unknown): PageLockState[] {
  if (!Array.isArray(raw)) return [];
  const out: PageLockState[] = [];
  const seen = new Set<string>();
  for (const l of raw as PageLockState[]) {
    if (!l || typeof l !== "object") continue;
    if (!isLockablePageId(l.pageId) || seen.has(l.pageId)) continue;
    seen.add(l.pageId);
    const entry: PageLockState = { pageId: l.pageId, locked: l.locked === true };
    const badge = sanitizeBadge(l.badge);
    if (badge) entry.badge = badge;
    if (typeof l.hint === "string" && l.hint.trim()) entry.hint = l.hint.trim().slice(0, 200);
    out.push(entry);
  }
  return out;
}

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

const NS = "premium_gates";
const KEY = "global";
const CACHE_KEY = "premium:gates:global";

export const DEFAULT_GATES_CONFIG: PremiumGatesConfig = {
  version: 1,
  pages: {},
  features: {},
  limits: {},
  events: [],
  locks: [],
};

function isValidMode(m: unknown): m is GateMode {
  return m === "default" || m === "free" || m === "pro" || m === "max";
}

/** Whitelisted ready-made banner templates (client renders matching CSS art). */
const BANNER_PRESET_IDS = new Set(["aurora", "sunset", "ocean", "candy", "midnight"]);

/** Keep only safe, well-formed banner backgrounds (default / preset / media). */
function sanitizeBannerBg(bg: unknown): EventBannerBg | undefined {
  if (!bg || typeof bg !== "object") return undefined;
  const b = bg as EventBannerBg;
  if (b.type === "default") return { type: "default" };
  if (b.type === "preset" && typeof b.id === "string" && BANNER_PRESET_IDS.has(b.id)) {
    return { type: "preset", id: b.id };
  }
  if (b.type === "media" && typeof b.url === "string" && (b.kind === "image" || b.kind === "video")) {
    const ok = b.url.startsWith("/") || b.url.startsWith("https://");
    if (ok && b.url.length <= 500) return { type: "media", url: b.url, kind: b.kind };
  }
  return undefined;
}

function validateConfig(raw: unknown): PremiumGatesConfig {
  const r = (raw ?? {}) as Partial<PremiumGatesConfig>;
  const cfg: PremiumGatesConfig = { version: 1, pages: {}, features: {}, limits: {}, events: [], locks: [] };

  const pageIds = new Set(GATE_PAGES.map((p) => p.id));
  if (r.pages && typeof r.pages === "object") {
    for (const [k, v] of Object.entries(r.pages)) {
      if (pageIds.has(k) && isValidMode(v)) cfg.pages[k] = v;
    }
  }
  const featureIds = new Set(GATE_FEATURES.map((f) => f.id));
  if (r.features && typeof r.features === "object") {
    for (const [k, v] of Object.entries(r.features)) {
      if (featureIds.has(k) && isValidMode(v)) cfg.features[k] = v;
    }
  }
  const limitKeys = new Set(GATE_LIMITS.map((l) => l.key));
  if (r.limits && typeof r.limits === "object") {
    for (const [k, v] of Object.entries(r.limits)) {
      if (limitKeys.has(k) && typeof v === "number" && (v === -1 || (Number.isInteger(v) && v >= 1))) {
        cfg.limits[k] = v;
      }
    }
  }
  cfg.locks = sanitizeLocks(r.locks);
  const defaultBadge = sanitizeBadge(r.defaultMaxBadge);
  if (defaultBadge) cfg.defaultMaxBadge = defaultBadge;
  if (Array.isArray(r.events)) {
    for (const e of r.events as PremiumEvent[]) {
      if (!e || typeof e !== "object") continue;
      if (typeof e.id !== "string" || typeof e.name !== "string") continue;
      if (!e.startAt || !e.endAt || isNaN(Date.parse(e.startAt)) || isNaN(Date.parse(e.endAt))) continue;
      if (Date.parse(e.endAt) <= Date.parse(e.startAt)) continue;
      const scope = e.scope;
      if (!scope || (scope.mode !== "all" && scope.mode !== "custom")) continue;
      const cleanScope = scope.mode === "all"
        ? { mode: "all" as const }
        : {
            mode: "custom" as const,
            pages: Array.isArray(scope.pages) ? scope.pages.filter((p) => pageIds.has(p)) : [],
            features: Array.isArray(scope.features) ? scope.features.filter((f) => featureIds.has(f)) : [],
          };
      cfg.events.push({
        id: e.id.slice(0, 64),
        name: e.name.slice(0, 120),
        startAt: e.startAt,
        endAt: e.endAt,
        scope: cleanScope,
        enabled: e.enabled === true,
        ...(e.bannerBg ? { bannerBg: sanitizeBannerBg(e.bannerBg) } : {}),
      });
    }
  }
  return cfg;
}

export class PremiumGatesService {
  static async getConfig(): Promise<PremiumGatesConfig> {
    const cached = await cacheGet<PremiumGatesConfig>(CACHE_KEY, async () => {
      const stored = await pgJsonDocuments.get(NS, KEY);
      if (!stored) {
        // One-time self-healing migration: if PostgreSQL is empty, seed from legacy data/premium-gates.json
        try {
          const fs = await import("fs");
          const path = await import("path");
          const legacyPath = path.resolve(process.cwd(), "data", "premium-gates.json");
          if (fs.existsSync(legacyPath)) {
            const content = fs.readFileSync(legacyPath, "utf-8");
            if (content.trim()) {
              const parsed = JSON.parse(content);
              const validated = validateConfig(parsed);
              await pgJsonDocuments.save(NS, KEY, validated);
              return validated;
            }
          }
        } catch {
          // Best effort legacy seed fallback
        }
        return DEFAULT_GATES_CONFIG;
      }
      return stored as PremiumGatesConfig;
    }, 60);
    return validateConfig(cached);
  }

  static async saveConfig(raw: unknown, adminName?: string): Promise<PremiumGatesConfig> {
    const cfg = validateConfig(raw);
    await pgJsonDocuments.save(NS, KEY, cfg);
    await cacheDel(CACHE_KEY);
    try {
      await new AdminPanelService().audit(
        adminName || "system",
        adminName,
        undefined,
        "premium_gates.update",
        "config",
        KEY,
        { pages: Object.keys(cfg.pages).length, features: Object.keys(cfg.features).length, events: cfg.events.length },
      );
    } catch { /* audit is best-effort */ }
    return cfg;
  }

  /**
   * Effective gates = saved config overlaid by the currently-active event.
   * The event window is evaluated server-side on every read, so unlocks
   * apply and expire automatically with zero cron work.
   */
  static async getEffective(): Promise<EffectiveGates> {
    const cfg = await this.getConfig();
    const now = Date.now();
    const pages: Record<string, GateMode> = { ...cfg.pages };
    const features: Record<string, GateMode> = { ...cfg.features };
    let locks: PageLockState[] = (cfg.locks ?? []).map((l) => ({ ...l }));

    let activeEvent: EffectiveGates["activeEvent"] = null;
    for (const e of cfg.events) {
      if (!e.enabled) continue;
      const start = Date.parse(e.startAt);
      const end = Date.parse(e.endAt);
      if (!(now >= start && now <= end)) continue;
      activeEvent = { id: e.id, name: e.name, startAt: e.startAt, endAt: e.endAt, ...(e.bannerBg ? { bannerBg: e.bannerBg } : {}) };
      // An active unlock event WINS over every saved admin override. "Make
      // everything free" must open every page + feature even when an older
      // pro/max override (or a sidebar lock latch) is still stored — the
      // old `if (!pages[p.id])` guard kept stale overrides locked during
      // events, which left pages gated with badges showing.
      if (e.scope.mode === "all") {
        for (const p of GATE_PAGES) pages[p.id] = "free";
        for (const f of GATE_FEATURES) features[f.id] = "free";
        locks = []; // everything is open — lock latches yield to the event
      } else {
        const freedPages = new Set(e.scope.pages);
        for (const p of e.scope.pages) pages[p] = "free";
        for (const f of e.scope.features) features[f] = "free";
        // Freeing a page frees every feature that lives on it…
        for (const f of GATE_FEATURES) if (freedPages.has(f.pageId)) features[f.id] = "free";
        // …and lifts any lock latches targeting the page or its child tabs.
        locks = locks.filter((l) => {
          const dot = l.pageId.indexOf(".");
          const base = dot > 0 ? l.pageId.slice(0, dot) : l.pageId;
          return !freedPages.has(l.pageId) && !freedPages.has(base);
        });
      }
      break; // first matching event wins
    }

    return {
      pages,
      features,
      limits: { ...cfg.limits },
      activeEvent,
      locks,
      ...(cfg.defaultMaxBadge ? { defaultMaxBadge: cfg.defaultMaxBadge } : {}),
    };
  }

  /**
   * Server-side helper: is this page (or specific feature) currently freed
   * for everyone by an admin override or an active unlock event? Used by the
   * entitlement-gated routes (botprofile / character / advanced protection)
   * so admin unlocks work end-to-end, not just in the dashboard UI.
   */
  static async isFreed(pageId: string, featureId?: string): Promise<boolean> {
    try {
      const eff = await this.getEffective();
      const mode = (featureId ? eff.features[featureId] : undefined) ?? eff.pages[pageId] ?? "default";
      return mode === "free";
    } catch {
      return false; // fail closed to the built-in plan logic
    }
  }
}
