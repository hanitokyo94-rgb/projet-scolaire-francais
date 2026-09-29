// Islamic system (Adan / Adkar / Quran) — shared defaults + merge.
// One jsonb document per guild (namespace "islamic_settings") read by the
// dashboard, the server and the bot so all three agree on shape/defaults.
// Reference: https://github.com/Mohamed20a/Islamic-API

export interface AdanConfig {
  enabled: boolean;
  // ── Location (cascading: country → state → city) ──────────────────────
  /** Full city/location name used as display label */
  city: string;
  /** ISO 3166-1 alpha-2 country code, e.g. "EG" */
  country: string;
  /** State / Province / Region name */
  state: string;
  /** City name from countriesnow API */
  cityName: string;
  lat: number;
  lng: number;
  // ── Calculation ────────────────────────────────────────────────────────
  /** aladhan calculation method id */
  method: string;
  /** IANA timezone, e.g. "Africa/Cairo" ("" = let the API decide) */
  timezone: string;
  // ── Notification ───────────────────────────────────────────────────────
  /** Text channel that receives the adan notifications */
  channelId: string;
  /**
   * Notification mode:
   * - "none"       → adan system active but no Discord notifications
   * - "simple"     → posts notification without any role mentions
   * - "with_roles" → posts notification and pings prayerRoleIds (optional per-prayer)
   */
  notificationMode: "none" | "simple" | "with_roles";
  /** Optional role pinged per prayer — keyed by fajr/dhuhr/asr/maghrib/isha.
   *  Only used when notificationMode === "with_roles". Roles are fully optional. */
  prayerRoleIds: Record<string, string>;
  // ── Manual overrides ───────────────────────────────────────────────────
  /**
   * Per-prayer manual time overrides — "HH:MM" 24h.
   * When set, the bot uses this time instead of the aladhan API value.
   * Keys: fajr | sunrise | dhuhr | asr | maghrib | isha
   * Set to "" to reset to API time for that prayer.
   */
  manualOverrides: Record<string, string>;
  /** Whether to include Sunrise in the notifications / display */
  showSunrise: boolean;
  /** Friday khutbah reminder */
  jumuahReminder: boolean;
  /** Include the Qibla direction (computed from lat/lng) in the adan embed */
  qiblaDirection: boolean;
  /** Message presentation mode: "classic" (standard embed) | "v2" (Component v2) | "image_only" | "text_only" */
  embedStyle?: "classic" | "v2" | "image_only" | "text_only";
}

export interface CustomDhikr {
  id: string;
  text: string;
  repeat: number;
  category: string;
}

export interface AdkarConfig {
  autoPostEnabled: boolean;
  morningChannelId: string;
  eveningChannelId: string;
  /** "HH:MM" 24h */
  morningTime: string;
  eveningTime: string;
  includeMorning: boolean;
  includeEvening: boolean;
  customAdkar: CustomDhikr[];
  /** Message presentation mode: "classic" | "v2" | "image_only" | "text_only" */
  embedStyle?: "classic" | "v2" | "image_only" | "text_only";
}

export interface QuranConfig {
  /** "Ayah of the day" auto post */
  ayahOfDayEnabled: boolean;
  channelId: string;
  /** "HH:MM" 24h */
  postTime: string;
  /** alquran.cloud reciter identifier (fetched dynamically from API) */
  reciter: string;
  // ── Reader display preferences ─────────────────────────────────────────
  /** Font size scale: "sm" | "md" | "lg" | "xl" */
  fontSize: "sm" | "md" | "lg" | "xl";
  /** Show inline tafsir below ayahs in reader */
  showTranslation: boolean;
  /** Default view mode: "image" (Mushaf Pages) | "text" (Ayah Reader) */
  defaultView: "image" | "text";
  /** Mushaf Layout/Recitation: "madinah-1405" | "madinah-1422" | "madinah-1439" | "madinah-tajweed" | "warsh" | "qalon" */
  mushafLayout: string;
  /** Mushaf visual paper theme preset: "cream" | "sepia" | "dark" | "emerald" | "royal" | "custom" */
  mushafTheme: string;
  /** Custom background color for Mushaf page viewer (hex) */
  mushafCustomBgColor: string;
  /** Custom font/text color for Mushaf page viewer and reader (hex) */
  mushafCustomFontColor: string;
  // ── Discord /quran command settings ───────────────────────────────────
  /** Embed accent color (hex, e.g. "#10b981") */
  embedColor: string;
  /** Default surah number (1–114) when /quran is called with no args */
  defaultSurah: number;
  /** Show Tafsir button in Discord /quran embeds */
  showTafsirButton: boolean;
  /** Max ayahs shown per Discord message page */
  ayahsPerPage: number;
  /** How to handle audio in Discord: "link" | "voice" */
  discordAudioMode: "link" | "voice";
  /** Message presentation mode: "classic" | "v2" | "image_only" | "text_only" */
  embedStyle?: "classic" | "v2" | "image_only" | "text_only";
}

