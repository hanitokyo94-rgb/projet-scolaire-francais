'use strict';
const {
    PermissionFlagsBits,
    ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder,
    UserSelectMenuBuilder, StringSelectMenuBuilder,
    ButtonBuilder, ButtonStyle,
} = require('discord.js');
const { getConfig } = require('./config');
const state = require('./state');

// Parse a `tv_<action>_<channelId>` customId. Action may contain underscores
// (e.g. music_play), so split off the trailing channelId.
function parseId(customId) {
    if (!customId || !customId.startsWith('tv_')) return null;
    const rest = customId.slice(3); // after "tv_"
    const lastUnderscore = rest.lastIndexOf('_');
    if (lastUnderscore === -1) return null;
    return {
        action: rest.slice(0, lastUnderscore),
        channelId: rest.slice(lastUnderscore + 1),
    };
}

// Knock decision buttons carry TWO ids: tv_knock_<ok|no>_<roomId>_<userId>
function parseKnockId(customId) {
    if (!customId) return null;
    const m = /^tv_knock_(ok|no)_(\d+)_(\d+)$/.exec(customId);
    if (!m) return null;
    return { decision: m[1], channelId: m[2], userId: m[3] };
}

function isOwnerOrAdmin(interaction, room) {
    if (!room) return false;
    if (interaction.user.id === room.ownerId) return true;
    return interaction.member?.permissions?.has(PermissionFlagsBits.ManageChannels) || false;
}

async function reply(interaction, content) {
    if (interaction.replied || interaction.deferred) {
        return interaction.followUp({ content, ephemeral: true }).catch(() => {});
    }
    return interaction.reply({ content, ephemeral: true }).catch(() => {});
}

// Current state of an @everyone deny-flag on the channel overwrites.
function everyoneDenied(channel, guild, flag) {
    const ow = channel.permissionOverwrites?.cache?.get(guild.roles.everyone.id);
    return Boolean(ow?.deny?.has(flag));
}

// ─── Owner-only helpers ──────────────────────────────────────────────────────

async function setLock(channel, guild, locked) {
    await channel.permissionOverwrites.edit(guild.roles.everyone, { Connect: locked ? false : null });
}

async function openLimitModal(interaction, channelId) {
    const modal = new ModalBuilder()
        .setCustomId(`tv_modal_limit_${channelId}`)
        .setTitle('تحديد الحد الأقصى');
    modal.addComponents(new ActionRowBuilder().addComponents(
        new TextInputBuilder()
            .setCustomId('value')
            .setLabel('عدد الأعضاء (0 = بلا حد، حتى 99)')
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
            .setMaxLength(2)
    ));
    await interaction.showModal(modal);
}

async function openRenameModal(interaction, channelId) {
    const modal = new ModalBuilder()
        .setCustomId(`tv_modal_rename_${channelId}`)
        .setTitle('تغيير اسم الروم');
    modal.addComponents(new ActionRowBuilder().addComponents(
        new TextInputBuilder()
            .setCustomId('value')
            .setLabel('الاسم الجديد')
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
            .setMaxLength(90)
    ));
    await interaction.showModal(modal);
}

async function openBitrateModal(interaction, channelId) {
    const modal = new ModalBuilder()
        .setCustomId(`tv_modal_bitrate_${channelId}`)
        .setTitle('جودة صوت الروم');
    modal.addComponents(new ActionRowBuilder().addComponents(
        new TextInputBuilder()
            .setCustomId('value')
            .setLabel('الجودة بالكيلوبت (8 - 96)')
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
            .setMaxLength(3)
            .setValue('64')
    ));
    await interaction.showModal(modal);
}

async function openStatusModal(interaction, channelId) {
    const modal = new ModalBuilder()
        .setCustomId(`tv_modal_status_${channelId}`)
        .setTitle('حالة الروم');
    modal.addComponents(new ActionRowBuilder().addComponents(
        new TextInputBuilder()
            .setCustomId('value')
            .setLabel('اكتب الحالة (اتركها فارغة لحذفها)')
            .setStyle(TextInputStyle.Short)
            .setRequired(false)
            .setMaxLength(200)
    ));
    await interaction.showModal(modal);
}

