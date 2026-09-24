// Streak system — shared typed config + defaults + deep merge.
// A per-guild member streak & points economy: active-day definition,
// qualification rules, anti-farm, milestone rewards, streak freezes,
// a full points economy (earn/spend/vault/gifting/raffle/squads) and
// two leaderboards. Stored as one jsonb document per guild
// (key "streak_settings") exactly like color_roles_settings.

import type { ComponentsV2Message } from "./components-v2";
import { normalizeComponentsV2Message } from "./components-v2";

export interface StreakActiveDay {
  message: boolean;
  voice: boolean;
  reaction: boolean;
  presence: boolean;
  minLength: number;
  lengthUnit: "words" | "characters";
}

export interface StreakQualification {
  minActiveDaysPerWeek: number;
  maxMissedDaysPerWeek: number;
  todayOnlyCounts: boolean;
  /** Include list — when non-empty, ONLY these rooms count (streak rooms). */
  channels: string[];
  excludedChannels: string[];
  excludedRoles: string[];
}

export interface StreakFeedback {
  /** React 🔥 to the message that advanced a member's streak day. */
  reactFire: boolean;
}

export type StreakControlKey =
  | "view"
  | "leaderboard"
  | "shop"
  | "freeze"
  | "recovery"
  | "vault"
  | "squads";

/** Visual style of a control button (Discord ButtonStyle names). */
export type StreakControlStyle = "primary" | "secondary" | "success" | "danger";

/** Per-control appearance overrides editable from the dashboard's panel
 *  editor. Every field is optional — absent fields fall back to the
 *  built-in STREAK_CONTROLS catalogue value. */
export interface StreakControlMeta {
  /** Button label / select option label (max 80 chars). */
  label?: string;
  /** Unicode emoji or a Discord custom emoji tag (<:name:id> / <a:name:id>). */
  emoji?: string;
  /** Select-menu option description (max 100 chars). */
  desc?: string;
  /** Button color style. */
  style?: StreakControlStyle;
}

export interface StreakPanel {
  /** Channel hosting the persistent Components V2 control panel. */
  channelId: string;
  /** Last posted panel message (tracked so updates EDIT it in place). */
  messageId: string;
  /** Controls layout: buttons row, one select menu, or mixed. */
  style: "buttons" | "select" | "mixed";
  /** Custom panel body designed with the Components V2 editor. When absent
   *  the bot renders its built-in default panel design. Control buttons /
   *  select menus are always appended automatically below the design. */
  design?: ComponentsV2Message;
  controls: {
    view: boolean;
    leaderboard: boolean;
    shop: boolean;
    freeze: boolean;
    recovery: boolean;
    vault: boolean;
    squads: boolean;
  };
  /** Per-control label/emoji/desc/style overrides edited inline in the
   *  panel editor. Keys absent here use the built-in catalogue values. */
  custom?: Partial<Record<StreakControlKey, StreakControlMeta>>;
  /** Placeholder of the appended select menu (max 100 chars). */
  selectPlaceholder?: string;
}

/** Built-in panel control catalogue — the single source of truth shared by
 *  the bot renderer and the dashboard editor preview. */
export const STREAK_CONTROLS: Record<
  StreakControlKey,
  { label: string; emoji: string; style: StreakControlStyle; desc: string }
> = {
  view: { emoji: "🔥", label: "سلسلتي", style: "primary", desc: "عرض بطاقة سلسلتك" },
  leaderboard: { emoji: "🏆", label: "الصدارة", style: "success", desc: "أعلى أعضاء السيرفر" },
  shop: { emoji: "🛒", label: "المتجر", style: "secondary", desc: "سلع النقاط والمكافآت" },
  freeze: { emoji: "🧊", label: "تجميد", style: "secondary", desc: "اشترِ تجميداً لحماية سلسلتك" },
  recovery: { emoji: "⚡", label: "استعادة", style: "secondary", desc: "استرجع سلسلة مفقودة حديثاً" },
  vault: { emoji: "🏦", label: "الخزنة", style: "secondary", desc: "رصيد نقاطك المحفوظة" },
  squads: { emoji: "⚔️", label: "الفرق", style: "secondary", desc: "فرق المنافسة الجماعية" },
};

