// Default Server/Discord Logs configuration — shared by server, bot, and dashboard
export function defaultLogsConfig() {
    return {
        version: 1,
        enabled: false,
        locale: "ar",
        timeFormat: "12h",
        dateFormat: "local",
        showAdvancedChannels: false,
        ignoredChannels: [],
        ignoredRoles: [],
        ignoreBots: true,
        webhookMode: false,
        embedStyle: "modern",
        verbosity: "standard",
        colors: {
            join: "#2ECC71",
            leave: "#95A5A6",
            delete: "#E74C3C",
            update: "#E67E22",
            ban: "#9B59B6",
            automod: "#E74C3C"
        },
        channels: {
            members: null,
            messages: null,
            voice: null,
            server: null,
            automod: null,
        },
        events: {
            memberJoin: true,
            memberLeave: true,
            memberUpdate: true,
            memberBan: true,
            memberUnban: true,
            memberTimeout: true,
            memberBoost: true,
            avatarChange: true,
            messageDelete: true,
            messageEdit: true,
            messageDeleteBulk: true,
            attachmentLog: true,
            voiceJoin: true,
            voiceLeave: true,
            voiceMove: true,
            voiceMuteDeafen: true,
            voiceStreaming: true,
            channelCreate: true,
            channelDelete: true,
            channelUpdate: true,
            roleCreate: true,
            roleDelete: true,
            roleUpdate: true,
            emojiUpdate: true,
            inviteLog: true,
            webhookLog: true,
            guildUpdate: true,
            automodLog: true,
            applicationLog: true,
        }
    };
}
export function mergeLogsConfig(stored) {
    const base = defaultLogsConfig();
    if (!stored || typeof stored !== "object")
        return base;
    const s = stored;
    return {
        ...base,
        ...s,
        colors: { ...base.colors, ...(s.colors || {}) },
        channels: { ...base.channels, ...(s.channels || {}) },
        events: { ...base.events, ...(s.events || {}) },
        ignoredChannels: Array.isArray(s.ignoredChannels) ? s.ignoredChannels : [],
        ignoredRoles: Array.isArray(s.ignoredRoles) ? s.ignoredRoles : [],
    };
}
