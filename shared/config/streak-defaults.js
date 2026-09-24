// Streak system — shared typed config + defaults + deep merge.
// A per-guild member streak & points economy: active-day definition,
// qualification rules, anti-farm, milestone rewards, streak freezes,
// a full points economy (earn/spend/vault/gifting/raffle/squads) and
// two leaderboards. Stored as one jsonb document per guild
// (key "streak_settings") exactly like color_roles_settings.
import { normalizeComponentsV2Message } from "./components-v2";
export const defaultStreakSettings = {
    enabled: false,
    branding: {
        emoji: "🔥",
    },
    activeDay: {
        message: true,
        voice: false,
        reaction: false,
        presence: false,
        minLength: 5,
        lengthUnit: "words",
    },
    qualification: {
        minActiveDaysPerWeek: 3,
        maxMissedDaysPerWeek: 1,
        todayOnlyCounts: true,
        channels: [],
        excludedChannels: [],
        excludedRoles: [],
    },
    feedback: {
        reactFire: true,
    },
    panel: {
        channelId: "",
        messageId: "",
        style: "mixed",
        controls: {
            view: true,
            leaderboard: true,
            shop: true,
            freeze: true,
            recovery: true,
            vault: false,
            squads: false,
        },
    },
    antiFarm: {
        maxCountedPerDay: 20,
        ignoreEdits: true,
        ignoreBots: true,
    },
    milestoneDays: [7, 14, 30, 60, 100],
    milestoneRoles: [],
    freezes: {
        starting: 2,
        maxHeld: 5,
        earnWithPoints: true,
        pointsCostPerFreeze: 150,
    },
    notifications: {
        onMilestone: true,
        onLoss: true,
        onAdvance: false,
        channelId: "",
    },
    visualIdentity: {
        showInNickname: false,
    },
    points: {
        perActiveDay: 10,
        bonusPerMilestone: 50,
        doubleWeekends: false,
    },
    spendables: {
        streakRecovery: { enabled: true, cost: 200 },
        extraFreeze: { enabled: true, cost: 150 },
        multiplierToken: { enabled: true, cost: 100 },
        customBadge: { enabled: true, cost: 500 },
        nicknameFlair: { enabled: true, cost: 80 },
    },
    vault: {
        enabled: true,
        unlockAtMilestone: 100,
    },
    decayProtection: {
        enabled: false,
        decayPercentPerWeek: 5,
    },
    gifting: {
        enabled: true,
        dailyMax: 100,
    },
    raffle: {
        enabled: true,
        weeklyReward: 300,
    },
    shop: [],
    squads: {
        enabled: true,
        maxSize: 6,
    },
    leaderboard: {
        showStreak: true,
        showPoints: true,
        channelId: "",
    },
};
function isPlainObject(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
}
/** Deep-merge stored settings over the defaults (arrays replaced as-is). */
export function mergeStreakSettings(stored) {
    const merge = (base, over) => {
        if (over === undefined || over === null)
            return base;
        if (!isPlainObject(base) || !isPlainObject(over))
            return over;
        const out = { ...base };
        for (const key of Object.keys(over)) {
            out[key] = key in base ? merge(base[key], over[key]) : over[key];
        }
        return out;
    };
    const merged = merge(defaultStreakSettings, stored);
    // Numeric clamps so a bad write can never wedge the bot.
    merged.activeDay.minLength = Math.max(0, Math.min(9999, Number(merged.activeDay.minLength) || 0));
    merged.qualification.minActiveDaysPerWeek = Math.max(1, Math.min(7, Number(merged.qualification.minActiveDaysPerWeek) || 3));
    merged.qualification.maxMissedDaysPerWeek = Math.max(0, Math.min(7, Number(merged.qualification.maxMissedDaysPerWeek) || 0));
    merged.antiFarm.maxCountedPerDay = Math.max(1, Math.min(500, Number(merged.antiFarm.maxCountedPerDay) || 20));
    merged.milestoneDays = Array.isArray(merged.milestoneDays)
        ? merged.milestoneDays.map((d) => Math.max(2, Math.min(3650, Number(d) || 0))).filter((d) => d >= 2).sort((a, b) => a - b)
        : defaultStreakSettings.milestoneDays;
    merged.freezes.starting = Math.max(0, Math.min(20, Number(merged.freezes.starting) || 0));
    merged.freezes.maxHeld = Math.max(0, Math.min(50, Number(merged.freezes.maxHeld) || 0));
    merged.freezes.pointsCostPerFreeze = Math.max(0, Math.min(100000, Number(merged.freezes.pointsCostPerFreeze) || 0));
    merged.points.perActiveDay = Math.max(0, Math.min(1000, Number(merged.points.perActiveDay) || 0));
    merged.points.bonusPerMilestone = Math.max(0, Math.min(100000, Number(merged.points.bonusPerMilestone) || 0));
    if (!["buttons", "select", "mixed"].includes(merged.panel?.style)) {
        merged.panel = { ...defaultStreakSettings.panel, ...merged.panel, style: "mixed" };
    }
    merged.panel.controls = { ...defaultStreakSettings.panel.controls, ...(merged.panel?.controls || {}) };
    // Custom panel design: validated Components V2 tree, or dropped entirely.
    const design = normalizeComponentsV2Message(merged.panel?.design);
    if (design)
        merged.panel.design = design;
    else
        delete merged.panel.design;
    // Streak icon: unicode emoji or Discord custom emoji tag, else 🔥.
    const rawEmoji = String(merged.branding?.emoji ?? "").trim();
    const looksLikeTag = /^<a?:\w{1,32}:\d{5,25}>$/.test(rawEmoji);
    const looksLikeUnicode = [...rawEmoji].length >= 1 && rawEmoji.length <= 16 && !/[a-zA-Z0-9]/.test(rawEmoji);
    merged.branding = { emoji: looksLikeTag || looksLikeUnicode ? rawEmoji : defaultStreakSettings.branding.emoji };
    merged.notifications.onAdvance = merged.notifications.onAdvance === true;
    return merged;
}