export interface IslamicConfig {
  version: number;
  adan: AdanConfig;
  adkar: AdkarConfig;
  quran: QuranConfig;
  updatedAt?: string;
}

export const PRAYER_IDS = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"] as const;
export const PRAYER_IDS_NOTIFICATION = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const;

export const ADKAR_CATEGORIES = [
  "protection",
  "gratitude",
  "forgiveness",
  "praise",
] as const;

export function defaultIslamicConfig(): IslamicConfig {
  return {
    version: 1,
    adan: {
      enabled: false,
      city: "",
      country: "",
      state: "",
      cityName: "",
      lat: 0,
      lng: 0,
      method: "UmmAlQura",
      timezone: "",
      channelId: "",
      notificationMode: "simple",
      prayerRoleIds: {},
      manualOverrides: {},
      showSunrise: false,
      jumuahReminder: true,
      qiblaDirection: true,
      embedStyle: "classic",
    },
    adkar: {
      autoPostEnabled: false,
      morningChannelId: "",
      eveningChannelId: "",
      morningTime: "05:00",
      eveningTime: "17:00",
      includeMorning: true,
      includeEvening: true,
      customAdkar: [],
      embedStyle: "classic",
    },
    quran: {
      ayahOfDayEnabled: false,
      channelId: "",
      postTime: "08:00",
      reciter: "ar.alafasy",
      fontSize: "md",
      showTranslation: false,
      defaultView: "image",
      mushafLayout: "madinah-1405",
      mushafTheme: "cream",
      mushafCustomBgColor: "#fffdf5",
      mushafCustomFontColor: "#111827",
      embedColor: "#10b981",
      defaultSurah: 1,
      showTafsirButton: true,
      ayahsPerPage: 5,
      discordAudioMode: "link",
      embedStyle: "classic",
    },
  };
}

function str(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}

function hhmm(v: unknown, fallback: string): string {
  if (typeof v !== "string" || !/^\d{2}:\d{2}$/.test(v)) return fallback;
  const [h, m] = v.split(":").map(Number);
  return h <= 23 && m <= 59 ? v : fallback;
}

function channelId(v: unknown): string {
  return typeof v === "string" && /^\d{5,25}$/.test(v) ? v : "";
}