export const STREAK_CONTROL_KEYS = Object.keys(STREAK_CONTROLS) as StreakControlKey[];

/** Which controls land in the button row(s) vs the select menu for a given
 *  layout — mirrors the bot renderer exactly so the dashboard preview always
 *  matches what Discord shows. */
export function splitStreakControls(panel?: {
  style?: string;
  controls?: Partial<Record<StreakControlKey, boolean>>;
}): { buttons: StreakControlKey[]; selects: StreakControlKey[] } {
  const enabled = STREAK_CONTROL_KEYS.filter((k) => panel?.controls?.[k] !== false);
  const style = panel?.style || "mixed";
  if (style === "buttons") return { buttons: enabled, selects: [] };
  if (style === "select") return { buttons: [], selects: enabled };
  const primary: StreakControlKey[] = ["view", "leaderboard", "shop"];
  const buttons = enabled.filter((k) => primary.includes(k));
  const selects = enabled.filter((k) => !primary.includes(k));
  if (!buttons.length) return { buttons: [], selects: enabled };
  if (!selects.length) return { buttons: enabled, selects: [] };
  return { buttons, selects };
}

export interface StreakAntiFarm {
  maxCountedPerDay: number;
  ignoreEdits: boolean;
  ignoreBots: boolean;
}

export interface StreakMilestoneRoleReward {
  id: string;
  days: number;
  roleId: string;
}

export interface StreakFreezes {
  starting: number;
  maxHeld: number;
  earnWithPoints: boolean;
  pointsCostPerFreeze: number;
}

export interface StreakNotifications {
  onMilestone: boolean;
  onLoss: boolean;
  /** Announce every daily streak advance (+1 day) in the notify channel. */
  onAdvance: boolean;
  channelId: string;
}

export interface StreakBranding {
  /** The streak icon — unicode emoji or a custom Discord emoji tag
   *  (<:name:id> / <a:name:id>). Used in the panel, reactions,
   *  notifications and leaderboards. Defaults to 🔥. */
  emoji: string;
}

export interface StreakVisualIdentity {
  showInNickname: boolean;
}

export interface StreakPointsEarn {
  perActiveDay: number;
  bonusPerMilestone: number;
  doubleWeekends: boolean;
}

export interface StreakSpendable {
  enabled: boolean;
  cost: number;
}

export interface StreakPointsSpendables {
  streakRecovery: StreakSpendable;
  extraFreeze: StreakSpendable;
  multiplierToken: StreakSpendable;
  customBadge: StreakSpendable;
  nicknameFlair: StreakSpendable;
}

export interface StreakVault {
  enabled: boolean;
  unlockAtMilestone: number;
}

export interface StreakDecayProtection {
  enabled: boolean;
  decayPercentPerWeek: number;
}

export interface StreakGifting {
  enabled: boolean;
  dailyMax: number;
}

export interface StreakRaffle {
  enabled: boolean;
  weeklyReward: number;
}

export interface StreakShopItem {
  id: string;
  name: string;
  description: string;
  cost: number;
  action: "manual" | "auto";
}

export interface StreakSquads {
  enabled: boolean;
  maxSize: number;
}

export interface StreakLeaderboard {
  showStreak: boolean;
  showPoints: boolean;
  channelId: string;
}

export interface StreakSettings {
  enabled: boolean;
  updatedAt?: string;
  branding: StreakBranding;
  activeDay: StreakActiveDay;
  feedback: StreakFeedback;
  panel: StreakPanel;
  qualification: StreakQualification;
  antiFarm: StreakAntiFarm;
  milestoneDays: number[];
  milestoneRoles: StreakMilestoneRoleReward[];
  freezes: StreakFreezes;
  notifications: StreakNotifications;
  visualIdentity: StreakVisualIdentity;
  points: StreakPointsEarn;
  spendables: StreakPointsSpendables;
  vault: StreakVault;
  decayProtection: StreakDecayProtection;
  gifting: StreakGifting;
  raffle: StreakRaffle;
  shop: StreakShopItem[];
  squads: StreakSquads;
  leaderboard: StreakLeaderboard;
}

