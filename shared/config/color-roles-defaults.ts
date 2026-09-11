// Color Roles system — shared config between the dashboard (/colors page)
// and (later) the bot. Stored as one jsonb document per guild under the
// "color_roles_settings" key, same pattern as suggestions_settings.

export interface ColorTemplate {
  name: string;
  colors: string[];
}

export interface ColorRolesSettings {
  version: 1;
  enabled: boolean;
  /** Give joining members with an allowed role a color automatically. */
  colorOnJoin: boolean;
  /** Roles allowed to claim colors — empty means everyone. */
  enabledRoles: string[];
  panel: {
    type: "buttons" | "reactions";
    message: string;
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
  /** The live palette built by Custom Palette Builder / applied templates. */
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
    panel: { type: "buttons", message: DEFAULT_PANEL_MESSAGE },
    roleNaming: { prefix: "🎨・", suffix: "" },
    hierarchy: { position: "below", roleId: null },
    colorLimit: 25,
    cooldownMinutes: 60,
    customColors: [...COLOR_ROLE_TEMPLATES[0].colors],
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

export function mergeColorRolesSettings(stored: unknown): ColorRolesSettings {
  const d = defaultColorRolesSettings();
  const s = stored && typeof stored === "object" ? (stored as any) : {};
  return {
    version: 1,
    enabled: bool(s.enabled, d.enabled),
    colorOnJoin: bool(s.colorOnJoin, d.colorOnJoin),
    enabledRoles: list(s.enabledRoles),
    panel: {
      type: s.panel?.type === "reactions" ? "reactions" : "buttons",
      message: str(s.panel?.message) ?? d.panel.message,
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
