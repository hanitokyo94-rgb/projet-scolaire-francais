// Islamic system (Adan / Adkar / Quran) — shared defaults + merge.
// One jsonb document per guild (namespace "islamic_settings") read by the
// dashboard, the server and the bot so all three agree on shape/defaults.

export interface AdanConfig {
  enabled: boolean;
  city: string;
  lat: number;
  lng: number;
  /** aladhan calculation method id */
  method: string;
  /** IANA timezone, e.g. "Africa/Cairo" ("" = let the API decide) */
  timezone: string;
  /** Text channel that receives the adan notifications */
  channelId: string;
  /** Optional role pinged per prayer — keyed by fajr/dhuhr/asr/maghrib/isha */
  prayerRoleIds: Record<string, string>;
  /** Friday khutbah reminder */
  jumuahReminder: boolean;
  /** Include the Qibla direction (computed from lat/lng) in the adan embed */
  qiblaDirection: boolean;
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
}

export interface QuranConfig {
  /** "Ayah of the day" auto post */
  ayahOfDayEnabled: boolean;
  channelId: string;
  /** "HH:MM" 24h */
  postTime: string;
  reciter: string;
}

export interface IslamicConfig {
  version: number;
  adan: AdanConfig;
  adkar: AdkarConfig;
  quran: QuranConfig;
  updatedAt?: string;
}

export const PRAYER_IDS = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const;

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
      lat: 0,
      lng: 0,
      method: "UmmAlQura",
      timezone: "",
      channelId: "",
      prayerRoleIds: {},
      jumuahReminder: true,
      qiblaDirection: true,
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
    },
    quran: {
      ayahOfDayEnabled: false,
      channelId: "",
      postTime: "08:00",
      reciter: "ar.alafasy",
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

  const prayerRoleIds: Record<string, string> = {};
  if (adan.prayerRoleIds && typeof adan.prayerRoleIds === "object") {
    for (const id of PRAYER_IDS) {
      const rid = (adan.prayerRoleIds as Record<string, unknown>)[id];
      if (typeof rid === "string" && /^\d{5,25}$/.test(rid)) prayerRoleIds[id] = rid;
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

  return {
    version: 1,
    adan: {
      enabled: !!adan.enabled,
      city: str(adan.city).slice(0, 120),
      lat: Number.isFinite(adan.lat) ? Math.max(-90, Math.min(90, Number(adan.lat))) : 0,
      lng: Number.isFinite(adan.lng) ? Math.max(-180, Math.min(180, Number(adan.lng))) : 0,
      method: str(adan.method, base.adan.method).slice(0, 40),
      timezone: str(adan.timezone).slice(0, 60),
      channelId: channelId(adan.channelId),
      prayerRoleIds,
      jumuahReminder: adan.jumuahReminder !== false,
      qiblaDirection: adan.qiblaDirection !== false,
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
    },
    quran: {
      ayahOfDayEnabled: !!quran.ayahOfDayEnabled,
      channelId: channelId(quran.channelId),
      postTime: hhmm(quran.postTime, base.quran.postTime),
      reciter: str(quran.reciter, base.quran.reciter).slice(0, 40),
    },
    updatedAt: str(s.updatedAt) || undefined,
  };
}
