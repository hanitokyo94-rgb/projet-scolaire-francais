// Default Suggestions system configuration — shared by server, bot, and dashboard.
// One jsonb document per guild (jsonDocumentRepo key: "suggestions_settings").
export const REACTION_PRESETS = {
    correct: ["✅", "❌"],
    like: ["👍", "👎"],
};
export const SUGGESTION_STATUSES = [
    "pending",
    "approved",
    "denied",
    "implemented",
    "considering",
];
// Dynamic placeholders available inside thread templates.
export const SUGGESTION_TEMPLATE_VARS = [
    "user",
    "number",
    "content",
    "server",
    "votes",
];
export function defaultSuggestionSettings() {
    return {
        version: 1,
        enabled: false,
        type: "normal",
        channels: { suggestions: null, logs: null, review: null },
        permissions: { management: null, submission: null, voting: null },
        features: {
            review: false,
            anonymous: false,
            images: true,
            threads: true,
            dmUpdates: true,
            forwarding: false,
        },
        voting: { method: "reactions", preset: "like", emojis: ["👍", "👎"] },
        limits: { cooldownHours: 12, minLength: 10, maxLength: 1000 },
        colors: {
            pending: "#F59E0B",
            approved: "#22C55E",
            denied: "#EF4444",
            implemented: "#8B5CF6",
            considering: "#3B82F6",
        },
        notifications: { onStatusChange: true, onVoteThreshold: false, voteThreshold: 10 },
        templates: {
            pending: "⏳ Suggestion #{number} from {user} is pending review.\n{content}",
            approved: "✅ Suggestion #{number} from {user} has been approved!",
            denied: "❌ Suggestion #{number} from {user} has been denied.",
            implemented: "🚀 Suggestion #{number} has been implemented. Thanks {user}!",
            considering: "🤔 Suggestion #{number} is now under consideration.",
        },
        autoActions: {
            lockOnApprove: true,
            lockOnDeny: true,
            deleteLowVotes: false,
            deleteAfterDays: 7,
            minVotes: 3,
        },
        leaderboard: { enabled: false, channel: null },
        blacklist: { words: [], users: [] },
        updatedAt: undefined,
    };
}
const asBool = (v, fallback) => typeof v === "boolean" ? v : fallback;
const asStr = (v) => typeof v === "string" && v.trim() ? v : null;
const asNum = (v, fallback) => typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fallback;
const asStrList = (v, fallback) => Array.isArray(v)
    ? v.filter((x) => typeof x === "string" && x.trim().length > 0)
    : fallback;
export function mergeSuggestionSettings(stored) {
    const d = defaultSuggestionSettings();
    const s = (stored ?? {});
    const preset = s.voting?.preset === "correct" || s.voting?.preset === "like" || s.voting?.preset === "custom"
        ? s.voting.preset
        : d.voting.preset;
    const presetEmojis = preset === "custom"
        ? asStrList(s.voting?.emojis, d.voting.emojis)
        : REACTION_PRESETS[preset];
    return {
        version: 1,
        enabled: asBool(s.enabled, d.enabled),
        type: s.type === "threads" ? "threads" : "normal",
        channels: {
            suggestions: asStr(s.channels?.suggestions),
            logs: asStr(s.channels?.logs),
            review: asStr(s.channels?.review),
        },
        permissions: {
            management: asStr(s.permissions?.management),
            submission: asStr(s.permissions?.submission),
            voting: asStr(s.permissions?.voting),
        },
        features: {
            review: asBool(s.features?.review, d.features.review),
            anonymous: asBool(s.features?.anonymous, d.features.anonymous),
            images: asBool(s.features?.images, d.features.images),
            threads: asBool(s.features?.threads, d.features.threads),
            dmUpdates: asBool(s.features?.dmUpdates, d.features.dmUpdates),
            forwarding: asBool(s.features?.forwarding, d.features.forwarding),
        },
        voting: {
            method: s.voting?.method === "buttons" || s.voting?.method === "reactions"
                ? s.voting.method
                : d.voting.method,
            preset,
            emojis: presetEmojis.slice(0, 5),
        },
        limits: {
            cooldownHours: asNum(s.limits?.cooldownHours, d.limits.cooldownHours),
            minLength: asNum(s.limits?.minLength, d.limits.minLength),
            maxLength: asNum(s.limits?.maxLength, d.limits.maxLength),
        },
        colors: {
            pending: asStr(s.colors?.pending) ?? d.colors.pending,
            approved: asStr(s.colors?.approved) ?? d.colors.approved,
            denied: asStr(s.colors?.denied) ?? d.colors.denied,
            implemented: asStr(s.colors?.implemented) ?? d.colors.implemented,
            considering: asStr(s.colors?.considering) ?? d.colors.considering,
        },
        notifications: {
            onStatusChange: asBool(s.notifications?.onStatusChange, d.notifications.onStatusChange),
            onVoteThreshold: asBool(s.notifications?.onVoteThreshold, d.notifications.onVoteThreshold),
            voteThreshold: asNum(s.notifications?.voteThreshold, d.notifications.voteThreshold),
        },
        templates: {
            pending: asStr(s.templates?.pending) ?? d.templates.pending,
            approved: asStr(s.templates?.approved) ?? d.templates.approved,
            denied: asStr(s.templates?.denied) ?? d.templates.denied,
            implemented: asStr(s.templates?.implemented) ?? d.templates.implemented,
            considering: asStr(s.templates?.considering) ?? d.templates.considering,
        },
        autoActions: {
            lockOnApprove: asBool(s.autoActions?.lockOnApprove, d.autoActions.lockOnApprove),
            lockOnDeny: asBool(s.autoActions?.lockOnDeny, d.autoActions.lockOnDeny),
            deleteLowVotes: asBool(s.autoActions?.deleteLowVotes, d.autoActions.deleteLowVotes),
            deleteAfterDays: asNum(s.autoActions?.deleteAfterDays, d.autoActions.deleteAfterDays),
            minVotes: asNum(s.autoActions?.minVotes, d.autoActions.minVotes),
        },
        leaderboard: {
            enabled: asBool(s.leaderboard?.enabled, d.leaderboard.enabled),
            channel: asStr(s.leaderboard?.channel),
        },
        blacklist: {
            words: asStrList(s.blacklist?.words, d.blacklist.words),
            users: asStrList(s.blacklist?.users, d.blacklist.users),
        },
        updatedAt: asStr(s.updatedAt) ?? undefined,
    };
}