// Shared user-select opener for trust/untrust/invite/uninvite/kick/block/unblock.
async function openUserPick(interaction, channelId, action, placeholder, prompt) {
    const row = new ActionRowBuilder().addComponents(
        new UserSelectMenuBuilder().setCustomId(`tv_pick_${action}_${channelId}`).setPlaceholder(placeholder).setMaxValues(1)
    );
    await interaction.reply({ content: prompt, components: [row], ephemeral: true });
}

const REGION_OPTIONS = [
    ['automatic', 'تلقائي - الأفضل'],
    ['europe', 'أوروبا'],
    ['us-east', 'أمريكا الشرقية'],
    ['us-west', 'أمريكا الغربية'],
    ['us-central', 'أمريكا الوسطى'],
    ['us-south', 'أمريكا الجنوبية'],
    ['brazil', 'البرازيل'],
    ['singapore', 'سنغافورة'],
    ['japan', 'اليابان'],
    ['south-korea', 'كوريا الجنوبية'],
    ['hongkong', 'هونغ كونغ'],
    ['india', 'الهند'],
    ['sydney', 'سيدني'],
    ['south-africa', 'جنوب أفريقيا'],
    ['russia', 'روسيا'],
];

async function openRegionSelect(interaction, channelId) {
    const row = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId(`tv_pick_region_${channelId}`)
            .setPlaceholder('🌐 اختر منطقة الروم')
            .addOptions(REGION_OPTIONS.map(([value, label]) => ({ label, value })))
    );
    await interaction.reply({ content: '🌐 اختر منطقة الروم الصوتي:', components: [row], ephemeral: true });
}

// ─── Knock (request to join — available to NON-owners) ───────────────────────

async function handleKnock(interaction, channel, room) {
    if (interaction.user.id === room.ownerId) {
        return reply(interaction, '👑 أنت مالك هذا الروم.');
    }
    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`tv_knock_ok_${channel.id}_${interaction.user.id}`)
            .setLabel('قبول')
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId(`tv_knock_no_${channel.id}_${interaction.user.id}`)
            .setLabel('رفض')
            .setStyle(ButtonStyle.Danger),
    );
    await channel.send({
        content: `✊ <@${room.ownerId}> — <@${interaction.user.id}> يطلب الإذن بالدخول إلى رومك.`,
        components: [row],
        allowedMentions: { users: [room.ownerId] },
    }).catch(() => {});
    return reply(interaction, '✅ تم إرسال طلب الدخول إلى مالك الروم.');
}

// Accept/Deny buttons on the knock request card (owner/admin only).
async function handleKnockDecision(interaction) {
    const parsed = parseKnockId(interaction.customId);
    if (!parsed) return false;
    const { decision, channelId, userId } = parsed;

    const guild = interaction.guild;
    const channel = guild?.channels?.cache.get(channelId) || await guild?.channels?.fetch(channelId).catch(() => null);
    const room = state.getRoom(channelId);

    if (!channel || !room) {
        return interaction.update({ content: '🗑️ الروم لم يعد موجوداً.', components: [] }).catch(() => {});
    }
    if (!isOwnerOrAdmin(interaction, room)) {
        return interaction.reply({ content: '❌ فقط مالك الروم يمكنه الرد على طلبات الدخول.', ephemeral: true }).catch(() => {});
    }

    if (decision === 'ok') {
        await channel.permissionOverwrites.edit(userId, { Connect: true, ViewChannel: true }).catch(() => {});
        await interaction.update({ content: `✅ تم قبول <@${userId}> — يمكنه الدخول إلى الروم الآن.`, components: [] }).catch(() => {});
    } else {
        await interaction.update({ content: `❌ تم رفض طلب <@${userId}>.`, components: [] }).catch(() => {});
    }
    return true;
}

// ─── Claim (available to NON-owners while the real owner is gone) ────────────

