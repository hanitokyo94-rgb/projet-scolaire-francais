const { loadTickets, saveGuildState, resolveConfig } = require('./utils');
const { generateMessageOptions } = require('./components');
const { findChannel } = require('../../utils/helpers');

async function handleTicketUpdate(guild, config) {
    try {
        const tickets = await loadTickets();
        const guildData = tickets[guild.id] || { configs: [], activeTickets: {} };

        const rawTarget = config.targetChannel;
        // targetChannel may be a raw snowflake, a <#id> mention, or a (possibly
        // decorated) channel name when set by the AI agent. Resolve all forms,
        // then ensure the resolved channel is actually fetched into cache.
        let channel = findChannel(guild, rawTarget);
        if (!channel && rawTarget) {
            channel = await guild.channels.fetch(String(rawTarget).replace(/[<#>]/g, '')).catch(() => null);
        }
        if (channel && typeof channel.isTextBased === 'function' && !channel.isTextBased()) {
            console.warn(`[handleTicketUpdate] Target channel ${channel.id} is not text-based for guild ${guild.id}. Panel will not be sent.`);
            return;
        }
        if (!channel) {
            console.warn(`[handleTicketUpdate] Could not resolve target channel "${rawTarget}" for guild ${guild.id}. Panel will not be sent.`);
            return;
        }

        const existingPanel = (guildData.configs || []).find(p => p.id === config.id);
        if (existingPanel?.messageId && existingPanel?.channelId) {
            try {
                const oldChan = await guild.channels.fetch(existingPanel.channelId).catch(() => null);
                if (oldChan) {
                    const oldMsg = await oldChan.messages.fetch(existingPanel.messageId).catch(() => null);
                    if (oldMsg) await oldMsg.delete().catch(() => null);
                }
            } catch (e) {}
        }

        const options = await generateMessageOptions(guild, config);
        const message = await channel.send(options);

        if (!guildData.configs) guildData.configs = [];
        const panelIdx = guildData.configs.findIndex(p => p.id === config.id);
        const panelEntry = { id: config.id, config, messageId: message.id, channelId: channel.id };
        if (panelIdx >= 0) {
            guildData.configs[panelIdx] = panelEntry;
        } else {
            guildData.configs.push(panelEntry);
        }

        tickets[guild.id] = guildData;
        // Guild-scoped write — a whole-map save here used to re-persist a
        // stale snapshot of every row (and delete rows created meanwhile),
        // wiping state rows that hold staffPoints.
        await saveGuildState(guild.id, guildData);
    } catch (e) {
        console.error('[handleTicketUpdate Error]', e);
    }
}

async function updateTicketMessage(guild, panelId) {
    const tickets = await loadTickets();
    const guildData = tickets[guild.id];
    if (!guildData) return;

    const { config, panel } = resolveConfig(guildData, panelId);
    if (!config) return;

    const channelId = panel?.channelId || guildData.channelId;
    const messageId  = panel?.messageId  || guildData.messageId;

    try {
        const channel = await guild.channels.fetch(channelId);
        const message  = await channel.messages.fetch(messageId);
        const options  = await generateMessageOptions(guild, config);
        await message.edit(options);
    } catch (e) {
        console.error('[updateTicketMessage Error]', e);
    }
}

module.exports = {
    handleTicketUpdate,
    updateTicketMessage,
};
