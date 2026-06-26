const { loadTickets, saveTickets, resolveConfig } = require('./utils');
const { generateMessageOptions } = require('./components');

async function handleTicketUpdate(guild, config) {
    try {
        const tickets = await loadTickets();
        const guildData = tickets[guild.id] || { configs: [], activeTickets: {} };

        const channelId = config.targetChannel;
        const channel = await guild.channels.fetch(channelId).catch(() => null);
        if (!channel) {
            console.warn(`[handleTicketUpdate] Failed to fetch target channel ${channelId} for guild ${guild.id}. Panel will not be sent.`);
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
        await saveTickets(tickets);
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
