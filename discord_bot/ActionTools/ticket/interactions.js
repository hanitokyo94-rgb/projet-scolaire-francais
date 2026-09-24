const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    AttachmentBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
} = require('discord.js');
const {
    loadTickets,
    saveGuildState,
    saveActiveTickets,
    resolveConfig,
    hasClaimRole,
    adjustPoints,
} = require('./utils');
const { buildTicketContainer } = require('./components');
const { createTicketChannel, sendWelcomeMessage } = require('./channel');
const { sendRatingToFeedbackChannel, collectTranscript, generateHtmlTranscript } = require('./transcript');
const { sendLogToLogChannel, sendCloseDM } = require('./log-dm');

// ── Cloud DB Migration: transcripts queue dispatch ───────────────────────────
let transcriptsQueue = null;
try {
    transcriptsQueue = require('../../../server/queues/setup.js').transcriptsQueue;
} catch { /* not yet available */ }

// Returns the user's still-existing open ticket entry, or null after pruning
// a stale entry whose channel was deleted outside the bot (manually or by a
// failed flow). Without this, a deleted channel blocks new tickets forever
// until the 5-minute idle sweep happens to run.
async function findExistingTicket(interaction, guildId, activeTickets, tickets) {
    const entry = Object.entries(activeTickets).find(([, data]) => data.userId === interaction.user.id);
    if (!entry) return null;

    const channelId = entry[0];
    const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
    if (channel) return entry;

    delete activeTickets[channelId];
    try { await saveActiveTickets(tickets, guildId, activeTickets); } catch { /* idle sweep will retry */ }
    return null;
}

