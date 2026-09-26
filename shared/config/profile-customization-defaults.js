// Profile Customization — CJS mirror of profile-customization-defaults.ts
// (bot side; keep in sync with the .ts source)

const PC_NS_CATALOG     = "pc_catalog";
const PC_NS_EQUIPPED    = "pc_equipped";
const PC_NS_OWNED       = "pc_owned";
const PC_NS_USER_COLORS = "pc_user_colors";
const NS_VITO_WALLET    = "vito_wallet";

const STARTING_VITO   = 1000;
const MAX_USER_COLORS = 12;

const PC_DEFAULT_STOPS = ["#8a3ffc", "#ff4fa3", "#ff7a30"];

function isValidHex(s) {
  return /^#?[0-9a-fA-F]{6}$/.test(String(s || "").trim());
}

function normalizeHex(s) {
  const t = String(s || "").trim();
  if (!isValidHex(t)) return null;
  return t.startsWith("#") ? t.toLowerCase() : `#${t.toLowerCase()}`;
}

/** Validate { type, colors } → clean 1–3 stop array (brand default fallback). */
function resolveColorStops(color) {
  const raw = Array.isArray(color && color.colors) ? color.colors : [];
  const stops = raw.map(normalizeHex).filter(Boolean);
  if (!stops.length) return PC_DEFAULT_STOPS;
  if (stops.length === 1) return stops;
  if (stops.length === 2) return [stops[0], stops[1]];
  return [stops[0], stops[1], stops[2]];
}

module.exports = {
  PC_NS_CATALOG,
  PC_NS_EQUIPPED,
  PC_NS_OWNED,
  PC_NS_USER_COLORS,
  NS_VITO_WALLET,
  STARTING_VITO,
  MAX_USER_COLORS,
  PC_DEFAULT_STOPS,
  isValidHex,
  normalizeHex,
  resolveColorStops,
};
