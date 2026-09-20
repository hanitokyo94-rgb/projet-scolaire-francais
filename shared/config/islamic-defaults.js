// Islamic system (Adan / Adkar / Quran) — shared defaults + merge.
// One jsonb document per guild (namespace "islamic_settings") read by the
// dashboard, the server and the bot so all three agree on shape/defaults.
// Reference: https://github.com/Mohamed20a/Islamic-API
export const PRAYER_IDS = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"];
export const PRAYER_IDS_NOTIFICATION = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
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
            embedColor: "#10b981",
            defaultSurah: 1,
            showTafsirButton: true,
            ayahsPerPage: 5,
            discordAudioMode: "link",
            embedStyle: "classic",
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
    // ── prayerRoleIds — roles are fully optional ─────────────────────────
    const prayerRoleIds = {};
    if (adan.prayerRoleIds && typeof adan.prayerRoleIds === "object") {
        for (const id of PRAYER_IDS_NOTIFICATION) {
            const rid = adan.prayerRoleIds[id];
            if (typeof rid === "string" && /^\d{5,25}$/.test(rid))
                prayerRoleIds[id] = rid;
        }
    }
    // ── manualOverrides — per-prayer time overrides ("" = use API time) ──
    const manualOverrides = {};
    if (adan.manualOverrides && typeof adan.manualOverrides === "object") {
        for (const id of PRAYER_IDS) {
            const t = adan.manualOverrides[id];
            if (typeof t === "string" && (/^\d{2}:\d{2}$/.test(t) || t === "")) {
                manualOverrides[id] = t;
            }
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
    const notificationMode = ["none", "simple", "with_roles"].includes(adan.notificationMode)
        ? adan.notificationMode
        : base.adan.notificationMode;
    const fontSize = ["sm", "md", "lg", "xl"].includes(quran.fontSize)
        ? quran.fontSize
        : base.quran.fontSize;
    const discordAudioMode = ["link", "voice"].includes(quran.discordAudioMode)
        ? quran.discordAudioMode
        : base.quran.discordAudioMode;
    const parseEmbedStyle = (val) => {
        return ["classic", "v2", "image_only", "text_only"].includes(val)
            ? val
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