async function handleClaim(interaction, channel, room, guild) {
    if (interaction.user.id === room.ownerId) {
        return reply(interaction, '👑 أنت بالفعل مالك هذا الروم.');
    }
    const ownerMember = await guild.members.fetch(room.ownerId).catch(() => null);
    if (ownerMember?.voice?.channelId === channel.id) {
        return reply(interaction, '❌ لا يمكن استلام الملكية — المالك الحالي ما زال داخل الروم.');
    }
    if (interaction.member?.voice?.channelId !== channel.id) {
        return reply(interaction, '❌ يجب أن تكون داخل الروم لتستلم الملكية.');
    }
    // Demote the old owner, promote the claimer.
    await channel.permissionOverwrites.edit(room.ownerId, {
        ManageChannels: null, MoveMembers: null, MuteMembers: null,
    }).catch(() => {});
    await channel.permissionOverwrites.edit(interaction.user.id, {
        Connect: true, ViewChannel: true, ManageChannels: true, MoveMembers: true, MuteMembers: true,
    }).catch(() => {});
    state.setOwner(channel.id, interaction.user.id);
    return reply(interaction, '👑 تم استلام ملكية الروم.');
}

// ─── Reset room to defaults ──────────────────────────────────────────────────

async function resetRoom(interaction, channel, room, config, guild) {
    const ownerMember = await guild.members.fetch(room.ownerId).catch(() => null);
    const displayName = ownerMember?.displayName || ownerMember?.user?.username || 'الروم';
    const template = config.defaults?.nameTemplate || 'روم {user}';
    const name = template
        .replace(/\{user\}/g, displayName)
        .replace(/\{username\}/g, ownerMember?.user?.username || displayName)
        .slice(0, 100) || `روم ${displayName}`;

    const defaults = config.defaults || {};
    await channel.setName(name).catch(() => {});
    await channel.setUserLimit(Math.min(99, Math.max(0, Number(defaults.userLimit) || 0))).catch(() => {});
    await channel.setBitrate(Math.max(8000, Math.min(384000, Number(defaults.bitrate) || 64000))).catch(() => {});
    // Unlock + make visible + open chat again (owner overwrite stays intact).
    await channel.permissionOverwrites.edit(guild.roles.everyone, {
        Connect: null, ViewChannel: null, SendMessages: null,
    }).catch(() => {});
    try { await channel.setNSFW(false); } catch (e) { /* optional */ }
    try { await channel.setStatus(null); } catch (e) { /* optional */ }
    return reply(interaction, `🧹 تمت إعادة ضبط الروم (${name}).`);
}

// ─── Main button entry ───────────────────────────────────────────────────────

