// Default Auto Systems configuration (Auto Line, Auto Reaction, Auto Reply) — shared by server, bot, and dashboard
import type { ComponentsV2Message } from "./components-v2";
import { normalizeComponentsV2Message } from "./components-v2";

/** Pass-through for a stored V2 tree — undefined when absent/invalid. */
function v2Tree(value: unknown): ComponentsV2Message | undefined {
  return normalizeComponentsV2Message(value);
}

export interface AutoLineRule {
  id: string;
  enabled: boolean;
  channels: string[];
  type: "text" | "embed";
  content?: string;
  imageUrl?: string;
  embedTitle?: string;
  embedDescription?: string;
  embedColor?: string;
  isComponentsV2?: boolean;
  componentsV2?: ComponentsV2Message;
  triggerType: "all" | "keyword" | "counter";
  keywords?: string[];
  counterLimit?: number;
  /** Respond ONLY to members with these roles — empty = everyone. */
  targetRoles?: string[];
  ignoredRoles?: string[];
  ignoredMembers?: string[];
}

export interface AutoReactionRule {
  id: string;
  enabled: boolean;
  channels: string[];
  emojis: string[];
  triggerType: "all" | "keyword";
  keywords?: string[];
  ignoredRoles?: string[];
  ignoredMembers?: string[];
}

export interface AutoReplyRule {
  id: string;
  enabled: boolean;
  channels: string[];
  matchType: "exact" | "contains" | "regex";
  replyType: "channel" | "dm";
  type: "text" | "embed";
  content?: string;
  imageUrl?: string;
  embedTitle?: string;
  embedDescription?: string;
  embedColor?: string;
  isComponentsV2?: boolean;
  componentsV2?: ComponentsV2Message;
  keywords: string[];
  deleteTrigger?: boolean;
  /** Respond ONLY to members with these roles — empty = everyone. */
  targetRoles?: string[];
  ignoredRoles?: string[];
  ignoredMembers?: string[];
}

export interface AutoSystemsConfig {
  version: number;
  autoLineEnabled: boolean;
  autoLineRules: AutoLineRule[];
  autoReactionEnabled: boolean;
  autoReactionRules: AutoReactionRule[];
  autoReplyEnabled: boolean;
  autoReplyRules: AutoReplyRule[];
  updatedAt?: string;
}

export function defaultAutoSystemsConfig(): AutoSystemsConfig {
  return {
    version: 1,
    autoLineEnabled: false,
    autoLineRules: [],
    autoReactionEnabled: false,
    autoReactionRules: [],
    autoReplyEnabled: false,
    autoReplyRules: [],
  };
}

export function mergeAutoSystemsConfig(stored: unknown): AutoSystemsConfig {
  const base = defaultAutoSystemsConfig();
  if (!stored || typeof stored !== "object") return base;
  const s = stored as Record<string, any>;

  const mergedRules = (rules: any[]): AutoLineRule[] => {
    if (!Array.isArray(rules)) return [];
    return rules.map((r: any) => ({
      id: r.id || Date.now().toString() + Math.random().toString(36).substr(2, 5),
      enabled: typeof r.enabled === "boolean" ? r.enabled : true,
      channels: Array.isArray(r.channels) ? r.channels : [],
      type: r.type === "embed" ? "embed" : "text",
      content: r.content || "",
      imageUrl: r.imageUrl || "",
      embedTitle: r.embedTitle || "",
      embedDescription: r.embedDescription || "",
      embedColor: r.embedColor || "#5865F2",
      isComponentsV2: r.isComponentsV2 !== false,
      ...(v2Tree(r.componentsV2) ? { componentsV2: v2Tree(r.componentsV2) } : {}),
      triggerType: ["all", "keyword", "counter"].includes(r.triggerType) ? r.triggerType : "all",
      keywords: Array.isArray(r.keywords) ? r.keywords : [],
      counterLimit: typeof r.counterLimit === "number" ? r.counterLimit : 20,
      targetRoles: Array.isArray(r.targetRoles) ? r.targetRoles : [],
      ignoredRoles: Array.isArray(r.ignoredRoles) ? r.ignoredRoles : [],
      ignoredMembers: Array.isArray(r.ignoredMembers) ? r.ignoredMembers : [],
    }));
  };

  const mergedReactions = (rules: any[]): AutoReactionRule[] => {
    if (!Array.isArray(rules)) return [];
    return rules.map((r: any) => ({
      id: r.id || Date.now().toString() + Math.random().toString(36).substr(2, 5),
      enabled: typeof r.enabled === "boolean" ? r.enabled : true,
      channels: Array.isArray(r.channels) ? r.channels : [],
      emojis: Array.isArray(r.emojis) ? r.emojis : [],
      triggerType: ["all", "keyword"].includes(r.triggerType) ? r.triggerType : "all",
      keywords: Array.isArray(r.keywords) ? r.keywords : [],
      ignoredRoles: Array.isArray(r.ignoredRoles) ? r.ignoredRoles : [],
      ignoredMembers: Array.isArray(r.ignoredMembers) ? r.ignoredMembers : [],
    }));
  };

  const mergedReplies = (rules: any[]): AutoReplyRule[] => {
    if (!Array.isArray(rules)) return [];
    return rules.map((r: any) => ({
      id: r.id || Date.now().toString() + Math.random().toString(36).substr(2, 5),
      enabled: typeof r.enabled === "boolean" ? r.enabled : true,
      channels: Array.isArray(r.channels) ? r.channels : [],
      matchType: ["exact", "contains", "regex"].includes(r.matchType) ? r.matchType : "contains",
      replyType: r.replyType === "dm" ? "dm" : "channel",
      type: r.type === "embed" ? "embed" : "text",
      content: r.content || "",
      imageUrl: r.imageUrl || "",
      embedTitle: r.embedTitle || "",
      embedDescription: r.embedDescription || "",
      embedColor: r.embedColor || "#5865F2",
      isComponentsV2: r.isComponentsV2 !== false,
      ...(v2Tree(r.componentsV2) ? { componentsV2: v2Tree(r.componentsV2) } : {}),
      keywords: Array.isArray(r.keywords) ? r.keywords : [],
      deleteTrigger: typeof r.deleteTrigger === "boolean" ? r.deleteTrigger : false,
      targetRoles: Array.isArray(r.targetRoles) ? r.targetRoles : [],
      ignoredRoles: Array.isArray(r.ignoredRoles) ? r.ignoredRoles : [],
      ignoredMembers: Array.isArray(r.ignoredMembers) ? r.ignoredMembers : [],
    }));
  };

  return {
    version: s.version || base.version,
    autoLineEnabled: typeof s.autoLineEnabled === "boolean" ? s.autoLineEnabled : base.autoLineEnabled,
    autoLineRules: mergedRules(s.autoLineRules),
    autoReactionEnabled: typeof s.autoReactionEnabled === "boolean" ? s.autoReactionEnabled : base.autoReactionEnabled,
    autoReactionRules: mergedReactions(s.autoReactionRules),
    autoReplyEnabled: typeof s.autoReplyEnabled === "boolean" ? s.autoReplyEnabled : base.autoReplyEnabled,
    autoReplyRules: mergedReplies(s.autoReplyRules),
    updatedAt: s.updatedAt,
  };
}
