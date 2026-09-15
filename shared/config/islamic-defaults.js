// Islamic system (Adan / Adkar / Quran) — shared defaults + merge.
// One jsonb document per guild (namespace "islamic_settings") read by the
// dashboard, the server and the bot so all three agree on shape/defaults.
export const PRAYER_IDS = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
export const ADKAR_CATEGORIES = [
    "protection",
    "gratitude",
    "forgiveness",
    "praise",
];
export function defaultIslamicConfig() {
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
function str(v, fallback = "") {
    return typeof v === "string" ? v : fallback;
}
function hhmm(v, fallback) {
    if (typeof v !== "string" || !/^\d{2}:\d{2}$/.test(v))
        return fallback;
    const [h, m] = v.split(":").map(Number);
    return h <= 23 && m <= 59 ? v : fallback;
}
function channelId(v) {
    return typeof v === "string" && /^\d{5,25}$/.test(v) ? v : "";
}
/** Merge stored overrides over the built-in defaults (whitelist-based). */
export function mergeIslamicConfig(stored) {
    const base = defaultIslamicConfig();
    if (!stored || typeof stored !== "object")
        return base;
    const s = stored;
    const adan = s.adan && typeof s.adan === "object" ? s.adan : {};
    const adkar = s.adkar && typeof s.adkar === "object" ? s.adkar : {};
    const quran = s.quran && typeof s.quran === "object" ? s.quran : {};
    const prayerRoleIds = {};
    if (adan.prayerRoleIds && typeof adan.prayerRoleIds === "object") {
        for (const id of PRAYER_IDS) {
            const rid = adan.prayerRoleIds[id];
            if (typeof rid === "string" && /^\d{5,25}$/.test(rid))
                prayerRoleIds[id] = rid;
        }
    }
    const customAdkar = Array.isArray(adkar.customAdkar)
        ? adkar.customAdkar
            .filter((c) => c && typeof c.text === "string" && c.text.trim())
            .slice(0, 100)
            .map((c, i) => ({
            id: str(c.id) || `adkar_${i}_${Date.now()}`,
            text: String(c.text).slice(0, 2000),
            repeat: Math.max(1, Math.min(1000, Number(c.repeat) || 1)),
            category: ADKAR_CATEGORIES.includes(c.category)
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