// Main entry — returns true if this interaction was a temp-voice interaction.
async function handleInteraction(interaction) {
    const id = interaction.customId;
    if (!id || !id.startsWith('tv_')) return false;

    // Modal submissions: tv_modal_<action>_<channelId>
    if (interaction.isModalSubmit && interaction.isModalSubmit() && id.startsWith('tv_modal_')) {
        await handleModalSubmit(interaction);
        return true;
    }

    // Knock accept/deny buttons (dual-id shape, parsed separately).
    if (parseKnockId(id)) {
        await handleKnockDecision(interaction);
        return true;
    }

    const parsed = parseId(id);
    if (!parsed) return false;
    const { action, channelId } = parsed;

    const guild = interaction.guild;
    let targetChannelId = channelId;
    let room = state.getRoom(channelId);

    if (channelId === 'fixed') {
        const userRoom = Array.from(state.activeRooms.entries()).find(
            ([_, r]) => r.guildId === guild.id && r.ownerId === interaction.user.id
        );
        if (!userRoom) {
            await reply(interaction, '❌ ليس لديك روم صوتي نشط حالياً لتقوم بالتحكم به.');
            return true;
        }
        targetChannelId = userRoom[0];
        room = userRoom[1];
    }

    const channel = guild?.channels?.cache.get(targetChannelId) || await guild?.channels?.fetch(targetChannelId).catch(() => null);
    const config = await getConfig(guild.id);
    const msgs = config.messages || {};

    if (!channel) {
        await reply(interaction, msgs.deleted || '🗑️ الروم لم يعد موجوداً.');
        return true;
    }
    if (!room) {
        await reply(interaction, '❌ هذا الروم لم يعد مُدار من النظام.');
        return true;
    }

    // Knock and claim are FOR non-owners — they carry their own permission
    // logic and must bypass the owner check below.
    if (action === 'knock') {
        await handleKnock(interaction, channel, room);
        return true;
    }
    if (action === 'claim') {
        await handleClaim(interaction, channel, room, guild);
        return true;
    }

    if (!isOwnerOrAdmin(interaction, room)) {
        await reply(interaction, msgs.noPermission || '❌ لا تملك صلاحية.');
        return true;
    }

    try {
        switch (action) {
            case 'lock':   await setLock(channel, guild, true);  await reply(interaction, '🔒 تم قفل الروم.'); break;
            case 'unlock': await setLock(channel, guild, false); await reply(interaction, '🔓 تم فتح الروم.'); break;
            case 'limit':  await openLimitModal(interaction, targetChannelId); break;
            case 'rename': await openRenameModal(interaction, targetChannelId); break;
            case 'bitrate': await openBitrateModal(interaction, targetChannelId); break;
            case 'status': await openStatusModal(interaction, targetChannelId); break;
            case 'region': await openRegionSelect(interaction, targetChannelId); break;
            case 'transfer': await openUserPick(interaction, targetChannelId, 'transfer', 'اختر المالك الجديد', '👑 اختر العضو لنقل الملكية إليه:'); break;
            case 'invite': await openUserPick(interaction, targetChannelId, 'invite', 'اختر العضو للدعوة', '📨 اختر العضو لدعوته للروم:'); break;
            case 'uninvite': await openUserPick(interaction, targetChannelId, 'uninvite', 'اختر العضو لإلغاء دعوته', '🚪 اختر العضو لإلغاء دعوته من الروم:'); break;
            case 'kick':   await openUserPick(interaction, targetChannelId, 'kick', 'اختر العضو للطرد', '👢 اختر العضو لطرده من الروم:'); break;
            case 'trust':  await openUserPick(interaction, targetChannelId, 'trust', 'اختر عضواً لمنحه الوثوق', '🤝 اختر عضواً لمنحه صلاحية الدخول والتكلم:'); break;
            case 'untrust': await openUserPick(interaction, targetChannelId, 'untrust', 'اختر عضواً لإلغاء وثوقه', '🙅 اختر عضواً لإلغاء الوثوق منه:'); break;
            case 'block':  await openUserPick(interaction, targetChannelId, 'block', 'اختر عضواً لحظره', '🚫 اختر عضواً لحظره من الروم:'); break;
            case 'unblock': await openUserPick(interaction, targetChannelId, 'unblock', 'اختر عضواً لإلغاء حظره', '✅ اختر عضواً لإلغاء حظره من الروم:'); break;
            case 'reset':  await resetRoom(interaction, channel, room, config, guild); break;
            case 'delete': await deleteRoom(interaction, channel, msgs); break;
            case 'privacy': {
                const hidden = everyoneDenied(channel, guild, PermissionFlagsBits.ViewChannel);
                await channel.permissionOverwrites.edit(guild.roles.everyone, { ViewChannel: hidden ? null : false });
                await reply(interaction, hidden ? '👁️ أصبح الروم ظاهراً في قائمة القنوات.' : '🙈 تم إخفاء الروم من قائمة القنوات (الخصوصية).');
                break;
            }
            case 'ghost': {
                const ghosted = everyoneDenied(channel, guild, PermissionFlagsBits.ViewChannel) && everyoneDenied(channel, guild, PermissionFlagsBits.Connect);
                await channel.permissionOverwrites.edit(guild.roles.everyone, ghosted
                    ? { ViewChannel: null, Connect: null }
                    : { ViewChannel: false, Connect: false });
                await reply(interaction, ghosted ? '👻 تم إلغاء وضع الشبح — الروم مرئي وقابل للانضمام.' : '👻 تم تفعيل وضع الشبح — الروم مخفي ومغلق عن الجميع.');
                break;
            }
            case 'text_chat': {
                const muted = everyoneDenied(channel, guild, PermissionFlagsBits.SendMessages);
                await channel.permissionOverwrites.edit(guild.roles.everyone, { SendMessages: muted ? null : false });
                await reply(interaction, muted ? '💬 تم فتح الشات الكتابي للجميع.' : '🔇 تم كتم الشات الكتابي للجميع.');
                break;
            }
            case 'nsfw': {
                const next = !channel.nsfw;
                await channel.setNSFW(next);
                await reply(interaction, next ? '🔞 تم تعليم الروم كمحتوى حساس.' : '👁️ تم إلغاء تعليم المحتوى الحساس.');
                break;
            }
            case 'music_play':
            case 'music_pause':
            case 'music_skip':
            case 'vol_up':
            case 'vol_down':
                await reply(interaction, '🎵 ميزة الموسيقى ستتوفر قريباً.');
                break;
            default:
                await reply(interaction, '❓ إجراء غير معروف.');
        }
    } catch (e) {
        console.error('[TempVoice Interaction Error]', e.message);
        await reply(interaction, '❌ حدث خطأ أثناء تنفيذ الإجراء.');
    }
    return true;
}

