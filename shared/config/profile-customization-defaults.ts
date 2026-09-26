// Profile Customization — shared defaults & types (server ↔ bot ↔ client).
// The customization catalog (profile-card backgrounds & color/gradient skins)
// lives in cloud_json_documents (ns "pc_catalog", key "items") and is managed
// from the admin panel; users earn Vote Points by voting for the bot and spend
// them to unlock items on /dashboard/:guildId/profile-customization — the
// /profile slash command then renders the card with the equipped skin.

export type PCRarity = "common" | "rare" | "epic" | "legendary" | "mythic";
export type PCColorType = "single" | "two" | "three";

export interface PCItem {
  id: string;
  kind: "background" | "color" | "badge";
  name: string;
  rarity: PCRarity;
  /** Price in Vote Points — 0 means completely free. */
  price: number;
  /**
   * How the item is obtained:
   *  - "free":  everyone can equip it
   *  - "price": purchasable with Vote Points (1 vote = 1 point)
   *  - "vote":  claimed by voting for the bot on findmeabot.space
   */
  acquisition?: "free" | "price" | "vote";
  enabled: boolean;
  /** Image URL (kind === "background" full-bleed art, kind === "badge" hexagon badge). */
  url?: string;
  /** Color skin shape (kind === "color"). */
  colorType?: PCColorType;
  /** 1–3 hex stops, e.g. ["#8a3ffc", "#ff4fa3", "#ff7a30"]. */
  colors?: string[];
  createdAt: string;
}

export interface PCEquipped {
  backgroundId?: string | null;
  colorId?: string | null;
  /** Equipped catalog badge — drawn in the first BADGES hexagon slot. */
  badgeId?: string | null;
  /** Personal (self-made) color — always owned, never part of the catalog. */
  userColor?: { name: string; type: PCColorType; colors: string[] } | null;
  updatedAt?: string;
}

// ── cloud_json_documents namespaces ──────────────────────────────────────────
export const PC_NS_CATALOG      = "pc_catalog";      // key "items" → { items: PCItem[] }
export const PC_NS_EQUIPPED     = "pc_equipped";     // key <userId> → PCEquipped
export const PC_NS_OWNED        = "pc_owned";        // key <userId> → { itemIds: string[] }
export const PC_NS_USER_COLORS  = "pc_user_colors";  // key <userId> → { colors: [...] }
export const PC_NS_VOTES        = "pc_votes";        // key <userId> → { votes: [{at,source}] }; key "webhook" → meta
/** Vote-points wallet — 1 vote = 1 point. key <userId> → { points: number } */
export const NS_VOTE_POINTS     = "vote_points";
/** @deprecated Use NS_VOTE_POINTS. Kept for migration reads. */
export const NS_VITO_WALLET     = "vito_wallet";     // key <userId> → { balance: number }

/** @deprecated Starting balance is now 0 (points are earned by voting). */
export const STARTING_VITO = 0;

/** Maximum self-made colors per user. */
export const MAX_USER_COLORS = 12;

// ── Seed catalog (colors only — backgrounds are admin-uploaded) ─────────────
export const DEFAULT_CATALOG: PCItem[] = [
  { id: "seed-mono",       kind: "color", name: "Mono Wave",   rarity: "common",    price: 0,   enabled: true, colorType: "two",    colors: ["#3f3f46", "#d8d8dc"], createdAt: "" },
  { id: "seed-gold",       kind: "color", name: "Gold Rush",   rarity: "common",    price: 200, enabled: true, colorType: "single", colors: ["#ffd700"],            createdAt: "" },
  { id: "seed-toxic",      kind: "color", name: "Toxic",       rarity: "common",    price: 250, enabled: true, colorType: "two",    colors: ["#a8ff78", "#78ffd6"], createdAt: "" },
  { id: "seed-bloodmoon",  kind: "color", name: "Blood Moon",  rarity: "epic",      price: 350, enabled: true, colorType: "two",    colors: ["#ff0844", "#ffb199"], createdAt: "" },
  { id: "seed-aurora",     kind: "color", name: "Aurora",      rarity: "epic",      price: 400, enabled: true, colorType: "two",    colors: ["#7f00ff", "#e100ff"], createdAt: "" },
  { id: "seed-vaporwave",  kind: "color", name: "Vaporwave",   rarity: "epic",      price: 400, enabled: true, colorType: "two",    colors: ["#ff6ec7", "#00e5ff"], createdAt: "" },
  { id: "seed-sunset",     kind: "color", name: "Sunset Drox", rarity: "legendary", price: 800, enabled: true, colorType: "three",  colors: ["#8a3ffc", "#ff4fa3", "#ff7a30"], createdAt: "" },
  { id: "seed-oceanfire",  kind: "color", name: "Ocean Fire",  rarity: "legendary", price: 800, enabled: true, colorType: "three",  colors: ["#00c6ff", "#ffb199", "#ff0844"], createdAt: "" },
];

// ── Helpers ──────────────────────────────────────────────────────────────────
export function isValidHex(s: string): boolean {
  return /^#?[0-9a-fA-F]{6}$/.test(String(s || "").trim());
}

export function normalizeHex(s: string): string | null {
  const t = String(s || "").trim();
  if (!isValidHex(t)) return null;
  const hex = t.startsWith("#") ? t : `#${t}`;
  return hex.toLowerCase();
}

/** Brand default stops (matches the built-in profile card). */
export const PC_DEFAULT_STOPS = ["#8a3ffc", "#ff4fa3", "#ff7a30"];

/**
 * Validate a color object { type, colors } → clean 1–3 stop array,
 * or the brand default when anything is off.
 */
export function resolveColorStops(
  color?: { type?: PCColorType; colors?: string[] } | null,
): string[] {
  const raw = Array.isArray(color?.colors) ? color!.colors : [];
  const stops = raw.map(normalizeHex).filter(Boolean) as string[];
  if (!stops.length) return PC_DEFAULT_STOPS;
  if (stops.length === 1) return stops;
  if (stops.length === 2) return [stops[0], stops[1]];
  return [stops[0], stops[1], stops[2]];
}

/** Normalize a stored catalog document — drops junk rows, fills defaults. */
export function normalizeCatalog(doc: unknown): { items: PCItem[] } {
  const raw = (doc as any)?.items;
  if (!Array.isArray(raw)) return { items: DEFAULT_CATALOG.map((i) => ({ ...i })) };
  const items = raw
    .filter((i: any) => i && typeof i === "object" && i.id && ["background", "color", "badge"].includes(i.kind))
    .map((i: any) => ({
      id: String(i.id),
      kind: i.kind === "background" ? "background" : i.kind === "badge" ? "badge" : "color",
      name: String(i.name || "Unnamed").slice(0, 48),
      rarity: ["common", "rare", "epic", "legendary", "mythic"].includes(i.rarity) ? i.rarity : "common",
      price: Math.max(0, Math.min(1_000_000, Math.round(Number(i.price) || 0))),
      acquisition: ["free", "price", "vote"].includes(i.acquisition)
        ? i.acquisition
        : (Math.round(Number(i.price) || 0) > 0 ? "price" : "free"),
      enabled: i.enabled !== false,
      url: typeof i.url === "string" ? i.url : undefined,
      colorType: ["single", "two", "three"].includes(i.colorType) ? i.colorType : "two",
      colors: Array.isArray(i.colors) ? i.colors.map(normalizeHex).filter(Boolean).slice(0, 3) : undefined,
      createdAt: String(i.createdAt || ""),
    })) as PCItem[];
  return { items };
}
