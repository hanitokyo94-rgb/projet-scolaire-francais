// Color Roles system — shared config between the dashboard (/colors page)
// and the bot. Stored as one jsonb document per guild under the
// "color_roles_settings" key, same pattern as suggestions_settings.
//
// V2 palette model: the live palette is a list of NAMED GRADIENTS
// (ColorTemplate { name, colors[] }) rendered on the dashboard as an animated
// canvas showcase ("1. Bloody Mary" …) and claimed in Discord via panel
// buttons (cr:pick:<N>) or a select menu (cr:menu → cr:sel:<N>). Legacy flat
// customColors documents are auto-migrated into single-color gradients.

export const DEFAULT_PANEL_MESSAGE = "🎨 **ألوان السيرفر**\nاختر لونك المفضل من الأزرار بالأسفل — يمكنك تغييره في أي وقت!";

export const COLOR_ROLE_TEMPLATES = [
    { name: "نيون", colors: ["#FF2E88", "#00E5FF", "#7C4DFF", "#00FF9D", "#FFE600", "#FF6B00"] },
    { name: "غروب", colors: ["#F59E0B", "#FB7185", "#FCA17D", "#FDE68A", "#E11D48", "#7C2D12"] },
    { name: "محيط", colors: ["#0EA5E9", "#2563EB", "#06B6D4", "#14B8A6", "#3B82F6", "#0F766E"] },
    { name: "حلوى", colors: ["#F9A8D4", "#FBCFE8", "#C4B5FD", "#A5F3FC", "#FDE68A", "#FDA4AF"] },
    { name: "سايبربانك", colors: ["#F0F", "#0FF", "#FCE22A", "#7DF9FF", "#FF10F0", "#39FF14"] },
    { name: "باستيل", colors: ["#FADADD", "#D8F3DC", "#CDE7FF", "#FFF3C4", "#E8D9FF", "#D4F0F0"] },
    { name: "نار", colors: ["#DC2626", "#EA580C", "#F59E0B", "#FBBF24", "#7F1D1D", "#450A0A"] },
    { name: "قوس قزح", colors: ["#EF4444", "#F97316", "#EAB308", "#22C55E", "#3B82F6", "#8B5CF6"] },
];

/** The 10 launch gradients — exactly the list the owner specified. */
export const GRADIENT_PRESETS = [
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

function str(v) {
    return typeof v === "string" && v.trim() ? v : null;
}
function num(v, d) {
    const n = Number(v);
    return Number.isFinite(n) ? n : d;
}
function bool(v, d) {
    return typeof v === "boolean" ? v : d;
}
function list(v) {
    return Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()) : [];
}
function colorList(v) {
    return Array.isArray(v)
        ? v.filter((x) => typeof x === "string" && /^#[0-9A-Fa-f]{6}$/.test(x))
        : [];
}
function hex(v, d) {
    return typeof v === "string" && /^#[0-9A-Fa-f]{6}$/.test(v) ? v : d;
}

export function defaultColorRolesSettings() {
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

function normalizeLabelMode(v) {
    return v === "number" || v === "name" || v === "emoji" || v === "number_name" ? v : "number_name";
}

function normalizeGradients(v, legacyColors) {
    const clean = (arr) =>
        Array.isArray(arr)
            ? arr
                  .filter((t) => t && typeof t === "object" && typeof t.name === "string")
                  .map((t) => ({
                      name: String(t.name).slice(0, 60),
                      colors: colorList(t.colors).slice(0, 12),
                  }))
                  .filter((t) => t.colors.length >= 2)
                  .slice(0, 25)
            : [];
    const own = clean(v);
    if (own.length) return own;
    // Legacy migration: a flat palette becomes single-color gradients.
    const legacy = colorList(legacyColors);
    if (legacy.length) {
        return legacy.slice(0, 25).map((hx, i) => ({ name: `لون ${i + 1}`, colors: [hx, hx] }));
    }
    return defaultColorRolesSettings().gradients;
}

export function mergeColorRolesSettings(stored) {
    const d = defaultColorRolesSettings();
    const s = stored && typeof stored === "object" ? stored : {};
    // Legacy "reactions" panels never actually reacted — they become select menus.
    const type = s.panel?.type === "select" || s.panel?.type === "reactions" ? "select" : "buttons";
    const mode = s.panel?.mode === "image" ? "image" : "v2";
    const custom =
        s.panel?.custom && typeof s.panel.custom === "object"
            ? Object.fromEntries(
                  Object.entries(s.panel.custom)
                      .filter(([, m]) => m && typeof m === "object")
                      .map(([k, m]) => [
                          String(k),
                          {
                              label: typeof m.label === "string" ? m.label.slice(0, 80) : undefined,
                              emoji: typeof m.emoji === "string" ? m.emoji.slice(0, 64) : undefined,
                              desc: typeof m.desc === "string" ? m.desc.slice(0, 100) : undefined,
                              style: ["primary", "secondary", "success", "danger"].includes(m.style) ? m.style : undefined,
                          },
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
        gradients: normalizeGradients(s.gradients, s.customColors),
        customColors: colorList(s.customColors).slice(0, 40),
        customTemplates: Array.isArray(s.customTemplates)
            ? s.customTemplates
                  .filter((t) => t && typeof t === "object" && typeof t.name === "string")
                  .map((t) => ({ name: String(t.name).slice(0, 40), colors: colorList(t.colors).slice(0, 40) }))
                  .filter((t) => t.colors.length > 0)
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

function buttonLabel(mode, index, name) {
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
export function gradientRepresentative(colors) {
    if (!colors || !colors.length) return "#99AAB5";
    return colors[Math.floor((colors.length - 1) / 2)];
}

function normalizeEmojiTag(e) {
    const m = /^(<a?:[A-Za-z0-9_~]+:\d+>)$/.exec(e.trim());
    return m ? m[1] : e.trim().slice(0, 16);
}

export function buildColorPanelControls(settings) {
    const items = settings.gradients.length ? settings.gradients : defaultColorRolesSettings().gradients;
    const listItems = items.slice(0, 25);
    const metaOf = (i) => settings.panel?.custom?.[String(i)] || {};
    const type = settings.panel?.type === "select" ? "select" : "buttons";

    const buttons =
        type === "buttons"
            ? listItems.map((g, i) => {
                  const m = metaOf(i);
                  return {
                      index: i,
                      customId: `cr:pick:${i + 1}`,
                      label: (m.label ?? "").trim() ? m.label.slice(0, 80) : buttonLabel(settings.panel.labelMode, i, g.name),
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
                  options: listItems.map((g, i) => {
                      const m = metaOf(i);
                      return {
                          index: i,
                          value: `cr:sel:${i + 1}`,
                          label: (m.label ?? "").trim() ? m.label.slice(0, 100) : `${i + 1}. ${g.name}`.slice(0, 100),
                          emoji: normalizeEmojiTag(m.emoji || COLOR_EMOJI),
                          desc: (m.desc ?? "").trim() ? m.desc.slice(0, 100) : `${g.colors[0]} → ${g.colors[g.colors.length - 1]}`,
                      };
                  }),
              }
            : null;

    const reset = settings.panel?.showReset
        ? { customId: "cr:reset", label: "إزالة اللون", emoji: "🗑️" }
        : null;

    return { items: listItems, buttons, select, reset };
}
