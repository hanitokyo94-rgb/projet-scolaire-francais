// Color Roles system — shared config between the dashboard (/colors page)
// and the bot. Stored as one jsonb document per guild under the
// "color_roles_settings" key, same pattern as suggestions_settings.
//
// V2 palette model: the live palette is a list of NAMED GRADIENTS
// (ColorTemplate { name, colors[] }) rendered on the dashboard as an animated
// canvas showcase ("1. Bloody Mary" …) and claimed in Discord via panel
// buttons (cr:pick:<N>) or a select menu (cr:menu → cr:sel:<N>). Legacy flat
// customColors documents are auto-migrated into single-color gradients.

import type { ComponentsV2Message } from "./components-v2.js";

export interface ColorTemplate {
  name: string;
  colors: string[];
}

/** How each panel button is labelled. */
export type ColorLabelMode =
  | "number" // 1, 2, 3 …
  | "name" // Bloody Mary …
  | "emoji" // 🎨 only
  | "number_name"; // "1. Bloody Mary"

/** Per-button appearance overrides editable inline in the panel editor.
 *  Keyed by gradient index (stringified). */
export interface ColorButtonMeta {
  label?: string;
  emoji?: string;
  desc?: string;
  style?: "primary" | "secondary" | "success" | "danger";
}

export type ColorPanelType = "buttons" | "select";

/** How the panel is published: a full Components V2 message (image +
 *  buttons/select) or ONLY the showcase banner image (PNG/GIF attachment). */
export type ColorPanelMode = "v2" | "image";

/** The Gradient Text Showcase canvas design — persisted so the owner's
 *  background/upload, speed, overlay… survive a refresh. The dashboard
 *  auto-saves it (debounced) together with a fresh banner export. */
export interface ShowcaseDesign {
  speed: number; // 0 – 200 px/s
  bgType: "white" | "dark" | "color" | "gradient" | "image";
  bgColor: string;
  bgColor2: string;
  /** Server-hosted background image URL. data: URLs are never persisted. */
  bgImageUrl: string;
  overlay: number; // 0 – 100 %
  tone: "dark" | "light";
  blur: number; // 0 – 24 px
  showFrames: boolean;
}

export function defaultShowcaseDesign(): ShowcaseDesign {
  return {
    speed: 60,
    bgType: "white",
    bgColor: "#FFFFFF",
    bgColor2: "#1B1B1E",
    bgImageUrl: "",
    overlay: 0,
    tone: "dark",
    blur: 0,
    showFrames: false,
  };
}

/** The 10 launch gradients — exactly the list the owner specified. */
export const GRADIENT_PRESETS: ColorTemplate[] = [
  { name: "Bloody Mary", colors: ["#FF512F", "#DD2476"] },
  { name: "Sweet Morning", colors: ["#FF5F6D", "#FFC371"] },
  { name: "Toxic", colors: ["#B6F492", "#7FDCD0"] },
  { name: "Exotic", colors: ["#FC5CBE", "#FF7EB3"] },
  { name: "Cactus", colors: ["#C5E384", "#F39BAA", "#D3D08A"] },
  { name: "Antarctica", colors: ["#CBB4F5", "#5AA9B0", "#8CB4D8"] },
  { name: "Celestial", colors: ["#C33764", "#1D2671", "#C33764"] },
  { name: "Quepal", colors: ["#11998E", "#38EF7D"] },
  { name: "Orbit", colors: ["#5A6CF0", "#7FDBFF"] },
  { name: "Yosemite", colors: ["#E08CA6", "#A98BE8", "#E08CA6"] },
];

export const COLOR_EMOJI = "🎨";

