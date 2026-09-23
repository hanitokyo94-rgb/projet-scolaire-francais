// Default Giveaways system configuration — shared by server, bot, and dashboard.
// One jsonb document per guild (jsonDocumentRepo key: "giveaways_settings").
export const GIVEAWAY_TEMPLATE_VARS = [
    "prize",
    "winners",
    "endsAt",
    "host",
    "channel",
];
export const ENTRY_MODES = ["reaction", "button"];
/**
 * Normalize any stored/param entry mode into a valid EntryMode.
 * The legacy "both" (Button + Reaction) mode was removed — stored records
 * and settings with "both" now resolve to "button" (reactions are ignored).
 */
export function normalizeEntryMode(v, fallback = "reaction") {
    if (v === "both")
        return "button"; // legacy "Button + Reaction" → Button only
    return ENTRY_MODES.includes(v) ? v : fallback;
}
export function resolveEffectiveRequirements(g, settings) {
    const gr = (g && g.requirements) || {};
    const reqs = {
        minInvites: Number(gr.minInvites ?? (settings === null || settings === void 0 ? void 0 : settings.features)?.requireMinInvites ?? 0) || 0,
        minAccountAgeDays: Number(gr.minAccountAgeDays ?? (settings === null || settings === void 0 ? void 0 : settings.features)?.requireMinAgeDays ?? 0) || 0,
        minServerDays: Number(gr.minServerDays ?? (settings === null || settings === void 0 ? void 0 : settings.features)?.requireMinServerDays ?? 0) || 0,
        requiredRoleId:
            gr.requiredRoleId || (g === null || g === void 0 ? void 0 : g.requiredRoleId) || (settings === null || settings === void 0 ? void 0 : settings.permissions)?.allowedRole || null,
    };
    const hasAny =
        (reqs.minInvites || 0) > 0 ||
        (reqs.minAccountAgeDays || 0) > 0 ||
        (reqs.minServerDays || 0) > 0 ||
        Boolean(reqs.requiredRoleId);
    return hasAny ? reqs : undefined;
}
export function defaultGiveawaySettings() {
    return {
        version: 1,
        enabled: true,
        channels: {
            giveaway: null,
            logs: null,
        },
        permissions: {
            managerRole: null,
            allowedRole: null,
        },
        defaults: {
            durationMinutes: 60,
            winnersCount: 1,
            emoji: "🎉",
            entryMode: "reaction",
            buttonLabel: "شارك في السحب",
            buttonColor: "Primary",
        },
        features: {
            pingEveryone: false,
            dmWinners: true,
            requireMinAgeDays: 0,
            requireMinServerDays: 0,
            requireMinInvites: 0,
            autoRerollIneligible: true,
            uniqueWinners: true,
        },
        colors: {
            active: "#5865F2",
            ended: "#71717A",
        },
        messageTemplate: {
            mode: "classic",
            title: "🎉 سحب جديد على {prize}!",
            description: "انقر للاشتراك في السحب!\n\n🎁 **الجائزة:** {prize}\n👥 **عدد الفائزين:** {winners}\n⏰ **ينتهي في:** {endsAt}",
            color: "#5865F2",
            imageUrl: "",
            footerText: "نتمنى التوفيق للجميع! • دوركس بوت",
        },
    };
}
export function mergeGiveawaySettings(raw) {
    const def = defaultGiveawaySettings();
    if (!raw || typeof raw !== "object")
        return def;
    const r = raw;
    const entryMode = normalizeEntryMode(r.defaults?.entryMode, "reaction");
    const buttonColor = ["Primary", "Secondary", "Success", "Danger"].includes(r.defaults?.buttonColor)
        ? r.defaults.buttonColor
        : "Primary";
    return {
        version: typeof r.version === "number" ? r.version : def.version,
        enabled: typeof r.enabled === "boolean" ? r.enabled : def.enabled,
        channels: {
            giveaway: typeof r.channels?.giveaway === "string" ? r.channels.giveaway : def.channels.giveaway,
            logs: typeof r.channels?.logs === "string" ? r.channels.logs : def.channels.logs,
        },
        permissions: {
            managerRole: typeof r.permissions?.managerRole === "string" ? r.permissions.managerRole : def.permissions.managerRole,
            allowedRole: typeof r.permissions?.allowedRole === "string" ? r.permissions.allowedRole : def.permissions.allowedRole,
        },
        defaults: {
            durationMinutes: typeof r.defaults?.durationMinutes === "number" && r.defaults.durationMinutes > 0
                ? r.defaults.durationMinutes
                : def.defaults.durationMinutes,
            winnersCount: typeof r.defaults?.winnersCount === "number" && r.defaults.winnersCount > 0
                ? r.defaults.winnersCount
                : def.defaults.winnersCount,
            emoji: typeof r.defaults?.emoji === "string" && r.defaults.emoji.trim()
                ? r.defaults.emoji.trim()
                : def.defaults.emoji,
            entryMode,
            buttonLabel: typeof r.defaults?.buttonLabel === "string" && r.defaults.buttonLabel.trim()
                ? r.defaults.buttonLabel.trim().slice(0, 60)
                : def.defaults.buttonLabel,
            buttonColor,
        },
        features: {
            pingEveryone: typeof r.features?.pingEveryone === "boolean" ? r.features.pingEveryone : def.features.pingEveryone,
            dmWinners: typeof r.features?.dmWinners === "boolean" ? r.features.dmWinners : def.features.dmWinners,
            requireMinAgeDays: typeof r.features?.requireMinAgeDays === "number" && r.features.requireMinAgeDays >= 0
                ? r.features.requireMinAgeDays
                : def.features.requireMinAgeDays,
            requireMinServerDays: typeof r.features?.requireMinServerDays === "number" && r.features.requireMinServerDays >= 0
                ? r.features.requireMinServerDays
                : def.features.requireMinServerDays,
            requireMinInvites: typeof r.features?.requireMinInvites === "number" && r.features.requireMinInvites >= 0
                ? r.features.requireMinInvites
                : def.features.requireMinInvites,
            autoRerollIneligible: typeof r.features?.autoRerollIneligible === "boolean"
                ? r.features.autoRerollIneligible
                : def.features.autoRerollIneligible,
            uniqueWinners: typeof r.features?.uniqueWinners === "boolean" ? r.features.uniqueWinners : def.features.uniqueWinners,
        },
        colors: {
            active: typeof r.colors?.active === "string" && r.colors.active.startsWith("#") ? r.colors.active : def.colors.active,
            ended: typeof r.colors?.ended === "string" && r.colors.ended.startsWith("#") ? r.colors.ended : def.colors.ended,
        },
        messageTemplate: {
            mode: ["classic", "v2", "text_only", "image_only"].includes(r.messageTemplate?.mode)
                ? r.messageTemplate.mode
                : def.messageTemplate.mode,
            title: typeof r.messageTemplate?.title === "string" ? r.messageTemplate.title : def.messageTemplate.title,
            description: typeof r.messageTemplate?.description === "string" ? r.messageTemplate.description : def.messageTemplate.description,
            color: typeof r.messageTemplate?.color === "string" && r.messageTemplate.color.startsWith("#") ? r.messageTemplate.color : def.messageTemplate.color,
            imageUrl: typeof r.messageTemplate?.imageUrl === "string" ? r.messageTemplate.imageUrl : def.messageTemplate.imageUrl,
            footerText: typeof r.messageTemplate?.footerText === "string" ? r.messageTemplate.footerText : def.messageTemplate.footerText,
            content: typeof r.messageTemplate?.content === "string" ? r.messageTemplate.content : undefined,
            componentsV2: r.messageTemplate?.componentsV2 &&
                typeof r.messageTemplate.componentsV2 === "object" &&
                Array.isArray(r.messageTemplate.componentsV2.components)
                ? r.messageTemplate.componentsV2
                : null,
        },
        updatedAt: r.updatedAt,
    };
}