async function handleInteraction(interaction) {

    // Every ticket-generated component uses a `ticket_` customId prefix — skip
    // everything else immediately (avoids a DB read on unrelated interactions).
    if (!interaction.customId || !interaction.customId.startsWith('ticket_')) return;

    // ── Rating (works in DMs and guilds) ──────────────────────
    if (interaction.isButton() && interaction.customId.startsWith('ticket_rate_') && !interaction.customId.endsWith('_done')) {
        const stars = parseInt(interaction.customId.replace('ticket_rate_', ''));
        const allTickets = await loadTickets();

        let requireFeedback = false;
        for (const [, gData] of Object.entries(allTickets)) {
            const { config } = resolveConfig(gData);
            if (config?.requireRatingFeedback) { requireFeedback = true; break; }
        }

        if (requireFeedback) {
            const modal = new ModalBuilder()
                .setCustomId(`ticket_rate_modal_${stars}`)
                .setTitle(`تقييمك: ${'⭐'.repeat(stars)} (${stars}/5)`);
            modal.addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('feedback_text')
                        .setLabel('💬 كيف كانت تجربتك؟')
                        .setStyle(TextInputStyle.Paragraph)
                        .setPlaceholder('اكتب تعليقك هنا...')
                        .setRequired(false)
                        .setMaxLength(500)
                )
            );
            await interaction.showModal(modal);
            return;
        }

        const starsText = '⭐'.repeat(stars);
        let ticketData = null;
        let staffId = null;

        // Ack first — sending to the feedback channel below can take longer
        // than Discord's 3-second interaction window.
        await interaction.deferUpdate().catch(() => {});

        for (const [gId, gData] of Object.entries(allTickets)) {
            if (gData.lastClosedTickets) {
                const found = gData.lastClosedTickets.find((t) => t.userId === interaction.user.id);
                if (found) {
                    ticketData = found;
                    staffId = found.claimedBy?.[0] || null;
                    await sendRatingToFeedbackChannel(interaction.client, gId, stars, found, staffId, '');
                    break;
                }
            }
        }

        if (!ticketData) {
            for (const [gId, gData] of Object.entries(allTickets)) {
                const { config } = resolveConfig(gData);
                if (config?.feedbackChannel) {
                    const fakeTicket = { userId: interaction.user.id, optionLabel: 'غير معروف', openedAt: Date.now() - 60000 };
                    await sendRatingToFeedbackChannel(interaction.client, gId, stars, fakeTicket, null, '');
                    break;
                }
            }
        }

        const disabledRow = new ActionRowBuilder().addComponents(
            [1,2,3,4,5].map(n =>
                new ButtonBuilder()
                    .setCustomId(`ticket_rate_${n}_done`)
                    .setLabel('⭐'.repeat(n))
                    .setStyle(n === stars ? ButtonStyle.Success : ButtonStyle.Secondary)
                    .setDisabled(true)
            )
        );
        await interaction.editReply({
            content: `شكراً على تقييمك! ${starsText} (${stars}/5)`,
            components: [disabledRow]
        }).catch(() => {});
        return;
    }

    // ── Rating modal (works in DMs) ───────────────────────────
    if (interaction.isModalSubmit() && interaction.customId.startsWith('ticket_rate_modal_')) {
        const stars = parseInt(interaction.customId.replace('ticket_rate_modal_', ''));
        const feedbackText = interaction.fields.getTextInputValue('feedback_text') || '';

        // Ack first — feedback-channel delivery must not race the 3s window.
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const allTickets = await loadTickets();
        let ticketData = null;
        let staffId = null;

        for (const [gId, gData] of Object.entries(allTickets)) {
            if (gData.lastClosedTickets) {
                const found = gData.lastClosedTickets.find((t) => t.userId === interaction.user.id);
                if (found) {
                    ticketData = found;
                    staffId = found.claimedBy?.[0] || null;
                    await sendRatingToFeedbackChannel(interaction.client, gId, stars, found, staffId, feedbackText);
                    break;
                }
            }
        }
        if (!ticketData) {
            for (const [gId, gData] of Object.entries(allTickets)) {
                const { config } = resolveConfig(gData);
                if (config?.feedbackChannel) {
                    const fakeTicket = { userId: interaction.user.id, optionLabel: 'غير معروف', openedAt: Date.now() - 60000 };
                    await sendRatingToFeedbackChannel(interaction.client, gId, stars, fakeTicket, null, feedbackText);
                    break;
                }
            }
        }

        await interaction.editReply({
            content: `✅ شكراً على تقييمك! ${'⭐'.repeat(stars)} (${stars}/5)${feedbackText ? '\nتم إرسال تعليقك.' : ''}`
        }).catch(() => {});
        return;
    }

    // ── Everything below needs guild ──────────────────────────
    if (!interaction.guild) return;

    const tickets = await loadTickets();
    const guildId = interaction.guild.id;
    const guildData = tickets[guildId];
    if (!guildData) return;

    let activeTickets = guildData.activeTickets || {};

    // ── Reassign silent select ────────────────────────────────
    if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_open_select' && interaction.values[0] === 'reassign') {
        await interaction.deferUpdate().catch(() => {});
        return;
    }

    // ── Execute reassign after type selection ─────────────────
    if (interaction.isStringSelectMenu() && interaction.customId.startsWith('ticket_reassign_select_')) {
        const targetChannelId = interaction.customId.replace('ticket_reassign_select_', '');
        const ticketData = activeTickets[targetChannelId];

        if (!ticketData || ticketData.userId !== interaction.user.id) {
            await interaction.update({ content: '❌ لم يتم العثور على تذكرتك.', components: [] }).catch(() => {});
            return;
        }

        const newOptionIndex = parseInt(interaction.values[0]);
        const { config } = resolveConfig(guildData, ticketData.panelId);
        const newOption = config?.options?.[newOptionIndex];

        if (!newOption) {
            await interaction.update({ content: '❌ الخيار غير موجود.', components: [] }).catch(() => {});
            return;
        }

        // Ack first — permission edits / parent move / save below can exceed 3s.
        await interaction.deferUpdate().catch(() => {});

        try {
            const ticketChannel = await interaction.guild.channels.fetch(targetChannelId).catch(() => null);
            if (!ticketChannel) {
                await interaction.editReply({ content: '❌ قناة التذكرة غير موجودة.', components: [] }).catch(() => {});
                return;
            }

            if (ticketData.roleId && ticketData.roleId !== newOption.role) {
                await ticketChannel.permissionOverwrites.delete(ticketData.roleId).catch(() => {});
            }
            if (newOption.role) {
                await ticketChannel.permissionOverwrites.edit(newOption.role, {
                    ViewChannel: true, SendMessages: true, AttachFiles: true, EmbedLinks: true
                });
            }
            if (newOption.category) {
                await ticketChannel.setParent(newOption.category, { lockPermissions: false }).catch(() => {});
            }

            ticketData.roleId = newOption.role || null;
            ticketData.optionLabel = newOption.label || 'تذكرة';
            ticketData.claimedBy = [];
            activeTickets[targetChannelId] = ticketData;
            await saveActiveTickets(tickets, guildId, activeTickets);

            const reassignContainer = new ContainerBuilder()
                .setAccentColor(0x5865F2)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `## 🔄 إعادة تعيين التذكرة\n` +
                        `تم تغيير نوع التذكرة إلى **${newOption.label}**\n` +
                        `👤 بواسطة: ${interaction.user}` +
                        (newOption.role ? `\n🛡️ فريق الدعم الجديد: <@&${newOption.role}>` : '')
                    )
                );

            const mentionContent = newOption.role ? `<@&${newOption.role}>` : '';
            if (mentionContent) {
                reassignContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(mentionContent));
            }
            await ticketChannel.send({ components: [reassignContainer], flags: MessageFlags.IsComponentsV2 });
            await interaction.editReply({ content: `✅ تم إعادة تعيين تذكرتك إلى **${newOption.label}** بنجاح!`, components: [] }).catch(() => {});
        } catch (e) {
            console.error('[Reassign Error]', e);
            await interaction.editReply({ content: '❌ حدث خطأ أثناء إعادة التعيين.', components: [] }).catch(() => {});
        }
        return;
    }

    // ── Modal questions when opening ticket ───────────────────
    if (interaction.isModalSubmit() && interaction.customId.startsWith('ticket_modal_open_')) {
        const parts = interaction.customId.replace('ticket_modal_open_', '').split('_');
        const panelId = parts.slice(0, -1).join('_');
        const optionIndex = parseInt(parts[parts.length - 1]);

        const { config } = resolveConfig(guildData, panelId || null);
        if (!config) return interaction.reply({ content: '❌ لم يتم العثور على الإعدادات.', flags: MessageFlags.Ephemeral });

        if (config.disabled) {
            return interaction.reply({ content: '⛔ هذه اللوحة معطلة حالياً ولا يمكن فتح تذاكر جديدة.', flags: MessageFlags.Ephemeral });
        }

        if (config.supportHours?.enabled) {
            const sh = config.supportHours;
            const tz = sh.timezone || 'Asia/Riyadh';
            const nowParts = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
            const weekdayRaw = nowParts.find(p => p.type === 'weekday')?.value || '';
            const hourRaw    = nowParts.find(p => p.type === 'hour')?.value   || '0';
            const minuteRaw  = nowParts.find(p => p.type === 'minute')?.value || '0';
            const DAY_KEYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
            const dayKey = DAY_KEYS.find(k => weekdayRaw.toLowerCase().startsWith(k.toLowerCase()));
            const dayConfig = dayKey ? sh.days?.[dayKey] : null;
            if (!dayConfig || !dayConfig.active) {
                return interaction.reply({ content: '⏰ الدعم غير متاح اليوم. يرجى المراجعة خلال أيام العمل.', flags: MessageFlags.Ephemeral });
            }
            const currentMinutes = parseInt(hourRaw) * 60 + parseInt(minuteRaw);
            const [startH, startM] = (dayConfig.start || '09:00').split(':').map(Number);
            const [endH,   endM]   = (dayConfig.end   || '22:00').split(':').map(Number);
            if (currentMinutes < startH * 60 + startM || currentMinutes >= endH * 60 + endM) {
                return interaction.reply({ content: `⏰ ساعات الدعم من **${dayConfig.start}** إلى **${dayConfig.end}** (${tz}).`, flags: MessageFlags.Ephemeral });
            }
        }

        const selectedOption = config.options?.[optionIndex];
        if (!selectedOption) return interaction.reply({ content: '❌ الخيار غير موجود.', flags: MessageFlags.Ephemeral });

        const existingTicket = await findExistingTicket(interaction, guildId, activeTickets, tickets);
        if (existingTicket) return interaction.reply({ content: `❌ لديك تذكرة مفتوحة بالفعل: <#${existingTicket[0]}>`, flags: MessageFlags.Ephemeral });

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const answers = [];
        const questions = selectedOption.modal?.questions || [];
        for (let qi = 0; qi < questions.length; qi++) {
            try {
                const val = interaction.fields.getTextInputValue(`q_${qi}`);
                answers.push({ question: questions[qi].label, answer: val });
            } catch (e) {}
        }

        try {
            const channel = await createTicketChannel(interaction, guildData, config, selectedOption, panelId, optionIndex);
            if (!channel) return;

            try {
                activeTickets[channel.id] = {
                    userId: interaction.user.id,
                    roleId: selectedOption.role || null,
                    panelId: panelId || null,
                    optionIndex: optionIndex,
                    optionLabel: selectedOption.label || 'تذكرة',
                    openedAt: Date.now(),
                    lastMessageAt: Date.now(),
                    claimedBy: [],
                    ownerNotifiedAt: null,
                    idleWarnSent: false,
                    answers
                };
                await saveActiveTickets(tickets, guildId, activeTickets);
            } catch (saveErr) {
                // Never leave an orphan channel behind when the state can't be
                // persisted (e.g. DB pool exhaustion) — claim/close would be dead.
                await channel.delete('ticket state save failed').catch(() => {});
                throw saveErr;
            }

            try {
                const welcomeMsg = await sendWelcomeMessage(interaction, channel, config, selectedOption, answers);
                if (welcomeMsg) {
                    activeTickets[channel.id].ticketMessageId = welcomeMsg.id;
                    await saveActiveTickets(tickets, guildId, activeTickets);
                }
            } catch (welcomeErr) {
                // Ticket is persisted — a failed welcome message shouldn't kill it.
                console.error('[Ticket Welcome Error]', welcomeErr);
            }
            await interaction.editReply({ content: `✅ تم فتح تذكرتك بنجاح: ${channel}` });
        } catch (e) {
            console.error('[Ticket Modal Open Error]', e);
            await interaction.editReply({ content: '❌ حدث خطأ أثناء إنشاء التذكرة.' });
        }
        return;
    }

    // ── Open ticket (button or select) ────────────────────────
    if (interaction.customId.startsWith('ticket_open_') || interaction.customId === 'ticket_open_select') {
        let optionIndex = 0;
        let panelId = null;

        if (interaction.isButton()) {
            const withoutPrefix = interaction.customId.replace('ticket_open_', '');
            const lastUnder = withoutPrefix.lastIndexOf('_');
            if (lastUnder > 0) {
                panelId = withoutPrefix.slice(0, lastUnder);
                optionIndex = parseInt(withoutPrefix.slice(lastUnder + 1)) || 0;
            } else {
                optionIndex = parseInt(withoutPrefix) || 0;
            }
        } else if (interaction.isStringSelectMenu()) {
            optionIndex = parseInt(interaction.values[0].replace('opt_', '')) || 0;
        }

        const { config } = resolveConfig(guildData, panelId);
        if (!config) return interaction.reply({ content: '❌ لم يتم العثور على إعدادات التذكرة.', flags: MessageFlags.Ephemeral });

        if (config.disabled) {
            return interaction.reply({
                content: '⛔ هذه اللوحة معطلة حالياً ولا يمكن فتح تذاكر جديدة.',
                flags: MessageFlags.Ephemeral
            });
        }

        if (config.supportHours?.enabled) {
            const sh = config.supportHours;
            const tz = sh.timezone || 'Asia/Riyadh';
            const now = new Date();

            const parts = new Intl.DateTimeFormat('en-US', {
                timeZone: tz,
                weekday: 'short',
                hour: '2-digit',
                minute: '2-digit',
                hour12: false
            }).formatToParts(now);

            const weekdayRaw = parts.find(p => p.type === 'weekday')?.value || '';
            const hourRaw    = parts.find(p => p.type === 'hour')?.value   || '0';
            const minuteRaw  = parts.find(p => p.type === 'minute')?.value || '0';

            const DAY_KEYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
            const dayKey = DAY_KEYS.find(k => weekdayRaw.toLowerCase().startsWith(k.toLowerCase()));
            const dayConfig = dayKey ? sh.days?.[dayKey] : null;

            if (!dayConfig || !dayConfig.active) {
                return interaction.reply({
                    content: '⏰ الدعم غير متاح اليوم. يرجى المراجعة خلال أيام العمل.',
                    flags: MessageFlags.Ephemeral
                });
            }

            const currentMinutes = parseInt(hourRaw) * 60 + parseInt(minuteRaw);
            const [startH, startM] = (dayConfig.start || '09:00').split(':').map(Number);
            const [endH,   endM]   = (dayConfig.end   || '22:00').split(':').map(Number);
            const startMinutes = startH * 60 + startM;
            const endMinutes   = endH   * 60 + endM;

            if (currentMinutes < startMinutes || currentMinutes >= endMinutes) {
                return interaction.reply({
                    content: `⏰ ساعات الدعم من **${dayConfig.start}** إلى **${dayConfig.end}** (${tz}).\nيرجى العودة خلال أوقات الدعم.`,
                    flags: MessageFlags.Ephemeral
                });
            }
        }

        const selectedOption = config.options?.[optionIndex];
        if (!selectedOption) return interaction.reply({ content: '❌ الخيار المحدد غير موجود.', flags: MessageFlags.Ephemeral });

        const existingTicket = await findExistingTicket(interaction, guildId, activeTickets, tickets);
        if (existingTicket) return interaction.reply({ content: `❌ لديك تذكرة مفتوحة بالفعل: <#${existingTicket[0]}>`, flags: MessageFlags.Ephemeral });

        if (selectedOption.modal?.enabled && selectedOption.modal.questions?.length > 0) {
            const modal = new ModalBuilder()
                .setCustomId(`ticket_modal_open_${panelId || 'default'}_${optionIndex}`)
                .setTitle((selectedOption.modal.title || selectedOption.label || 'فتح تذكرة').slice(0, 45));

            // Discord modals support up to five text inputs. The editor and executor
            // intentionally share this limit so saved questions are not silently dropped.
            const questions = selectedOption.modal.questions.slice(0, 5);
            for (let qi = 0; qi < questions.length; qi++) {
                const q = questions[qi];
                modal.addComponents(
                    new ActionRowBuilder().addComponents(
                        new TextInputBuilder()
                            .setCustomId(`q_${qi}`)
                            .setLabel((q.label || `سؤال ${qi + 1}`).slice(0, 45))
                            .setStyle(q.long ? TextInputStyle.Paragraph : TextInputStyle.Short)
                            .setPlaceholder((q.placeholder || '').slice(0, 100))
                            .setRequired(q.required !== false)
                            .setMaxLength(q.long ? 1000 : 200)
                    )
                );
            }

            await interaction.showModal(modal);
            return;
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        try {
            const channel = await createTicketChannel(interaction, guildData, config, selectedOption, panelId, optionIndex);
            if (!channel) return;

            try {
                activeTickets[channel.id] = {
                    userId: interaction.user.id,
                    roleId: selectedOption.role || null,
                    panelId: panelId,
                    optionIndex: optionIndex,
                    optionLabel: selectedOption.label || 'تذكرة',
                    openedAt: Date.now(),
                    lastMessageAt: Date.now(),
                    claimedBy: [],
                    ownerNotifiedAt: null,
                    idleWarnSent: false,
                    answers: []
                };
                await saveActiveTickets(tickets, guildId, activeTickets);
            } catch (saveErr) {
                // Never leave an orphan channel behind when the state can't be
                // persisted (e.g. DB pool exhaustion) — claim/close would be dead.
                await channel.delete('ticket state save failed').catch(() => {});
                throw saveErr;
            }

            try {
                const welcomeMsg = await sendWelcomeMessage(interaction, channel, config, selectedOption, []);
                if (welcomeMsg) {
                    activeTickets[channel.id].ticketMessageId = welcomeMsg.id;
                    await saveActiveTickets(tickets, guildId, activeTickets);
                }
            } catch (welcomeErr) {
                // Ticket is persisted — a failed welcome message shouldn't kill it.
                console.error('[Ticket Welcome Error]', welcomeErr);
            }
            await interaction.editReply({ content: `✅ تم فتح تذكرتك بنجاح: ${channel}` });
        } catch (e) {
            console.error('[Ticket Open Error]', e);
            await interaction.editReply({ content: '❌ حدث خطأ أثناء إنشاء التذكرة.' });
        }
        return;
    }

    // ── Claim ticket ──────────────────────────────────────────
    if (interaction.customId === 'ticket_claim') {
        const channelId = interaction.channel.id;
        const ticketData = activeTickets[channelId];
        if (!ticketData) return interaction.reply({ content: '❌ هذه ليست تذكرة نشطة.', flags: MessageFlags.Ephemeral });

        const { config } = resolveConfig(guildData, ticketData.panelId);
        const claimRoles = config?.claimRoles || [];

        if (!hasClaimRole(interaction.member, claimRoles, ticketData.roleId)) {
            return interaction.reply({ content: '❌ ليس لديك صلاحية استلام هذه التذكرة.', flags: MessageFlags.Ephemeral });
        }

        // Anti-farming: the ticket OPENER can never claim their own ticket —
        // otherwise a staff member could open → self-claim → close to mint
        // points forever. Claiming is for the support team, not the owner.
        if (ticketData.userId === interaction.user.id) {
            return interaction.reply({ content: '❌ لا يمكنك استلام تذكرتك الخاصة — الاستلام مخصص لفريق الدعم لحل مشكلتك.', flags: MessageFlags.Ephemeral });
        }

        if (ticketData.claimedBy?.includes(interaction.user.id)) {
            return interaction.reply({ content: '⚠️ لقد استلمت هذه التذكرة بالفعل.', flags: MessageFlags.Ephemeral });
        }

        if (!ticketData.claimedBy) ticketData.claimedBy = [];
        ticketData.claimedBy.push(interaction.user.id);

        // Ack first — save + points + welcome-message edit below can exceed 3s.
        await interaction.deferReply().catch(() => {});

        await saveActiveTickets(tickets, guildId, activeTickets);

        await adjustPoints(interaction.guild, guildId, interaction.user.id, config?.pointsSystem?.claimPoints || 1, config);

        const currentPoints = ((await loadTickets())[guildId]?.staffPoints?.[interaction.user.id]) || 0;
        const pointsMsg = config?.pointsSystem?.enabled ? ` | 🏆 نقاطك: **${currentPoints}**` : '';

        try {
            const selectedOption = config?.options?.[ticketData.optionIndex] || { label: ticketData.optionLabel };
            const result = buildTicketContainer(config, selectedOption, `<@${ticketData.userId}>`, ticketData.answers || [], true);
            const editTarget = ticketData.ticketMessageId
                ? await interaction.channel.messages.fetch(ticketData.ticketMessageId).catch(() => interaction.message)
                : interaction.message;

            if (result.isComponentsV2 === false) {
                await editTarget.edit({
                    content: `<@${ticketData.userId}>`,
                    embeds: result.embeds,
                    components: result.components
                });
            } else {
                await editTarget.edit({
                    components: [new TextDisplayBuilder().setContent(`<@${ticketData.userId}>`), result.container],
                    flags: MessageFlags.IsComponentsV2
                });
            }
            await interaction.editReply({ content: `🙋‍♂️ تم استلام التذكرة بواسطة ${interaction.user}${pointsMsg}` }).catch(() => {});
        } catch (e) {
            await interaction.editReply({ content: `🙋‍♂️ تم استلام التذكرة بواسطة ${interaction.user}${pointsMsg}` }).catch(() => {});
        }
        return;
    }

    // ── Unclaim ticket ────────────────────────────────────────
    if (interaction.customId === 'ticket_unclaim') {
        const channelId = interaction.channel.id;
        const ticketData = activeTickets[channelId];
        if (!ticketData) return interaction.reply({ content: '❌ هذه ليست تذكرة نشطة.', flags: MessageFlags.Ephemeral });

        if (!ticketData.claimedBy?.includes(interaction.user.id)) {
            return interaction.reply({ content: '❌ لم تقم باستلام هذه التذكرة.', flags: MessageFlags.Ephemeral });
        }

        ticketData.claimedBy = ticketData.claimedBy.filter(id => id !== interaction.user.id);
        const stillClaimed = ticketData.claimedBy.length > 0;

        // Ack first — save + points + welcome-message edit below can exceed 3s.
        await interaction.deferReply().catch(() => {});

        await saveActiveTickets(tickets, guildId, activeTickets);

        const { config } = resolveConfig(guildData, ticketData.panelId);
        await adjustPoints(interaction.guild, guildId, interaction.user.id, -(config?.pointsSystem?.claimPoints || 1), config);

        const currentPoints = ((await loadTickets())[guildId]?.staffPoints?.[interaction.user.id]) || 0;
        const pointsMsg = config?.pointsSystem?.enabled ? ` | 🏆 نقاطك: **${currentPoints}**` : '';

        try {
            const selectedOption = config?.options?.[ticketData.optionIndex] || { label: ticketData.optionLabel };
            const result = buildTicketContainer(config, selectedOption, `<@${ticketData.userId}>`, ticketData.answers || [], stillClaimed);
            const editTarget = ticketData.ticketMessageId
                ? await interaction.channel.messages.fetch(ticketData.ticketMessageId).catch(() => interaction.message)
                : interaction.message;

            if (result.isComponentsV2 === false) {
                await editTarget.edit({
                    content: `<@${ticketData.userId}>`,
                    embeds: result.embeds,
                    components: result.components
                });
            } else {
                await editTarget.edit({
                    components: [new TextDisplayBuilder().setContent(`<@${ticketData.userId}>`), result.container],
                    flags: MessageFlags.IsComponentsV2
                });
            }
            await interaction.editReply({ content: `↩️ تم إلغاء الاستلام بواسطة ${interaction.user}${pointsMsg}` }).catch(() => {});
        } catch (e) {
            await interaction.editReply({ content: `↩️ تم إلغاء الاستلام بواسطة ${interaction.user}${pointsMsg}` }).catch(() => {});
        }
        return;
    }

    // ── Features menu ─────────────────────────────────────────
    if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_features') {
        const channelId = interaction.channel.id;
        const ticketData = activeTickets[channelId];

        if (!ticketData) return interaction.reply({ content: '❌ هذه ليست تذكرة نشطة.', flags: MessageFlags.Ephemeral });

        const { config } = resolveConfig(guildData, ticketData.panelId);
        const claimRoles = config?.claimRoles || [];

        if (!hasClaimRole(interaction.member, claimRoles, ticketData.roleId)) {
            return interaction.reply({ content: '❌ ليس لديك صلاحية استخدام هذه الميزات.', flags: MessageFlags.Ephemeral });
        }

        const action = interaction.values[0];

        // Defensive: dead/legacy options (e.g. the agent-era "move/نقل") must
        // never fail silently — tell the user the action isn't supported.
        const { SUPPORTED_FEATURE_ACTIONS } = require('./components');
        if (!SUPPORTED_FEATURE_ACTIONS.includes(action)) {
            return interaction.reply({ content: '❌ هذا الخيار غير مدعوم حالياً.', flags: MessageFlags.Ephemeral }).catch(() => {});
        }

        if (action === 'add_member' || action === 'remove_member') {
            const isAdd = action === 'add_member';
            const modal = new ModalBuilder()
                .setCustomId(isAdd ? 'ticket_add_member' : 'ticket_remove_member')
                .setTitle(isAdd ? '➕ إضافة عضو للتذكرة' : '➖ إزالة عضو من التذكرة');
            modal.addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('user_id')
                        .setLabel('ID العضو')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('أدخل ID العضو هنا...')
                        .setRequired(true)
                        .setMaxLength(20)
                )
            );
            await interaction.showModal(modal).catch(() => {});
            return;
        }

        await interaction.deferUpdate().catch(() => {});

        if (action === 'close_ticket') {
            const client = interaction.client;
            const guild = interaction.guild;
            const guildName = guild.name;
            const channelName = interaction.channel.name;
            const closeChannel = interaction.channel;
            await interaction.followUp({ content: '🔒 سيتم إغلاق التذكرة خلال 5 ثوانٍ...' });
            setTimeout(async () => {
                try {
                    await sendCloseDM(client, ticketData, channelName, guildName);
                    const fresh = await loadTickets();
                    if (!fresh[guildId].lastClosedTickets) fresh[guildId].lastClosedTickets = [];
                    fresh[guildId].lastClosedTickets.unshift({ ...ticketData, closedAt: Date.now() });
                    fresh[guildId].lastClosedTickets = fresh[guildId].lastClosedTickets.slice(0, 20);
                    await sendLogToLogChannel(client, guild, fresh[guildId], ticketData, closeChannel);

                    // Dispatch async transcript save to BullMQ (non-blocking)
                    if (transcriptsQueue) {
                        try {
                            await transcriptsQueue.add('save-transcript', {
                                guildId,
                                channelId,
                                channelName,
                                guildName,
                                ticketData: { ...ticketData },
                            }, { attempts: 3, removeOnComplete: { age: 86400 } });
                        } catch { /* graceful degradation */ }
                    }

                    await closeChannel.delete();
                    if (fresh[guildId]) {
                        if (!fresh[guildId].activeTickets) fresh[guildId].activeTickets = {};
                        delete fresh[guildId].activeTickets[channelId];
                        // Guild-scoped write — never persists (or deletes) other rows.
                        await saveGuildState(guildId, fresh[guildId]);
                    }
                } catch (e) { console.error(e); }
            }, 5000);
            return;
        }

        if (action === 'transcript') {
            await interaction.followUp({ content: '📄 جاري توليد ترانسكريبت HTML...', flags: MessageFlags.Ephemeral });
            try {
                const { messages } = await collectTranscript(interaction.channel, ticketData, interaction.guild.name);
                const iconUrl = interaction.guild.iconURL({ dynamic: true, size: 128 }) || undefined;
                const htmlBuffer = generateHtmlTranscript(messages, ticketData, interaction.guild, iconUrl);
                const attachment = new AttachmentBuilder(htmlBuffer, { name: `transcript-${interaction.channel.name}.html` });
                await interaction.followUp({ content: '✅ **ترانسكريبت HTML جاهز:**', files: [attachment], flags: MessageFlags.Ephemeral });
            } catch (e) {
                console.error('[Transcript Error]', e.message);
                await interaction.followUp({ content: '❌ فشل توليد الترانسكريبت.', flags: MessageFlags.Ephemeral });
            }
            return;
        }

        if (action === 'come') {
            await interaction.followUp({
                content: `📣 لمناداة عضو، أرسل ID العضو هنا وسيتم إرسال الدعوة له تلقائياً.\n> اكتب: \`come <USER_ID>\``,
                flags: MessageFlags.Ephemeral
            }).catch(() => {});
            return;
        }
    }

    // ── Add/remove member modal ───────────────────────────────
    if (interaction.isModalSubmit()) {
        if (interaction.customId === 'ticket_add_member' || interaction.customId === 'ticket_remove_member') {
            const isAdd = interaction.customId === 'ticket_add_member';
            const userId = interaction.fields.getTextInputValue('user_id');

            // Ack first — member fetch + overwrite edit can exceed the 3s window.
            await interaction.deferReply().catch(() => {});

            try {
                const member = await interaction.guild.members.fetch(userId);
                if (isAdd) {
                    await interaction.channel.permissionOverwrites.edit(member, {
                        ViewChannel: true, SendMessages: true, AttachFiles: true, EmbedLinks: true
                    });
                    await interaction.editReply({ content: `✅ تم إضافة ${member} إلى التذكرة.` }).catch(() => {});
                } else {
                    await interaction.channel.permissionOverwrites.delete(member);
                    await interaction.editReply({ content: `❌ تم إزالة ${member} من التذكرة.` }).catch(() => {});
                }
            } catch (e) {
                await interaction.followUp({ content: '❌ لم يتم العثور على العضو أو حدث خطأ.', flags: MessageFlags.Ephemeral }).catch(() => {});
            }
            return;
        }

        if (interaction.customId === 'ticket_come_modal') {
            const userId = interaction.fields.getTextInputValue('come_user_id');

            // Ack first — member fetch + DM delivery can exceed the 3s window.
            await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => {});

            try {
                const target = await interaction.guild.members.fetch(userId);
                const channelLink = `https://discord.com/channels/${interaction.guild.id}/${interaction.channel.id}`;
                const linkBtn = new ButtonBuilder()
                    .setLabel('🚀 اذهب للتذكرة')
                    .setStyle(ButtonStyle.Link)
                    .setURL(channelLink);
                const linkRow = new ActionRowBuilder().addComponents(linkBtn);
                const comeContainer = new ContainerBuilder()
                    .setAccentColor(0xFEE75C)
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `## 📣 طلب حضور\n` +
                            `${interaction.user} يطلب حضورك في التذكرة.\n` +
                            `**السيرفر:** ${interaction.guild.name}\n` +
                            `**القناة:** #${interaction.channel.name}`
                        )
                    )
                    .addActionRowComponents(linkRow);
                await target.user.send({ components: [comeContainer], flags: MessageFlags.IsComponentsV2 });
                await interaction.editReply({ content: `✅ تم إرسال نداء لـ ${target}` }).catch(() => {});
            } catch (e) {
                await interaction.editReply({ content: '❌ لم يتم العثور على العضو أو تعذّر إرسال رسالة خاصة له.' }).catch(() => {});
            }
            return;
        }
    }

    // ── Close ticket ──────────────────────────────────────────
    if (interaction.customId === 'ticket_close') {
        const channelId = interaction.channel.id;
        const ticketData = activeTickets[channelId];
        const client = interaction.client;
        const guild = interaction.guild;
        const guildName = guild.name;
        const channelName = interaction.channel.name;
        const closeChannel = interaction.channel;

        await interaction.reply({ content: '🔒 سيتم إغلاق التذكرة خلال 5 ثوانٍ...' });
        setTimeout(async () => {
            try {
                if (ticketData) {
                    await sendCloseDM(client, ticketData, channelName, guildName);
                    const fresh = await loadTickets();
                    if (!fresh[guildId].lastClosedTickets) fresh[guildId].lastClosedTickets = [];
                    fresh[guildId].lastClosedTickets.unshift({ ...ticketData, closedAt: Date.now() });
                    fresh[guildId].lastClosedTickets = fresh[guildId].lastClosedTickets.slice(0, 20);
                    await sendLogToLogChannel(client, guild, fresh[guildId], ticketData, closeChannel);
                    if (fresh[guildId]) {
                        if (!fresh[guildId].activeTickets) fresh[guildId].activeTickets = {};
                        delete fresh[guildId].activeTickets[channelId];
                        // Guild-scoped write — never persists (or deletes) other rows.
                        await saveGuildState(guildId, fresh[guildId]);
                    }
                }
                await closeChannel.delete();
            } catch (e) { console.error(e); }
        }, 5000);
        return;
    }
}

module.exports = { execute: handleInteraction };
