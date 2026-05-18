const {
    ChannelType,
    PermissionFlagsBits,
    ContainerBuilder,
    TextDisplayBuilder,
    SectionBuilder,
    ThumbnailBuilder,
    MessageFlags,
} = require('discord.js');
const { resolveChannelName } = require('./utils');
const { buildTicketContainer } = require('./components');

async function createTicketChannel(interaction, guildData, config, selectedOption, panelId, optionIndex) {
    const permissionOverwrites = [
        { id: interaction.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
        {
            id: interaction.user.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks]
        },
    ];

    if (selectedOption.role) {
        permissionOverwrites.push({
            id: selectedOption.role,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks]
        });
    }

    const claimRoles = config?.claimRoles || [];
    for (const roleId of claimRoles) {
        if (roleId !== selectedOption.role) {
            permissionOverwrites.push({
                id: roleId,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks]
            });
        }
    }

    const channelName = resolveChannelName(selectedOption.nameFormat, interaction.user, selectedOption);
    const channel = await interaction.guild.channels.create({
        name: channelName,
        type: ChannelType.GuildText,
        parent: selectedOption.category || null,
        permissionOverwrites
    });

    return channel;
}

async function sendWelcomeMessage(interaction, channel, config, selectedOption, answers) {
    const { container } = buildTicketContainer(config, selectedOption, `${interaction.user}`, answers, false);

    const mentionParts = [`${interaction.user}`];
    if (selectedOption.role) mentionParts.push(`<@&${selectedOption.role}>`);
    const mentionRoles = config?.mentionRoles || [];
    for (const roleId of mentionRoles) {
        if (roleId !== selectedOption.role) mentionParts.push(`<@&${roleId}>`);
    }

    const mentionDisplay = new TextDisplayBuilder().setContent(mentionParts.join(' | '));

    const msg = await channel.send({
        components: [mentionDisplay, container],
        flags: MessageFlags.IsComponentsV2
    });
    return msg;
}

module.exports = {
    createTicketChannel,
    sendWelcomeMessage,
};
