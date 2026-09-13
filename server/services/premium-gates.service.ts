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

export interface PremiumEvent {
  id: string;
  name: string;
  /** ISO timestamps — the window is inclusive. */
  startAt: string;
  endAt: string;
  /** "all" unlocks every page+feature; "custom" unlocks only the listed ids. */
  scope: { mode: "all" } | { mode: "custom"; pages: string[]; features: string[] };
  enabled: boolean;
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
}

export interface EffectiveGates {
  pages: Record<string, GateMode>;
  features: Record<string, GateMode>;
  limits: Record<string, number>;
  activeEvent: { id: string; name: string; endAt: string } | null;
}

/** ── Catalog: every gateable page / feature / limit, with admin-facing labels ── */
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

const NS = "premium_gates";
const KEY = "global";
const CACHE_KEY = "premium:gates:global";

export const DEFAULT_GATES_CONFIG: PremiumGatesConfig = {
  version: 1,
  pages: {},
  features: {},
  limits: {},
  events: [],
};

function isValidMode(m: unknown): m is GateMode {
  return m === "default" || m === "free" || m === "pro" || m === "max";
}

function validateConfig(raw: unknown): PremiumGatesConfig {
  const r = (raw ?? {}) as Partial<PremiumGatesConfig>;
  const cfg: PremiumGatesConfig = { version: 1, pages: {}, features: {}, limits: {}, events: [] };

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
      });
    }
  }
  return cfg;
}

export class PremiumGatesService {
  static async getConfig(): Promise<PremiumGatesConfig> {
    const cached = await cacheGet<PremiumGatesConfig>(CACHE_KEY, async () => {
      return await pgJsonDocuments.getOrDefault<PremiumGatesConfig>(NS, KEY, DEFAULT_GATES_CONFIG);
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

    let activeEvent: EffectiveGates["activeEvent"] = null;
    for (const e of cfg.events) {
      if (!e.enabled) continue;
      const start = Date.parse(e.startAt);
      const end = Date.parse(e.endAt);
      if (!(now >= start && now <= end)) continue;
      activeEvent = { id: e.id, name: e.name, endAt: e.endAt };
      if (e.scope.mode === "all") {
        for (const p of GATE_PAGES) if (!pages[p.id]) pages[p.id] = "free";
        for (const f of GATE_FEATURES) if (!features[f.id]) features[f.id] = "free";
      } else {
        for (const p of e.scope.pages) pages[p] = "free";
        for (const f of e.scope.features) features[f] = "free";
      }
      break; // first matching event wins
    }

    return { pages, features, limits: { ...cfg.limits }, activeEvent };
  }
}
