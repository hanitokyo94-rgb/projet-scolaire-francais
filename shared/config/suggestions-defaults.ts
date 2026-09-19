// Default Suggestions system configuration — shared by server, bot, and dashboard.
// One jsonb document per guild (jsonDocumentRepo key: "suggestions_settings").

export type SuggestionStatus =
  | "pending"
  | "approved"
  | "denied"
  | "implemented"
  | "considering";

// Suggestion display format:
// - "normal"  → Components V2 card in the suggestions channel (no status
//   select there — the select lives on the staff mirror in the review
//   channel), voting via the configured method.
// - "threads" → same V2 card, but voting is always the configured
//   reactions and every suggestion opens its own discussion thread where
//   staff (accept/reject buttons) and the author can talk.
export type SuggestionFormat = "normal" | "threads";

// Reaction presets for the reactions-based voting ("الرياكشنات المحددة"):
// - "correct" → صحيح / خطأ (✅ ❌)
// - "like"    → لايك / ديسلايك (👍 👎)
// - "custom"  → server emojis picked in the dashboard (voting.emojis)
export type ReactionPreset = "correct" | "like" | "custom";

export const REACTION_PRESETS: Record<Exclude<ReactionPreset, "custom">, string[]> = {
  correct: ["✅", "❌"],
  like: ["👍", "👎"],
};

export const SUGGESTION_STATUSES: SuggestionStatus[] = [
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
] as const;

export interface SuggestionSettings {
  version: number;
  enabled: boolean;

  type: SuggestionFormat; // suggestion display format (normal / threads)

  channels: {
    suggestions: string | null; // where new suggestions are posted
    logs: string | null;        // status-change audit feed
    review: string | null;      // staff review queue (when review is on)
  };

  permissions: {
    management: string | null; // role that can approve/deny (null = admins only)
    submission: string | null; // role allowed to submit (null = everyone)
    voting: string | null;     // role allowed to vote (null = everyone)
  };

  features: {
    review: boolean;     // staff approval before a suggestion goes public
    anonymous: boolean;  // hide the author identity
    images: boolean;     // allow image attachments
    threads: boolean;    // create a discussion thread per suggestion
    dmUpdates: boolean;  // DM the author when the status changes
    forwarding: boolean; // forward suggestion messages across channels
  };

  voting: {
    method: "reactions" | "buttons";
    preset: ReactionPreset; // which reaction pair to use
    emojis: string[];       // resolved emojis (from preset or custom list)
  };

  limits: {
    cooldownHours: number; // wait time between suggestions per member
    minLength: number;     // min content length
    maxLength: number;     // max content length
  };

  colors: Record<SuggestionStatus, string>; // thread embed color per status

  notifications: {
    onStatusChange: boolean;
    onVoteThreshold: boolean;
    voteThreshold: number;
  };

  templates: Record<SuggestionStatus, string>; // thread message per status

  autoActions: {
    lockOnApprove: boolean;      // lock the thread when approved
    lockOnDeny: boolean;         // lock the thread when denied
    deleteLowVotes: boolean;     // purge low-vote suggestions after a while
    deleteAfterDays: number;     // ...after this many days
    minVotes: number;            // ...when votes never reached this count
  };

  leaderboard: {
    enabled: boolean;     // top members by accepted suggestions
    channel: string | null;
  };

  blacklist: {
    words: string[];
    users: string[];
  };

  updatedAt?: string;
}

export function defaultSuggestionSettings(): SuggestionSettings {
  return {
    version: 1,
    enabled: false,

    type: "normal" as SuggestionFormat,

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

    voting: { method: "reactions", preset: "like" as ReactionPreset, emojis: ["👍", "👎"] },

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

const asBool = (v: unknown, fallback: boolean) =>
  typeof v === "boolean" ? v : fallback;

const asStr = (v: unknown): string | null =>
  typeof v === "string" && v.trim() ? v : null;

const asNum = (v: unknown, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fallback;

const asStrList = (v: unknown, fallback: string[]): string[] =>
  Array.isArray(v)
    ? v.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
    : fallback;

export function mergeSuggestionSettings(stored: unknown): SuggestionSettings {
  const d = defaultSuggestionSettings();
  const s = (stored ?? {}) as Partial<SuggestionSettings>;

  const preset: ReactionPreset =
    s.voting?.preset === "correct" || s.voting?.preset === "like" || s.voting?.preset === "custom"
      ? s.voting.preset
      : d.voting.preset;
  const presetEmojis =
    preset === "custom"
      ? asStrList(s.voting?.emojis, d.voting.emojis)
      : REACTION_PRESETS[preset];

  return {
    version: 1,
    enabled: asBool(s.enabled, d.enabled),

    type: s.type === "threads" ? ("threads" as SuggestionFormat) : ("normal" as SuggestionFormat),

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
      method:
        s.voting?.method === "buttons" || s.voting?.method === "reactions"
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
