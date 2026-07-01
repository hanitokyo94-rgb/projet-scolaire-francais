const { ChannelType, PermissionFlagsBits } = require('discord.js');
const { getConfig } = require('../ActionTools/tempvoice/config');
const { buildControlPanel } = require('../ActionTools/tempvoice/components');
const state = require('../ActionTools/tempvoice/state');

// Guard against double-creation if voiceStateUpdate fires twice quickly.
const creating = new Set(); // userId

function resolveRoomName(template, member) {
    const username = member.displayName || member.user.username || 'User';
    return (template || 'روم {user}')
        .replace(/\{user\}/g, username)
        .replace(/\{username\}/g, member.user.username || username)
        .slice(0, 100) || `روم ${username}`;
}

async function createTempRoom(member, config) {
    const guild = member.guild;
    const defaults = config.defaults || {};

    const overwrites = [
        {
            id: member.id,
            allow: [
                PermissionFlagsBits.Connect,
                PermissionFlagsBits.ManageChannels,
                PermissionFlagsBits.MoveMembers,
                PermissionFlagsBits.MuteMembers,
            ],
        },
    ];
    if (defaults.locked) {
        overwrites.push({ id: guild.roles.everyone.id, deny: [PermissionFlagsBits.Connect] });
    }

    const channel = await guild.channels.create({
        name: resolveRoomName(defaults.nameTemplate, member),
        type: ChannelType.GuildVoice,
        parent: config.categoryId || null,
        userLimit: Math.min(99, Math.max(0, Number(defaults.userLimit) || 0)),
        bitrate: Math.max(8000, Number(defaults.bitrate) || 64000),
        permissionOverwrites: overwrites,
    });

    state.addRoom(channel.id, { guildId: guild.id, ownerId: member.id });

    // Move the member into their new room.
    await member.voice.setChannel(channel).catch(() => {});

    // Send the control panel into the voice channel's built-in text chat.
    try {
        const panel = buildControlPanel(config, channel, member.id);
        const created = config.messages?.created;
        await channel.send({ ...panel });
        if (created) await channel.send({ content: `${created} <@${member.id}>`, allowedMentions: { users: [] } }).catch(() => {});
    } catch (e) {
        console.error('[TempVoice] failed to send control panel:', e.message);
    }

    return channel;
}

async function maybeDeleteRoom(channel) {
    if (!channel || !state.isTempRoom(channel.id)) return;
    // Delete when the room is empty.
    const count = channel.members?.filter(m => !m.user.bot).size ?? channel.members?.size ?? 0;
    if (count === 0) {
        state.removeRoom(channel.id);
        await channel.delete().catch(() => {});
    }
}

module.exports = function (client, state_unused) {
    client.on('voiceStateUpdate', async (oldState, newState) => {
        try {
            const guild = newState.guild || oldState.guild;
            if (!guild) return;

            const config = await getConfig(guild.id);
            if (!config.enabled) {
                // Still clean up any temp rooms that emptied while disabled.
                if (oldState.channelId && oldState.channelId !== newState.channelId) {
                    await maybeDeleteRoom(oldState.channel);
                }
                return;
            }

            const joinedCreate =
                newState.channelId &&
                newState.channelId === config.joinToCreateChannelId &&
                oldState.channelId !== newState.channelId;

            // 1. Joined the "Join to Create" channel → make a room.
            if (joinedCreate) {
                const member = newState.member;
                if (member && !creating.has(member.id)) {
                    creating.add(member.id);
                    try {
                        await createTempRoom(member, config);
                    } catch (e) {
                        console.error('[TempVoice] createTempRoom error:', e.message);
                    } finally {
                        creating.delete(member.id);
                    }
                }
            }

            // 2. Left a temp room (or switched away) → delete if now empty.
            if (oldState.channelId && oldState.channelId !== newState.channelId) {
                await maybeDeleteRoom(oldState.channel);
            }
        } catch (e) {
            console.error('[VoiceHandler Error]', e.message);
        }
    });
};
