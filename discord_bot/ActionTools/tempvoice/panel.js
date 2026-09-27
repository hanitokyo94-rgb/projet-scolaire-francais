'use strict';
const { getConfig, saveConfig } = require('./config');
const { buildInfoPanel } = require('./components');
const { findChannel } = require('../../utils/helpers');

// Post or refresh the persistent info panel in panelChannelId. Called on IPC
// TEMP_VOICE_UPDATE from the dashboard so admins see the new design immediately.
// Deletes the previous panel message (tracked via panelMessageId) like tickets.
async function handleTempVoiceUpdate(guild, incomingConfig) {
    try {
        const config = incomingConfig || await getConfig(guild.id);
        // NOTE: the panel is the advertisement for the module — post it even
        // when the module itself is disabled, otherwise the dashboard "Send"
        // button would silently do nothing while claiming success. Room
        // creation stays gated by config.enabled in the voice handler.
        if (!config.panelChannelId) return;

        let channel = findChannel(guild, config.panelChannelId);
        if (!channel && config.panelChannelId) {
            channel = await guild.channels.fetch(String(config.panelChannelId).replace(/[<#>]/g, '')).catch(() => null);
        }
        if (!channel || (typeof channel.isTextBased === 'function' && !channel.isTextBased())) {
            console.warn(`[TempVoice] panel channel unresolved for guild ${guild.id}`);
            return;
        }

        // Delete the old panel message if we tracked one.
        if (config.panelMessageId && config.panelPostedChannelId) {
            try {
                const oldChan = await guild.channels.fetch(config.panelPostedChannelId).catch(() => null);
                if (oldChan) {
                    const oldMsg = await oldChan.messages.fetch(config.panelMessageId).catch(() => null);
                    if (oldMsg) await oldMsg.delete().catch(() => null);
                }
            } catch (e) {}
        }

        const options = buildInfoPanel(config);
        const message = await channel.send(options);

        // Persist the posted message location so we can refresh/replace it later.
        config.panelMessageId = message.id;
        config.panelPostedChannelId = channel.id;
        await saveConfig(guild.id, config);
    } catch (e) {
        console.error('[TempVoice handleTempVoiceUpdate Error]', e.message);
    }
}

module.exports = { handleTempVoiceUpdate };