export interface ColorRolesSettings {
  version: 1;
  enabled: boolean;
  /** Give joining members with an allowed role a color automatically. */
  colorOnJoin: boolean;
  /** Roles allowed to claim colors — empty means everyone. */
  enabledRoles: string[];
  panel: {
    type: ColorPanelType;
    /** "v2" = Components V2 (image + controls) — "image" = only the canvas
     *  showcase banner (PNG/GIF attachment, no buttons). */
    mode: ColorPanelMode;
    message: string;
    /** Button label grammar. */
    labelMode: ColorLabelMode;
    /** Append an "إزالة اللون" reset button under the palette controls. */
    showReset: boolean;
    /** Select-menu placeholder (max 100 chars). */
    selectPlaceholder: string;
    /** Per-button label/emoji/style overrides keyed by gradient index. */
    custom?: Record<string, ColorButtonMeta>;
    /** Custom panel body designed in the Components V2 editor. Controls and
     *  the showcase image are appended automatically by the sender. */
    design?: ComponentsV2Message;
    /** The canvas showcase PNG (uploaded) — shown as the panel image. */
    image?: string;
  };
  roleNaming: {
    prefix: string;
    suffix: string;
  };
  hierarchy: {
    position: "above" | "below";
    roleId: string | null;
  };
  colorLimit: number;
  cooldownMinutes: number;
  /** Persisted Gradient Text Showcase canvas design (auto-saved). */
  showcase: ShowcaseDesign;
  /** The live named-gradient palette shown on the canvas + panel. */
  gradients: ColorTemplate[];
  /** LEGACY flat palette — kept for old documents only. */
  customColors: string[];
  /** User-saved palettes ("Save as Template"). */
  customTemplates: ColorTemplate[];
  autoCleanup: boolean;
  permissions: {
    excludedRoles: string[];
    excludedChannels: string[];
  };
  image: {
    title: string;
    titleColor: string;
    backgroundType: "transparent" | "image" | "full_image";
    imageUrl: string;
  };
}

export const DEFAULT_PANEL_MESSAGE =
  "🎨 **ألوان السيرفر**\nاختر لونك المفضل من الأزرار بالأسفل — يمكنك تغييره في أي وقت!";

