// Default Starboard system configuration — shared by server, bot, and dashboard.
// One jsonb document per guild (jsonDocumentRepo key: "starboard_settings").
//
// Flow: a member's message reaches the star threshold via the configured
// star emoji → the bot posts a "star card" into the starboard channel and
// keeps editing it live as votes change. Removing reactions below the
// threshold (or deleting the source message) removes/updates the card.

export type StarboardSortMode = "count" | "age";

export interface StarboardSettings {
  version: number;
  enabled: boolean;

  channels: {
    starboard: string | null; // where star cards are posted
    logs: string | null;      // optional audit feed for star events
  };

  rules: {
    emoji: string;            // the "star" reaction (default ⭐)
    threshold: number;        // stars needed to hit the board
    selfStar: boolean;        // allow the author to star their own message
    botMessages: boolean;     // track bot messages too
    nsfw: boolean;            // allow messages from NSFW channels
    removeOnUnstar: boolean;  // remove the card when it falls below threshold
    requiredColor: string | null; // optional role required to star (null = everyone)
    ignoredChannels: string[];    // channels excluded from tracking
    ignoredRoles: string[];       // roles excluded from tracking
  };

  display: {
    color: string;            // embed color for the star card
    colorHigh: string;        // embed color once >= highThreshold stars
    highThreshold: number;    // stars that trigger colorHigh
    showAuthor: boolean;      // show the original author on the card
    showChannel: boolean;     // show the source channel on the card
    showTimestamp: boolean;   // show the original message timestamp
    jumpLink: boolean;        // add a "jump to message" link button
    maxEmbeds: number;        // max attachments re-embedded (0-4)
  };

  rewards: {
    enabled: boolean;         // grant a role when a message hits the board
    roleId: string | null;    // role granted to the author
    removeAfterHours: number; // auto-remove after N hours (0 = keep)
  };
}

export const STARBOARD_EMOJI_PRESETS = ["⭐", "🌟", "✨", "💫", "🔥", "💎"] as const;

export function defaultStarboardSettings(): StarboardSettings {
  return {
    version: 1,
    enabled: false,
    channels: { starboard: null, logs: null },
    rules: {
      emoji: "⭐",
      threshold: 3,
      selfStar: false,
      botMessages: false,
      nsfw: false,
      removeOnUnstar: true,
      requiredColor: null,
      ignoredChannels: [],
      ignoredRoles: [],
    },
    display: {
      color: "#FACC15",
      colorHigh: "#F97316",
      highThreshold: 10,
      showAuthor: true,
      showChannel: true,
      showTimestamp: true,
      jumpLink: true,
      maxEmbeds: 2,
    },
    rewards: { enabled: false, roleId: null, removeAfterHours: 0 },
  };
}

// Deep-merge stored settings over the defaults so new fields added later
// never break old documents (same contract as mergeSuggestionSettings).
export function mergeStarboardSettings(raw: unknown): StarboardSettings {
  const d = defaultStarboardSettings();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Record<string, any>;

  return {
    version: 1,
    enabled: typeof r.enabled === "boolean" ? r.enabled : d.enabled,
    channels: {
      starboard: typeof r.channels?.starboard === "string" ? r.channels.starboard : null,
      logs: typeof r.channels?.logs === "string" ? r.channels.logs : null,
    },
    rules: {
      emoji: typeof r.rules?.emoji === "string" && r.rules.emoji.trim() ? r.rules.emoji.trim() : d.rules.emoji,
      threshold: clampInt(r.rules?.threshold, 1, 100, d.rules.threshold),
      selfStar: typeof r.rules?.selfStar === "boolean" ? r.rules.selfStar : d.rules.selfStar,
      botMessages: typeof r.rules?.botMessages === "boolean" ? r.rules.botMessages : d.rules.botMessages,
      nsfw: typeof r.rules?.nsfw === "boolean" ? r.rules.nsfw : d.rules.nsfw,
      removeOnUnstar: typeof r.rules?.removeOnUnstar === "boolean" ? r.rules.removeOnUnstar : d.rules.removeOnUnstar,
      requiredColor: typeof r.rules?.requiredColor === "string" ? r.rules.requiredColor : null,
      ignoredChannels: strArray(r.rules?.ignoredChannels),
      ignoredRoles: strArray(r.rules?.ignoredRoles),
    },
    display: {
      color: safeColor(r.display?.color, d.display.color),
      colorHigh: safeColor(r.display?.colorHigh, d.display.colorHigh),
      highThreshold: clampInt(r.display?.highThreshold, 1, 500, d.display.highThreshold),
      showAuthor: typeof r.display?.showAuthor === "boolean" ? r.display.showAuthor : d.display.showAuthor,
      showChannel: typeof r.display?.showChannel === "boolean" ? r.display.showChannel : d.display.showChannel,
      showTimestamp: typeof r.display?.showTimestamp === "boolean" ? r.display.showTimestamp : d.display.showTimestamp,
      jumpLink: typeof r.display?.jumpLink === "boolean" ? r.display.jumpLink : d.display.jumpLink,
      maxEmbeds: clampInt(r.display?.maxEmbeds, 0, 4, d.display.maxEmbeds),
    },
    rewards: {
      enabled: typeof r.rewards?.enabled === "boolean" ? r.rewards.enabled : d.rewards.enabled,
      roleId: typeof r.rewards?.roleId === "string" ? r.rewards.roleId : null,
      removeAfterHours: clampInt(r.rewards?.removeAfterHours, 0, 720, d.rewards.removeAfterHours),
    },
  };
}

function clampInt(v: unknown, min: number, max: number, fallback: number): number {
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function strArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is string => typeof x === "string" && x.length > 0).slice(0, 50);
}

function safeColor(v: unknown, fallback: string): string {
  return typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v : fallback;
}
