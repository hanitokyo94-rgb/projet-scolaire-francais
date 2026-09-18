'use strict';

const { ContainerBuilder, TextDisplayBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const { buildDiscordMessagePayload, appendToContainer } = require('./components-v2-renderer');

function mapButtonStyle(styleStr) {
  switch (styleStr) {
    case 'Secondary': return ButtonStyle.Secondary;
    case 'Success': return ButtonStyle.Success;
    case 'Danger': return ButtonStyle.Danger;
    default: return ButtonStyle.Primary;
  }
}

async function sendVerificationPanel(client, guildId, config) {
  try {
    const guild = client.guilds.cache.get(guildId);
    if (!guild) {
      console.error(`[VerificationDispatcher] Guild ${guildId} not found.`);
      return;
    }

    const channelId = config.verify.channelId;
    if (!channelId) return;

    const channel = guild.channels.cache.get(channelId);
    if (!channel || !channel.isTextBased()) {
      console.error(`[VerificationDispatcher] Channel ${channelId} not found or not text-based.`);
      return;
    }

    const button = new ButtonBuilder()
      .setCustomId('verify_me')
      .setLabel(config.verify.buttonLabel || 'تفعيل الحساب')
      .setStyle(mapButtonStyle(config.verify.buttonColor || 'Success'));

    if (config.verify.buttonEmoji) {
      button.setEmoji(config.verify.buttonEmoji);
    }

    const row = new ActionRowBuilder().addComponents(button);

    const verifyData = config.verify.componentsV2 || {
      mode: config.verify.mode || (config.verify.type === 'text' ? 'text_only' : config.verify.type === 'image' ? 'image_only' : (config.verify.isComponentsV2 === false ? 'classic' : 'v2')),
      title: config.verify.embedTitle || '',
      description: config.verify.embedDescription || '',
      content: config.verify.content,
      color: config.verify.embedColor || '#5865F2',
      thumbnailUrl: config.verify.imageUrl,
      imageUrl: config.verify.bannerUrl || config.verify.imageUrl,
    };
    if (config.verify.mode && !verifyData.mode) {
      verifyData.mode = config.verify.mode;
    }

    const payload = buildDiscordMessagePayload(verifyData, {}, config.verify.embedTitle || 'تفعيل الحساب');
    appendToContainer(payload, [row]);

    await channel.send(payload);

    console.log(`[VerificationDispatcher] Successfully dispatched verify panel to guild ${guildId} channel ${channelId}`);
  } catch (e) {
    console.error('[VerificationDispatcher] failed to send verify panel:', e.message);
  }
}

module.exports = {
  sendVerificationPanel,
};
