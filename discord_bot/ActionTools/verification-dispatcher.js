'use strict';

const { ContainerBuilder, TextDisplayBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');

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

    const colorInt = config.verify.embedColor ? parseInt(config.verify.embedColor.replace('#', ''), 16) : 0x5865F2;
    const container = new ContainerBuilder()
      .setAccentColor(isNaN(colorInt) ? 0x5865F2 : colorInt);

    if (config.verify.embedTitle) {
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(config.verify.embedTitle)
      );
      container.addSeparatorComponents(s => s.setSpacing(1));
    }

    if (config.verify.embedDescription) {
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(config.verify.embedDescription)
      );
    }

    if (config.verify.imageUrl) {
      // In discord.js V2 components, setThumbnail/setImage can be attached via sections or custom structures
      // Let's attach thumbnail if we have thumbnail/image
      const { ThumbnailBuilder } = require('discord.js');
      container.setThumbnailAccessory(new ThumbnailBuilder().setURL(config.verify.imageUrl));
    }

    const button = new ButtonBuilder()
      .setCustomId('verify_me')
      .setLabel(config.verify.buttonLabel || 'تفعيل الحساب')
      .setStyle(mapButtonStyle(config.verify.buttonColor || 'Success'));

    if (config.verify.buttonEmoji) {
      button.setEmoji(config.verify.buttonEmoji);
    }

    const row = new ActionRowBuilder().addComponents(button);

    // Send the verification message
    await channel.send({
      components: [container, row],
      flags: MessageFlags.IsComponentsV2
    });

    console.log(`[VerificationDispatcher] Successfully dispatched verify panel to guild ${guildId} channel ${channelId}`);
  } catch (e) {
    console.error('[VerificationDispatcher] failed to send verify panel:', e.message);
  }
}

module.exports = {
  sendVerificationPanel,
};