async function handleModalSubmit(interaction) {
    // tv_modal_<action>_<channelId>
    const rest = interaction.customId.slice('tv_modal_'.length);
    const lastUnderscore = rest.lastIndexOf('_');
    const action = rest.slice(0, lastUnderscore);
    const channelId = rest.slice(lastUnderscore + 1);

    const guild = interaction.guild;
    const channel = guild?.channels?.cache.get(channelId) || await guild?.channels?.fetch(channelId).catch(() => null);
    const room = state.getRoom(channelId);
    const config = await getConfig(guild.id);
    const msgs = config.messages || {};

    if (!channel || !room || !isOwnerOrAdmin(interaction, room)) {
        return reply(interaction, msgs.noPermission || '❌ لا تملك صلاحية.');
    }

    const value = interaction.fields.getTextInputValue('value');

    if (action === 'limit') {
        let n = parseInt(value, 10);
        if (isNaN(n) || n < 0) n = 0;
        if (n > 99) n = 99;
        await channel.setUserLimit(n);
        return reply(interaction, `${msgs.limitChanged || '👥 تم تحديث الحد.'} (${n === 0 ? 'بلا حد' : n})`);
    }
    if (action === 'rename') {
        const name = value.trim().slice(0, 90) || channel.name;
        await channel.setName(name);
        return reply(interaction, `✏️ تم تغيير الاسم إلى **${name}**.`);
    }
    if (action === 'bitrate') {
        let n = parseInt(value, 10);
        if (isNaN(n)) n = 64;
        n = Math.max(8, Math.min(96, n));
        try {
            await channel.setBitrate(n * 1000);
            return reply(interaction, `📶 تم تحديث جودة الصوت إلى **${n}kbps**.`);
        } catch (e) {
            return reply(interaction, '❌ تعذر تعيين الجودة — قد تكون القيمة أعلى من الحد المسموح به في سيرفرك.');
        }
    }
    if (action === 'status') {
        const text = (value || '').trim().slice(0, 200);
        try {
            await channel.setStatus(text ? text : null);
            return reply(interaction, text ? `💬 تم تحديث حالة الروم.` : '💬 تم حذف حالة الروم.');
        } catch (e) {
            return reply(interaction, '❌ تعذر تعيين الحالة — تأكد من صلاحيات البوت (إدارة القنوات).');
        }
    }
    return reply(interaction, '✅ تم.');
}

