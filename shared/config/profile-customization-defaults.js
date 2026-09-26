// Profile Customization — ESM mirror of profile-customization-defaults.ts
// (server bundle imports this exact ".js" path; keep in sync with the .ts source)
//
// ⚠️ This repo has "type": "module" — a .js file MUST use real `export`
// statements. A CJS-style `module.exports` here parses as an export-less ESM
// module and esbuild then bundles every import of it as `void 0`, which blew
// up at runtime as "(void 0) is not a function" when creating items.

export const PC_NS_CATALOG     = "pc_catalog";
export const PC_NS_EQUIPPED    = "pc_equipped";
export const PC_NS_OWNED       = "pc_owned";
export const PC_NS_USER_COLORS = "pc_user_colors";
export const PC_NS_VOTES       = "pc_votes";
/** Vote-points wallet — replaces old "Vito" currency. 1 vote = 1 point. */
export const NS_VOTE_POINTS    = "vote_points";
/** @deprecated kept for migration; use NS_VOTE_POINTS instead */
export const NS_VITO_WALLET    = "vito_wallet";

export const STARTING_VITO   = 0;
export const MAX_USER_COLORS = 12;

export const PC_DEFAULT_STOPS = ["#8a3ffc", "#ff4fa3", "#ff7a30"];

// ── Seed catalog (colors only — backgrounds are admin-uploaded) ─────────────
export const DEFAULT_CATALOG = [
  { id: "seed-mono",      kind: "color", name: "Mono Wave",   rarity: "common",    price: 0,   enabled: true, colorType: "two",   colors: ["#3f3f46", "#d8d8dc"], createdAt: "" },
  { id: "seed-gold",      kind: "color", name: "Gold Rush",   rarity: "common",    price: 200, enabled: true, colorType: "single", colors: ["#ffd700"], createdAt: "" },
  { id: "seed-toxic",     kind: "color", name: "Toxic",       rarity: "common",    price: 250, enabled: true, colorType: "two",   colors: ["#a8ff78", "#78ffd6"], createdAt: "" },
  { id: "seed-bloodmoon", kind: "color", name: "Blood Moon",  rarity: "epic",      price: 350, enabled: true, colorType: "two",   colors: ["#ff0844", "#ffb199"], createdAt: "" },
  { id: "seed-aurora",    kind: "color", name: "Aurora",      rarity: "epic",      price: 400, enabled: true, colorType: "two",   colors: ["#7f00ff", "#e100ff"], createdAt: "" },
  { id: "seed-vaporwave", kind: "color", name: "Vaporwave",   rarity: "epic",      price: 400, enabled: true, colorType: "two",   colors: ["#ff6ec7", "#00e5ff"], createdAt: "" },
  { id: "seed-sunset",    kind: "color", name: "Sunset Drox", rarity: "legendary", price: 800, enabled: true, colorType: "three", colors: ["#8a3ffc", "#ff4fa3", "#ff7a30"], createdAt: "" },
  { id: "seed-oceanfire", kind: "color", name: "Ocean Fire",  rarity: "legendary", price: 800, enabled: true, colorType: "three", colors: ["#00c6ff", "#ffb199", "#ff0844"], createdAt: "" },
];

// ── Helpers ──────────────────────────────────────────────────────────────────
export function isValidHex(s) {
  return /^#?[0-9a-fA-F]{6}$/.test(String(s || "").trim());
}

export function normalizeHex(s) {
  const t = String(s || "").trim();
  if (!isValidHex(t)) return null;
  return t.startsWith("#") ? t.toLowerCase() : `#${t.toLowerCase()}`;
}

/** Validate { type, colors } → clean 1–3 stop array (brand default fallback). */
export function resolveColorStops(color) {
  const raw = Array.isArray(color && color.colors) ? color.colors : [];
  const stops = raw.map(normalizeHex).filter(Boolean);
  if (!stops.length) return PC_DEFAULT_STOPS;
  if (stops.length === 1) return stops;
  if (stops.length === 2) return [stops[0], stops[1]];
  return [stops[0], stops[1], stops[2]];
}

/** Normalize a stored catalog document — drops junk rows, fills defaults. */
export function normalizeCatalog(doc) {
  const raw = doc && Array.isArray(doc.items) ? doc.items : null;
  if (!raw) return { items: DEFAULT_CATALOG.map((i) => ({ ...i })) };
  const items = raw
    .filter((i) => i && typeof i === "object" && i.id && ["background", "color", "badge"].includes(i.kind))
    .map((i) => ({
      id: String(i.id),
      kind: i.kind === "background" ? "background" : i.kind === "badge" ? "badge" : "color",
      name: String(i.name || "Unnamed").slice(0, 48),
      rarity: ["common", "rare", "epic", "legendary", "mythic"].includes(i.rarity) ? i.rarity : "common",
      price: Math.max(0, Math.min(1_000_000, Math.round(Number(i.price) || 0))),
      acquisition: ["free", "price", "vote"].includes(i.acquisition)
        ? i.acquisition
        : (Number(i.price) > 0 ? "price" : "free"),
      enabled: i.enabled !== false,
      url: typeof i.url === "string" ? i.url : undefined,
      colorType: ["single", "two", "three"].includes(i.colorType) ? i.colorType : "two",
      colors: Array.isArray(i.colors) ? i.colors.map(normalizeHex).filter(Boolean).slice(0, 3) : undefined,
      createdAt: String(i.createdAt || ""),
    }));
  return { items };
}