export const COLOR_ROLE_TEMPLATES: ColorTemplate[] = [
  { name: "نيون", colors: ["#FF2E88", "#00E5FF", "#7C4DFF", "#00FF9D", "#FFE600", "#FF6B00"] },
  { name: "غروب", colors: ["#F59E0B", "#FB7185", "#FCA17D", "#FDE68A", "#E11D48", "#7C2D12"] },
  { name: "محيط", colors: ["#0EA5E9", "#2563EB", "#06B6D4", "#14B8A6", "#3B82F6", "#0F766E"] },
  { name: "حلوى", colors: ["#F9A8D4", "#FBCFE8", "#C4B5FD", "#A5F3FC", "#FDE68A", "#FDA4AF"] },
  { name: "سايبربانك", colors: ["#F0F", "#0FF", "#FCE22A", "#7DF9FF", "#FF10F0", "#39FF14"] },
  { name: "باستيل", colors: ["#FADADD", "#D8F3DC", "#CDE7FF", "#FFF3C4", "#E8D9FF", "#D4F0F0"] },
  { name: "نار", colors: ["#DC2626", "#EA580C", "#F59E0B", "#FBBF24", "#7F1D1D", "#450A0A"] },
  { name: "قوس قزح", colors: ["#EF4444", "#F97316", "#EAB308", "#22C55E", "#3B82F6", "#8B5CF6"] },
];

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v : null;
}
function num(v: unknown, d: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
}
function bool(v: unknown, d: boolean): boolean {
  return typeof v === "boolean" ? v : d;
}
function list(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()) : [];
}
function colorList(v: unknown): string[] {
  return Array.isArray(v)
    ? v.filter((x) => typeof x === "string" && /^#[0-9A-Fa-f]{6}$/.test(x))
    : [];
}
function hex(v: unknown, d: string): string {
  return typeof v === "string" && /^#[0-9A-Fa-f]{6}$/.test(v) ? v : d;
}

export function defaultColorRolesSettings(): ColorRolesSettings {
  return {
    version: 1,
    enabled: false,
    colorOnJoin: false,
    enabledRoles: [],
    panel: {
      type: "buttons",
      mode: "v2",
      message: DEFAULT_PANEL_MESSAGE,
      labelMode: "number_name",
      showReset: true,
      selectPlaceholder: "🎨 اختر تدرجك المفضل…",
    },
    roleNaming: { prefix: "🎨・", suffix: "" },
    hierarchy: { position: "below", roleId: null },
    colorLimit: 25,
    cooldownMinutes: 60,
    showcase: defaultShowcaseDesign(),
    gradients: GRADIENT_PRESETS.map((g) => ({ name: g.name, colors: [...g.colors] })),
    customColors: [],
    customTemplates: [],
    autoCleanup: false,
    permissions: { excludedRoles: [], excludedChannels: [] },
    image: {
      title: "ألوان السيرفر",
      titleColor: "#F59E0B",
      backgroundType: "transparent",
      imageUrl: "",
    },
  };
}

function normalizeLabelMode(v: unknown): ColorLabelMode {
  return v === "number" || v === "name" || v === "emoji" || v === "number_name" ? v : "number_name";
}

function normalizeGradients(v: unknown, legacyColors: unknown): ColorTemplate[] {
  const clean = (arr: unknown): ColorTemplate[] =>
    Array.isArray(arr)
      ? arr
          .filter((t: any) => t && typeof t === "object" && typeof t.name === "string")
          .map((t: any) => ({
            name: String(t.name).slice(0, 60),
            colors: colorList(t.colors).slice(0, 12),
          }))
          .filter((t: any) => t.colors.length >= 2)
          .slice(0, 25)
      : [];
  const own = clean(v);
  if (own.length) return own;
  // Legacy migration: a flat palette becomes single-color gradients.
  const legacy = colorList(legacyColors);
  if (legacy.length) {
    return legacy.slice(0, 25).map((hex, i) => ({ name: `لون ${i + 1}`, colors: [hex, hex] }));
  }
  return defaultColorRolesSettings().gradients;
}

function normalizeShowcase(v: unknown): ShowcaseDesign {
  const d = defaultShowcaseDesign();
  const s = v && typeof v === "object" ? (v as any) : {};
  const bgType = ["white", "dark", "color", "gradient", "image"].includes(s.bgType)
    ? s.bgType
    : d.bgType;
  const tone: "dark" | "light" = s.tone === "light" ? "light" : "dark";
  // data: URLs can be megabytes — never persist them (the dashboard uploads
  // picked files to the server instead; data URLs stay session-only).
  const url =
    typeof s.bgImageUrl === "string" && s.bgImageUrl.trim() && !/^data:/i.test(s.bgImageUrl)
      ? s.bgImageUrl.slice(0, 2000)
      : "";
  return {
    speed: Math.max(0, Math.min(200, num(s.speed, d.speed))),
    bgType,
    bgColor: hex(s.bgColor, d.bgColor),
    bgColor2: hex(s.bgColor2, d.bgColor2),
    bgImageUrl: url,
    overlay: Math.max(0, Math.min(100, num(s.overlay, d.overlay))),
    tone,
    blur: Math.max(0, Math.min(24, num(s.blur, d.blur))),
    showFrames: bool(s.showFrames, d.showFrames),
  };
}

export function mergeColorRolesSettings(stored: unknown): ColorRolesSettings {
  const d = defaultColorRolesSettings();
  const s = stored && typeof stored === "object" ? (stored as any) : {};
  // Legacy "reactions" panels never actually reacted — they become select menus.
  const type: ColorPanelType =
    s.panel?.type === "select" || s.panel?.type === "reactions" ? "select" : "buttons";
  const mode: ColorPanelMode = s.panel?.mode === "image" ? "image" : "v2";
  const custom =
    s.panel?.custom && typeof s.panel.custom === "object"
      ? Object.fromEntries(
          Object.entries(s.panel.custom)
            .filter(([, m]: any) => m && typeof m === "object")
            .map(([k, m]: any) => [
              String(k),
              {
                label: typeof m.label === "string" ? m.label.slice(0, 80) : undefined,
                emoji: typeof m.emoji === "string" ? m.emoji.slice(0, 64) : undefined,
                desc: typeof m.desc === "string" ? m.desc.slice(0, 100) : undefined,
                style: ["primary", "secondary", "success", "danger"].includes(m.style) ? m.style : undefined,
              } as ColorButtonMeta,
            ]),
        )
      : undefined;
  return {
    version: 1,
    enabled: bool(s.enabled, d.enabled),
    colorOnJoin: bool(s.colorOnJoin, d.colorOnJoin),
    enabledRoles: list(s.enabledRoles),
    panel: {
      type,
      mode,
      message: str(s.panel?.message) ?? d.panel.message,
      labelMode: normalizeLabelMode(s.panel?.labelMode),
      showReset: bool(s.panel?.showReset, true),
      selectPlaceholder: str(s.panel?.selectPlaceholder) ?? d.panel.selectPlaceholder,
      custom,
      design: s.panel?.design && typeof s.panel.design === "object" ? s.panel.design : undefined,
      image: str(s.panel?.image) ?? "",
    },
    roleNaming: {
      prefix: typeof s.roleNaming?.prefix === "string" ? s.roleNaming.prefix : d.roleNaming.prefix,
      suffix: typeof s.roleNaming?.suffix === "string" ? s.roleNaming.suffix : d.roleNaming.suffix,
    },
    hierarchy: {
      position: s.hierarchy?.position === "above" ? "above" : "below",
      roleId: str(s.hierarchy?.roleId),
    },
    colorLimit: Math.max(1, Math.min(250, num(s.colorLimit, d.colorLimit))),
    cooldownMinutes: Math.max(0, Math.min(10080, num(s.cooldownMinutes, d.cooldownMinutes))),
    showcase: normalizeShowcase(s.showcase),
    gradients: normalizeGradients(s.gradients, s.customColors),
    customColors: colorList(s.customColors).slice(0, 40),
    customTemplates: Array.isArray(s.customTemplates)
      ? s.customTemplates
          .filter((t: any) => t && typeof t === "object" && typeof t.name === "string")
          .map((t: any) => ({ name: String(t.name).slice(0, 40), colors: colorList(t.colors).slice(0, 40) }))
          .filter((t: any) => t.colors.length > 0)
          .slice(0, 24)
      : [],
    autoCleanup: bool(s.autoCleanup, d.autoCleanup),
    permissions: {
      excludedRoles: list(s.permissions?.excludedRoles),
      excludedChannels: list(s.permissions?.excludedChannels),
    },
    image: {
      title: typeof s.image?.title === "string" ? s.image.title : d.image.title,
      titleColor: hex(s.image?.titleColor, d.image.titleColor),
      backgroundType: ["transparent", "image", "full_image"].includes(s.image?.backgroundType)
        ? s.image.backgroundType
        : d.image.backgroundType,
      imageUrl: typeof s.image?.imageUrl === "string" ? s.image.imageUrl : "",
    },
  };
}

/* ── shared panel-controls builder (server sender + bot + dashboard) ──── */

export type ColorButtonStyle = "primary" | "secondary" | "success" | "danger";

export interface ColorPanelButton {
  index: number; // 0-based gradient index
  customId: string; // cr:pick:<1-based>
  label: string; // "" when emoji-only
  emoji: string;
  style: ColorButtonStyle;
}

export interface ColorPanelSelect {
  customId: string; // cr:menu
  placeholder: string;
  options: Array<{
    index: number;
    value: string; // cr:sel:<1-based>
    label: string;
    emoji: string;
    desc: string;
  }>;
}

export interface ColorPanelControls {
  items: ColorTemplate[];
  buttons: ColorPanelButton[];
  select: ColorPanelSelect | null;
  reset: { customId: string; label: string; emoji: string } | null;
}

function buttonLabel(mode: ColorLabelMode, index: number, name: string): string {
  switch (mode) {
    case "number":
      return String(index + 1);
    case "name":
      return name.slice(0, 80);
    case "emoji":
      return "";
    case "number_name":
    default:
      return `${index + 1}. ${name}`.slice(0, 80);
  }
}

/** Representative role color of a gradient — the middle stop. */
export function gradientRepresentative(colors: string[]): string {
  if (!colors.length) return "#99AAB5";
  return colors[Math.floor((colors.length - 1) / 2)];
}

function normalizeEmojiTag(e: string): string {
  const m = /^(<a?:[A-Za-z0-9_~]+:\d+>)$/.exec(e.trim());
  return m ? m[1] : e.trim().slice(0, 16);
}

export function buildColorPanelControls(settings: ColorRolesSettings): ColorPanelControls {
  const items = settings.gradients.length ? settings.gradients : defaultColorRolesSettings().gradients;
  const list = items.slice(0, 25);
  const metaOf = (i: number): ColorButtonMeta => settings.panel?.custom?.[String(i)] || {};
  const type = settings.panel?.type === "select" ? "select" : "buttons";

  const buttons: ColorPanelButton[] =
    type === "buttons"
      ? list.map((g, i) => {
          const m = metaOf(i);
          return {
            index: i,
            customId: `cr:pick:${i + 1}`,
            label: (m.label ?? "").trim() ? m.label!.slice(0, 80) : buttonLabel(settings.panel.labelMode, i, g.name),
            emoji: normalizeEmojiTag(m.emoji || COLOR_EMOJI),
            style: m.style || "secondary",
          };
        })
      : [];

  const select =
    type === "select"
      ? {
          customId: "cr:menu",
          placeholder: (settings.panel.selectPlaceholder || "اختر لونك…").slice(0, 100),
          options: list.map((g, i) => {
            const m = metaOf(i);
            return {
              index: i,
              value: `cr:sel:${i + 1}`,
              label: (m.label ?? "").trim() ? m.label!.slice(0, 100) : `${i + 1}. ${g.name}`.slice(0, 100),
              emoji: normalizeEmojiTag(m.emoji || COLOR_EMOJI),
              desc: (m.desc ?? "").trim() ? m.desc!.slice(0, 100) : `${g.colors[0]} → ${g.colors[g.colors.length - 1]}`,
            };
          }),
        }
      : null;

  const reset = settings.panel?.showReset
    ? { customId: "cr:reset", label: "إزالة اللون", emoji: "🗑️" }
    : null;

  return { items: list, buttons, select, reset };
}
