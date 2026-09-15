import { normalizeComponentsV2Message } from "./components-v2";
/** Pass-through for a stored V2 tree — undefined when absent/invalid. */
function v2Tree(value) {
    return normalizeComponentsV2Message(value);
}
export function defaultAutoSystemsConfig() {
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
export function mergeAutoSystemsConfig(stored) {
    const base = defaultAutoSystemsConfig();
    if (!stored || typeof stored !== "object")
        return base;
    const s = stored;
    const mergedRules = (rules) => {
        if (!Array.isArray(rules))
            return [];
        return rules.map((r) => ({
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
            ignoredRoles: Array.isArray(r.ignoredRoles) ? r.ignoredRoles : [],
            ignoredMembers: Array.isArray(r.ignoredMembers) ? r.ignoredMembers : [],
        }));
    };
    const mergedReactions = (rules) => {
        if (!Array.isArray(rules))
            return [];
        return rules.map((r) => ({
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
    const mergedReplies = (rules) => {
        if (!Array.isArray(rules))
            return [];
        return rules.map((r) => ({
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