export const defaultStreakSettings: StreakSettings = {
  enabled: false,
  branding: {
    emoji: "🔥",
  },
  activeDay: {
    message: true,
    voice: false,
    reaction: false,
    presence: false,
    minLength: 5,
    lengthUnit: "words",
  },
  qualification: {
    minActiveDaysPerWeek: 3,
    maxMissedDaysPerWeek: 1,
    todayOnlyCounts: true,
    channels: [],
    excludedChannels: [],
    excludedRoles: [],
  },
  feedback: {
    reactFire: true,
  },
  panel: {
    channelId: "",
    messageId: "",
    style: "mixed",
    controls: {
      view: true,
      leaderboard: true,
      shop: true,
      freeze: true,
      recovery: true,
      vault: false,
      squads: false,
    },
    custom: {},
    selectPlaceholder: "",
  },
  antiFarm: {
    maxCountedPerDay: 20,
    ignoreEdits: true,
    ignoreBots: true,
  },
  milestoneDays: [7, 14, 30, 60, 100],
  milestoneRoles: [],
  freezes: {
    starting: 2,
    maxHeld: 5,
    earnWithPoints: true,
    pointsCostPerFreeze: 150,
  },
  notifications: {
    onMilestone: true,
    onLoss: true,
    onAdvance: false,
    channelId: "",
  },
  visualIdentity: {
    showInNickname: false,
  },
  points: {
    perActiveDay: 10,
    bonusPerMilestone: 50,
    doubleWeekends: false,
  },
  spendables: {
    streakRecovery: { enabled: true, cost: 200 },
    extraFreeze: { enabled: true, cost: 150 },
    multiplierToken: { enabled: true, cost: 100 },
    customBadge: { enabled: true, cost: 500 },
    nicknameFlair: { enabled: true, cost: 80 },
  },
  vault: {
    enabled: true,
    unlockAtMilestone: 100,
  },
  decayProtection: {
    enabled: false,
    decayPercentPerWeek: 5,
  },
  gifting: {
    enabled: true,
    dailyMax: 100,
  },
  raffle: {
    enabled: true,
    weeklyReward: 300,
  },
  shop: [],
  squads: {
    enabled: true,
    maxSize: 6,
  },
  leaderboard: {
    showStreak: true,
    showPoints: true,
    channelId: "",
  },
};