// Handle the select menus opened from the panel buttons
// (customId: tv_pick_<action>_<channelId>; user selects + region string select)
async function handleUserSelect(interaction) {
    const id = interaction.customId;
    if (!id || !id.startsWith('tv_pick_')) return false;
    const rest = id.slice('tv_pick_'.length);
    const lastUnderscore = rest.lastIndexOf('_');
    const action = rest.slice(0, lastUnderscore);
    const channelId = rest.slice(lastUnderscore + 1);

    const guild = interaction.guild;
    const channel = guild?.channels?.cache.get(channelId) || await guild?.channels?.fetch(channelId).catch(() => null);
    const room = state.getRoom(channelId);
    const config = await getConfig(guild.id);
    const msgs = config.messages || {};

    if (!channel || !room || !isOwnerOrAdmin(interaction, room)) {
        return interaction.update({ content: msgs.noPermission || '❌ لا تملك صلاحية.', components: [] }).catch(() => {});
    }

    const targetId = interaction.values?.[0];
    if (!targetId) return interaction.update({ content: '❌ لم يتم اختيار عضو.', components: [] }).catch(() => {});

    try {
        if (action === 'transfer') {
            state.setOwner(channelId, targetId);
            await channel.permissionOverwrites.edit(targetId, { Connect: true, ManageChannels: true }).catch(() => {});
            return interaction.update({ content: `${msgs.transferred || '👑 تم نقل الملكية.'} → <@${targetId}>`, components: [] });
        }
        if (action === 'invite') {
            await channel.permissionOverwrites.edit(targetId, { Connect: true, ViewChannel: true });
            return interaction.update({ content: `📨 تمت دعوة <@${targetId}>.`, components: [] });
        }
        if (action === 'uninvite') {
            await channel.permissionOverwrites.edit(targetId, { Connect: null, ViewChannel: null, Speak: null }).catch(() => {});
            return interaction.update({ content: `🚪 تم إلغاء دعوة <@${targetId}>.`, components: [] });
        }
        if (action === 'kick') {
            const member = await guild.members.fetch(targetId).catch(() => null);
            if (member && member.voice?.channelId === channelId) {
                await member.voice.disconnect().catch(() => {});
            }
            await channel.permissionOverwrites.edit(targetId, { Connect: false }).catch(() => {});
            return interaction.update({ content: `👢 تم طرد <@${targetId}>.`, components: [] });
        }
        if (action === 'trust') {
            await channel.permissionOverwrites.edit(targetId, { Connect: true, ViewChannel: true, Speak: true });
            return interaction.update({ content: `🤝 تم منح <@${targetId}> الوثوق.`, components: [] });
        }
        if (action === 'untrust') {
            await channel.permissionOverwrites.edit(targetId, { Connect: null, ViewChannel: null, Speak: null }).catch(() => {});
            return interaction.update({ content: `🙅 تم إلغاء وثوق <@${targetId}>.`, components: [] });
        }
        if (action === 'block') {
            const member = await guild.members.fetch(targetId).catch(() => null);
            if (member && member.voice?.channelId === channelId) {
                await member.voice.disconnect().catch(() => {});
            }
            await channel.permissionOverwrites.edit(targetId, { Connect: false, ViewChannel: false }).catch(() => {});
            return interaction.update({ content: `🚫 تم حظر <@${targetId}> من الروم.`, components: [] });
        }
        if (action === 'unblock') {
            await channel.permissionOverwrites.edit(targetId, { Connect: null, ViewChannel: null }).catch(() => {});
            return interaction.update({ content: `✅ تم إلغاء حظر <@${targetId}>.`, components: [] });
        }
        if (action === 'region') {
            const region = targetId === 'automatic' ? null : targetId;
            await channel.setRTCRegion(region);
            return interaction.update({ content: `🌐 تم تحديث منطقة الروم.`, components: [] });
        }
    } catch (e) {
        console.error('[TempVoice UserSelect Error]', e.message);
        return interaction.update({ content: '❌ حدث خطأ.', components: [] }).catch(() => {});
    }
    return true;
}

async function deleteRoom(interaction, channel, msgs) {
    await reply(interaction, msgs.deleted || '🗑️ تم حذف الروم.');
    state.removeRoom(channel.id);
    await channel.delete().catch(() => {});
}

module.exports = { handleInteraction, handleUserSelect, parseId, parseKnockId };
