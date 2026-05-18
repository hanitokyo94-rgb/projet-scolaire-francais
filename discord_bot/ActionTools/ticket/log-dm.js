const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    AttachmentBuilder,
    MessageFlags,
} = require('discord.js');
const { loadTickets, formatDuration } = require('./utils');
const { collectTranscript, generateHtmlTranscript } = require('./transcript');

async function sendLogToLogChannel(client, guild, guildData, ticketData, channel, panelId = null) {
    try {
        const resolvedPanelId = panelId || ticketData?.panelId;
        let logChannelId = null;

        if (guildData.configs && Array.isArray(guildData.configs)) {
            const panel = resolvedPanelId
                ? guildData.configs.find(p => p.id === resolvedPanelId)
                : null;
            logChannelId = panel?.config?.logChannel
                || guildData.configs.find(p => p.config?.logChannel)?.config?.logChannel
                || null;
        } else {
            logChannelId = guildData.config?.logChannel || null;
        }

        if (!logChannelId) return;

        const logChannel = await guild.channels.fetch(logChannelId).catch(() => null);
        if (!logChannel) return;

        const duration = ticketData?.openedAt ? formatDuration(Date.now() - ticketData.openedAt) : 'غير معروف';
        const claimersText = ticketData?.claimedBy?.length > 0
            ? ticketData.claimedBy.map(id => `<@${id}>`).join(', ')
            : 'لم يتم الاستلام';

        const openedTs = ticketData?.openedAt ? `<t:${Math.floor(ticketData.openedAt / 1000)}:F>` : 'غير معروف';
        const closedTs = `<t:${Math.floor(Date.now() / 1000)}:F>`;

        const { messages } = await collectTranscript(channel, ticketData, guild.name);
        const iconUrl = guild.iconURL({ dynamic: true, size: 128 }) || undefined;
        const htmlBuffer = generateHtmlTranscript(messages, ticketData, guild, iconUrl);
        const htmlAttachment = new AttachmentBuilder(htmlBuffer, { name: `transcript-${channel.name}.html` });

        const htmlMsg = await logChannel.send({ files: [htmlAttachment] }).catch(() => null);
        const transcriptUrl = htmlMsg?.attachments?.first()?.url || null;

        const logText =
            `## 🔒 تذكرة مغلقة\n\n` +
            `📋 **القناة:** \`#${channel.name}\`\n` +
            `👤 **الفاتح:** <@${ticketData?.userId}>\n` +
            `🏷️ **النوع:** ${ticketData?.optionLabel || 'غير محدد'}\n` +
            `🙋‍♂️ **فريق الدعم:** ${claimersText}\n\n` +
            `🕐 **فُتحت:** ${openedTs}\n` +
            `🕒 **أُغلقت:** ${closedTs}\n` +
            `⏱️ **المدة:** ${duration}`;

        const logContainer = new ContainerBuilder()
            .setAccentColor(0xED4245)
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(logText))
            .addSeparatorComponents(s => s.setSpacing(1))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# 📄 الترانسكريبت مرفق بالأعلى`)
            );

        if (transcriptUrl) {
            logContainer.addActionRowComponents(
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setLabel('📄 عرض الترانسكريبت')
                        .setStyle(ButtonStyle.Link)
                        .setURL(transcriptUrl)
                        .setEmoji('🌐')
                )
            );
        }

        await logChannel.send({
            components: [logContainer],
            flags: MessageFlags.IsComponentsV2
        });
    } catch (e) {
        console.error('[LogChannel Error]', e.message);
    }
}

async function sendCloseDM(client, ticketData, channelName, guildName) {
    try {
        const owner = await client.users.fetch(ticketData.userId).catch(() => null);
        if (!owner) return;

        const duration = formatDuration(Date.now() - ticketData.openedAt);
        const claimersText = ticketData.claimedBy && ticketData.claimedBy.length > 0
            ? ticketData.claimedBy.map(id => `<@${id}>`).join(', ')
            : 'لم يتم الاستلام';

        const closeContainer = new ContainerBuilder()
            .setAccentColor(0x5865F2)
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent('## 🎫 تم إغلاق تذكرتك')
            )
            .addSeparatorComponents(s => s.setSpacing(1))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `📋 **اسم التذكرة:** ${channelName || 'غير معروف'}\n` +
                    `🏷️ **نوع التذكرة:** ${ticketData.optionLabel || 'غير محدد'}\n` +
                    `🏠 **السيرفر:** ${guildName || 'غير معروف'}`
                )
            )
            .addSeparatorComponents(s => s.setSpacing(1))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `🕐 **وقت الفتح:** <t:${Math.floor(ticketData.openedAt / 1000)}:F>\n` +
                    `🕒 **وقت الإغلاق:** <t:${Math.floor(Date.now() / 1000)}:F>\n` +
                    `⏱️ **المدة:** ${duration}\n` +
                    `🙋‍♂️ **الدعم الفني:** ${claimersText}`
                )
            )
            .addSeparatorComponents(s => s.setSpacing(1))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent('-# ⭐ قيّم تجربتك بالضغط على النجوم أدناه')
            );

        const rateRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ticket_rate_1').setLabel('⭐').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('ticket_rate_2').setLabel('⭐⭐').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('ticket_rate_3').setLabel('⭐⭐⭐').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('ticket_rate_4').setLabel('⭐⭐⭐⭐').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('ticket_rate_5').setLabel('⭐⭐⭐⭐⭐').setStyle(ButtonStyle.Success)
        );
        closeContainer.addActionRowComponents(rateRow);

        await owner.send({ components: [closeContainer], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
    } catch (e) {
        console.error('[CloseDM Error]', e);
    }
}

module.exports = {
    sendLogToLogChannel,
    sendCloseDM,
};