function isPlainObject(v: any): v is Record<string, any> {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

/** Deep-merge stored settings over the defaults (arrays replaced as-is). */
export function mergeStreakSettings(stored: any): StreakSettings {
  const merge = (base: any, over: any): any => {
    if (over === undefined || over === null) return base;
    if (!isPlainObject(base) || !isPlainObject(over)) return over;
    const out: Record<string, any> = { ...base };
    for (const key of Object.keys(over)) {
      out[key] = key in base ? merge(base[key], over[key]) : over[key];
    }
    return out;
  };
  const merged = merge(defaultStreakSettings, stored) as StreakSettings;
  // Numeric clamps so a bad write can never wedge the bot.
  merged.activeDay.minLength = Math.max(0, Math.min(9999, Number(merged.activeDay.minLength) || 0));
  merged.qualification.minActiveDaysPerWeek = Math.max(1, Math.min(7, Number(merged.qualification.minActiveDaysPerWeek) || 3));
  merged.qualification.maxMissedDaysPerWeek = Math.max(0, Math.min(7, Number(merged.qualification.maxMissedDaysPerWeek) || 0));
  merged.antiFarm.maxCountedPerDay = Math.max(1, Math.min(500, Number(merged.antiFarm.maxCountedPerDay) || 20));
  merged.milestoneDays = Array.isArray(merged.milestoneDays)
    ? merged.milestoneDays.map((d) => Math.max(2, Math.min(3650, Number(d) || 0))).filter((d) => d >= 2).sort((a, b) => a - b)
    : defaultStreakSettings.milestoneDays;
  merged.freezes.starting = Math.max(0, Math.min(20, Number(merged.freezes.starting) || 0));
  merged.freezes.maxHeld = Math.max(0, Math.min(50, Number(merged.freezes.maxHeld) || 0));
  merged.freezes.pointsCostPerFreeze = Math.max(0, Math.min(100000, Number(merged.freezes.pointsCostPerFreeze) || 0));
  merged.points.perActiveDay = Math.max(0, Math.min(1000, Number(merged.points.perActiveDay) || 0));
  merged.points.bonusPerMilestone = Math.max(0, Math.min(100000, Number(merged.points.bonusPerMilestone) || 0));
  if (!["buttons", "select", "mixed"].includes(merged.panel?.style)) {
    merged.panel = { ...defaultStreakSettings.panel, ...merged.panel, style: "mixed" };
  }
  merged.panel.controls = { ...defaultStreakSettings.panel.controls, ...(merged.panel?.controls || {}) };
  // Per-control overrides: only known keys, sane lengths, valid emoji/style.
  const emojiOk = (raw: string) =>
    /^<a?:\w{1,32}:\d{5,25}>$/.test(raw) ||
    ([...raw].length >= 1 && raw.length <= 16 && !/[a-zA-Z0-9]/.test(raw));
  const styleOk = (raw: string) => ["primary", "secondary", "success", "danger"].includes(raw);
  const rawCustom = merged.panel?.custom;
  const cleanCustom: StreakSettings["panel"]["custom"] = {};
  if (rawCustom && typeof rawCustom === "object") {
    for (const key of STREAK_CONTROL_KEYS) {
      const entry = (rawCustom as Record<string, any>)[key];
      if (!entry || typeof entry !== "object") continue;
      const meta: NonNullable<StreakSettings["panel"]["custom"]>[StreakControlKey] = {};
      const label = String(entry.label ?? "").trim();
      if (label) meta.label = label.slice(0, 80);
      const emoji = String(entry.emoji ?? "").trim();
      if (emoji && emojiOk(emoji)) meta.emoji = emoji;
      const desc = String(entry.desc ?? "").trim();
      if (desc) meta.desc = desc.slice(0, 100);
      const style = String(entry.style ?? "");
      if (style && styleOk(style)) meta.style = style as StreakControlStyle;
      if (Object.keys(meta).length) cleanCustom[key] = meta;
    }
  }
  merged.panel.custom = cleanCustom;
  const rawPlaceholder = String(merged.panel?.selectPlaceholder ?? "").trim();
  merged.panel.selectPlaceholder = rawPlaceholder ? rawPlaceholder.slice(0, 100) : "";
  // Custom panel design: validated Components V2 tree, or dropped entirely so
  // the bot falls back to its built-in default design.
  const design = normalizeComponentsV2Message(merged.panel?.design);
  if (design) merged.panel.design = design;
  else delete merged.panel.design;
  // Streak icon: a unicode emoji or a Discord custom emoji tag. Anything else
  // (arbitrary text, empty string, non-string) falls back to the classic 🔥.
  const rawEmoji = String(merged.branding?.emoji ?? "").trim();
  const looksLikeTag = /^<a?:\w{1,32}:\d{5,25}>$/.test(rawEmoji);
  const looksLikeUnicode = [...rawEmoji].length >= 1 && rawEmoji.length <= 16 && !/[a-zA-Z0-9]/.test(rawEmoji);
  merged.branding = { emoji: looksLikeTag || looksLikeUnicode ? rawEmoji : defaultStreakSettings.branding.emoji };
  merged.notifications.onAdvance = merged.notifications.onAdvance === true;
  return merged;
}
