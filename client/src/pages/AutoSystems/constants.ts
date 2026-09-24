import type { ComponentsV2Message } from "@shared/config/components-v2";
// ─── Rule types ─────────────────────────────────────────────────────────
export interface LineRule {
  id: string;
  enabled: boolean;
  channels: string[];
  type: "text" | "embed";
  content: string;
  imageUrl: string;
  embedTitle: string;
  embedDescription: string;
  embedColor: string;
  isComponentsV2: boolean;
  componentsV2?: ComponentsV2Message;
  triggerType: "all" | "keyword" | "counter";
  keywords: string[];
  counterLimit: number;
  /** Respond ONLY to members with these roles — empty = everyone. */
  targetRoles: string[];
  ignoredRoles: string[];
  ignoredMembers: string[];
}

export interface ReactionRule {
  id: string;
  enabled: boolean;
  channels: string[];
  emojis: string[];
  triggerType: "all" | "keyword";
  keywords: string[];
  ignoredRoles: string[];
  ignoredMembers: string[];
}

export interface ReplyRule {
  id: string;
  enabled: boolean;
  channels: string[];
  matchType: "contains" | "exact" | "regex";
  replyType: "channel" | "dm";
  type: "text" | "embed";
  content: string;
  imageUrl: string;
  embedTitle: string;
  embedDescription: string;
  embedColor: string;
  isComponentsV2: boolean;
  componentsV2?: ComponentsV2Message;
  keywords: string[];
  deleteTrigger: boolean;
  /** Respond ONLY to members with these roles — empty = everyone. */
  targetRoles: string[];
  ignoredRoles: string[];
  ignoredMembers: string[];
}

export interface AutoSystemsConfig {
  autoLineEnabled: boolean;
  autoLineRules: LineRule[];
  autoReactionEnabled: boolean;
  autoReactionRules: ReactionRule[];
  autoReplyEnabled: boolean;
  autoReplyRules: ReplyRule[];
}

// ─── Defaults ─────────────────────────────────────────────────────────────
export const defaultAutoSystemsConfig: AutoSystemsConfig = {
  autoLineEnabled: false,
  autoLineRules: [],
  autoReactionEnabled: false,
  autoReactionRules: [],
  autoReplyEnabled: false,
  autoReplyRules: [],
};

export function newLineRule(): LineRule {
  return {
    id: `line_${Math.floor(performance.now())}_${Math.round(performance.now() % 1000)}`,
    enabled: true, channels: [], type: "text",
    content: "", imageUrl: "", embedTitle: "", embedDescription: "", embedColor: "#5865F2",
    isComponentsV2: true, triggerType: "all", keywords: [], counterLimit: 20,
    targetRoles: [], ignoredRoles: [], ignoredMembers: [],
  };
}

export function newReactionRule(): ReactionRule {
  return {
    id: `rxn_${Math.floor(performance.now())}_${Math.round(performance.now() % 1000)}`,
    enabled: true, channels: [], emojis: ["👍"], triggerType: "all", keywords: [],
    ignoredRoles: [], ignoredMembers: [],
  };
}

export function newReplyRule(): ReplyRule {
  return {
    id: `rpl_${Math.floor(performance.now())}_${Math.round(performance.now() % 1000)}`,
    enabled: true, channels: [], matchType: "contains", replyType: "channel", type: "text",
    content: "", imageUrl: "", embedTitle: "", embedDescription: "", embedColor: "#5865F2",
    isComponentsV2: true, keywords: [], deleteTrigger: false, targetRoles: [], ignoredRoles: [], ignoredMembers: [],
  };
}

// Coerce a stored (possibly legacy/partial) payload into a fully-populated
// config — the original page relied on scattered `|| []` guards at render time.
export function normalizeAutoSystemsConfig(raw: Partial<AutoSystemsConfig> | null | undefined): AutoSystemsConfig {
  const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
  return {
    autoLineEnabled: Boolean(raw?.autoLineEnabled),
    autoLineRules: arr<LineRule>(raw?.autoLineRules).map((r) => ({ ...newLineRule(), ...r, targetRoles: arr<string>(r.targetRoles), ignoredRoles: arr<string>(r.ignoredRoles), ignoredMembers: arr<string>(r.ignoredMembers), keywords: arr<string>(r.keywords), channels: arr<string>(r.channels) })),
    autoReactionEnabled: Boolean(raw?.autoReactionEnabled),
    autoReactionRules: arr<ReactionRule>(raw?.autoReactionRules).map((r) => ({ ...newReactionRule(), ...r, ignoredRoles: arr<string>(r.ignoredRoles), ignoredMembers: arr<string>(r.ignoredMembers), keywords: arr<string>(r.keywords), channels: arr<string>(r.channels), emojis: arr<string>(r.emojis) })),
    autoReplyEnabled: Boolean(raw?.autoReplyEnabled),
    autoReplyRules: arr<ReplyRule>(raw?.autoReplyRules).map((r) => ({ ...newReplyRule(), ...r, targetRoles: arr<string>(r.targetRoles), ignoredRoles: arr<string>(r.ignoredRoles), ignoredMembers: arr<string>(r.ignoredMembers), keywords: arr<string>(r.keywords), channels: arr<string>(r.channels) })),
  };
}

// Text/news/thread channel types the page targets.
export const AUTO_SYSTEMS_CHANNEL_TYPES = [0, 5, 10, 11, 12, 15];