/** Merge stored overrides over the built-in defaults (whitelist-based). */
export function mergeIslamicConfig(stored: unknown): IslamicConfig {
  const base = defaultIslamicConfig();
  if (!stored || typeof stored !== "object") return base;
  const s = stored as Record<string, any>;

  const adan = s.adan && typeof s.adan === "object" ? s.adan : {};
  const adkar = s.adkar && typeof s.adkar === "object" ? s.adkar : {};
  const quran = s.quran && typeof s.quran === "object" ? s.quran : {};

  // ── prayerRoleIds — roles are fully optional ─────────────────────────
  const prayerRoleIds: Record<string, string> = {};
  if (adan.prayerRoleIds && typeof adan.prayerRoleIds === "object") {
    for (const id of PRAYER_IDS_NOTIFICATION) {
      const rid = (adan.prayerRoleIds as Record<string, unknown>)[id];
      if (typeof rid === "string" && /^\d{5,25}$/.test(rid)) prayerRoleIds[id] = rid;
    }
  }

  // ── manualOverrides — per-prayer time overrides ("" = use API time) ──
  const manualOverrides: Record<string, string> = {};
  if (adan.manualOverrides && typeof adan.manualOverrides === "object") {
    for (const id of PRAYER_IDS) {
      const t = (adan.manualOverrides as Record<string, unknown>)[id];
      if (typeof t === "string" && (/^\d{2}:\d{2}$/.test(t) || t === "")) {
        manualOverrides[id] = t;
      }
    }
  }

  const customAdkar: CustomDhikr[] = Array.isArray(adkar.customAdkar)
    ? adkar.customAdkar
        .filter((c: any) => c && typeof c.text === "string" && c.text.trim())
        .slice(0, 100)
        .map((c: any, i: number) => ({
          id: str(c.id) || `adkar_${i}_${Date.now()}`,
          text: String(c.text).slice(0, 2000),
          repeat: Math.max(1, Math.min(1000, Number(c.repeat) || 1)),
          category: (ADKAR_CATEGORIES as readonly string[]).includes(c.category)
            ? c.category
            : "protection",
        }))
    : [];

  const notificationMode = ["none", "simple", "with_roles"].includes(adan.notificationMode)
    ? adan.notificationMode as "none" | "simple" | "with_roles"
    : base.adan.notificationMode;

  const fontSize = ["sm", "md", "lg", "xl"].includes(quran.fontSize)
    ? quran.fontSize as "sm" | "md" | "lg" | "xl"
    : base.quran.fontSize;

  const discordAudioMode = ["link", "voice"].includes(quran.discordAudioMode)
    ? quran.discordAudioMode as "link" | "voice"
    : base.quran.discordAudioMode;

  const parseEmbedStyle = (val: unknown): "classic" | "v2" | "image_only" | "text_only" => {
    return ["classic", "v2", "image_only", "text_only"].includes(val as string)
      ? (val as "classic" | "v2" | "image_only" | "text_only")
      : "classic";
  };

  return {
    version: 1,
    adan: {
      enabled: !!adan.enabled,
      city: str(adan.city).slice(0, 120),
      country: str(adan.country).slice(0, 60),
      state: str(adan.state).slice(0, 120),
      cityName: str(adan.cityName).slice(0, 120),
      lat: Number.isFinite(adan.lat) ? Math.max(-90, Math.min(90, Number(adan.lat))) : 0,
      lng: Number.isFinite(adan.lng) ? Math.max(-180, Math.min(180, Number(adan.lng))) : 0,
      method: str(adan.method, base.adan.method).slice(0, 40),
      timezone: str(adan.timezone).slice(0, 60),
      channelId: channelId(adan.channelId),
      notificationMode,
      prayerRoleIds,
      manualOverrides,
      showSunrise: !!adan.showSunrise,
      jumuahReminder: adan.jumuahReminder !== false,
      qiblaDirection: adan.qiblaDirection !== false,
      embedStyle: parseEmbedStyle(adan.embedStyle),
    },
    adkar: {
      autoPostEnabled: !!adkar.autoPostEnabled,
      morningChannelId: channelId(adkar.morningChannelId),
      eveningChannelId: channelId(adkar.eveningChannelId),
      morningTime: hhmm(adkar.morningTime, base.adkar.morningTime),
      eveningTime: hhmm(adkar.eveningTime, base.adkar.eveningTime),
      includeMorning: adkar.includeMorning !== false,
      includeEvening: adkar.includeEvening !== false,
      customAdkar,
      embedStyle: parseEmbedStyle(adkar.embedStyle),
    },
    quran: {
      ayahOfDayEnabled: !!quran.ayahOfDayEnabled,
      channelId: channelId(quran.channelId),
      postTime: hhmm(quran.postTime, base.quran.postTime),
      reciter: str(quran.reciter, base.quran.reciter).slice(0, 60),
      fontSize,
      showTranslation: !!quran.showTranslation,
      defaultView: quran.defaultView === "text" ? "text" : "image",
      mushafLayout: str(quran.mushafLayout, base.quran.mushafLayout).slice(0, 40),
      mushafTheme: str(quran.mushafTheme, base.quran.mushafTheme).slice(0, 40),
      mushafCustomBgColor: /^#[0-9a-fA-F]{3,8}$/.test(str(quran.mushafCustomBgColor))
        ? str(quran.mushafCustomBgColor)
        : base.quran.mushafCustomBgColor,
      mushafCustomFontColor: /^#[0-9a-fA-F]{3,8}$/.test(str(quran.mushafCustomFontColor))
        ? str(quran.mushafCustomFontColor)
        : base.quran.mushafCustomFontColor,
      embedColor: /^#[0-9a-fA-F]{6}$/.test(str(quran.embedColor))
        ? str(quran.embedColor)
        : base.quran.embedColor,
      defaultSurah: Math.max(1, Math.min(114, Number(quran.defaultSurah) || 1)),
      showTafsirButton: quran.showTafsirButton !== false,
      ayahsPerPage: Math.max(1, Math.min(15, Number(quran.ayahsPerPage) || 5)),
      discordAudioMode,
      embedStyle: parseEmbedStyle(quran.embedStyle),
    },
    updatedAt: str(s.updatedAt) || undefined,
  };
}
