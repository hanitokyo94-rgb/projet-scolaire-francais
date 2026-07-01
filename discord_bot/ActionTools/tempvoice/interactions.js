'use strict';
const {
    PermissionFlagsBits,
    ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder,
    UserSelectMenuBuilder, MessageFlags,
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

// Main entry — returns true if this interaction was a temp-voice interaction.
async function handleInteraction(interaction) {
    const id = interaction.customId;
    if (!id || !id.startsWith('tv_')) return false;

    // Modal submissions: tv_modal_<action>_<channelId>
    if (interaction.isModalSubmit() && id.startsWith('tv_modal_')) {
        await handleModalSubmit(interaction);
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
            case 'transfer': await openTransfer(interaction, targetChannelId); break;
            case 'invite': await openInvite(interaction, targetChannelId); break;
            case 'kick':   await openKick(interaction, targetChannelId); break;
            case 'delete': await deleteRoom(interaction, channel, msgs); break;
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
    return reply(interaction, '✅ تم.');
}

async function openTransfer(interaction, channelId) {
    const row = new ActionRowBuilder().addComponents(
        new UserSelectMenuBuilder().setCustomId(`tv_pick_transfer_${channelId}`).setPlaceholder('اختر المالك الجديد').setMaxValues(1)
    );
    await interaction.reply({ content: '👑 اختر العضو لنقل الملكية إليه:', components: [row], ephemeral: true });
}

async function openInvite(interaction, channelId) {
    const row = new ActionRowBuilder().addComponents(
        new UserSelectMenuBuilder().setCustomId(`tv_pick_invite_${channelId}`).setPlaceholder('اختر العضو للدعوة').setMaxValues(1)
    );
    await interaction.reply({ content: '➕ اختر العضو لدعوته للروم:', components: [row], ephemeral: true });
}

async function openKick(interaction, channelId) {
    const row = new ActionRowBuilder().addComponents(
        new UserSelectMenuBuilder().setCustomId(`tv_pick_kick_${channelId}`).setPlaceholder('اختر العضو للطرد').setMaxValues(1)
    );
    await interaction.reply({ content: '➖ اختر العضو لطرده من الروم:', components: [row], ephemeral: true });
}

// Handle the user-select menus opened above (customId: tv_pick_<action>_<channelId>)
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
            return interaction.update({ content: `➕ تمت دعوة <@${targetId}>.`, components: [] });
        }
        if (action === 'kick') {
            const member = await guild.members.fetch(targetId).catch(() => null);
            if (member && member.voice?.channelId === channelId) {
                await member.voice.disconnect().catch(() => {});
            }
            await channel.permissionOverwrites.edit(targetId, { Connect: false }).catch(() => {});
            return interaction.update({ content: `➖ تم طرد <@${targetId}>.`, components: [] });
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

module.exports = { handleInteraction, handleUserSelect, parseId };
