'use strict';

const { buildMusicPanel, buildPlaylistSelect, buildSongSelect } = require('./components');
const { addToFavorites, addToPlaylist, createPlaylist, getUserPlaylists } = require('./storage');

async function handleMusicButton(interaction) {
    const id = interaction.customId;
    if (!id.startsWith('mp_')) return false;

    const {
        pauseMusic, resumeMusic, skipTrack, stopMusic, setVolume, getQueue,
    } = require('../lavalink');

    const guildId = interaction.guild?.id;
    const userId  = interaction.user?.id;

    await interaction.deferUpdate().catch(() => {});

    if (id.startsWith('mp_pause_')) {
        const q        = getQueue(guildId);
        const isPaused = q?.player?.paused;
        if (isPaused) await resumeMusic(guildId);
        else          await pauseMusic(guildId);

        const track = q?.current;
        if (track && interaction.message) {
            try {
                const panel = await buildMusicPanel(guildId, userId, track, !isPaused);
                if (panel) {
                    const opts = { components: panel.components };
                    if (panel.attachment) opts.files = [panel.attachment];
                    await interaction.message.edit(opts).catch(() => {});
                }
            } catch {}
        }
        return true;
    }

    if (id.startsWith('mp_skip_')) {
        await skipTrack(guildId);
        // playNext fires from the player 'end' event — wait a beat, then
        // redraw the canvas card (or show stopped if the queue ran dry).
        setTimeout(async () => {
            try {
                const q2    = getQueue(guildId);
                const track = q2?.current;
                if (track && interaction.message) {
                    const panel = await buildMusicPanel(guildId, userId, track, Boolean(q2.player?.paused));
                    if (panel) {
                        const opts = { components: panel.components };
                        if (panel.attachment) opts.files = [panel.attachment];
                        await interaction.message.edit(opts).catch(() => {});
                    }
                } else if (!q2?.tracks?.length && interaction.message) {
                    await interaction.message.edit({
                        content:    '⏹️ انتهت القائمة — ما صار فيه شيء يُشغَّل.',
                        files:      [],
                        components: [],
                    }).catch(() => {});
                }
            } catch {}
        }, 1500);
        return true;
    }

    if (id.startsWith('mp_stop_')) {
        await stopMusic(guildId);
        if (interaction.message) {
            await interaction.message.edit({
                content:    '⏹️ توقف التشغيل.',
                files:      [],
                embeds:     [],
                components: [],
            }).catch(() => {});
        }
        return true;
    }

    if (id.startsWith('mp_vup_')) {
        const q      = getQueue(guildId);
        const newVol = Math.min(100, (q?.volume || 100) + 10);
        await setVolume(guildId, newVol);
        return true;
    }

    if (id.startsWith('mp_vdn_')) {
        const q      = getQueue(guildId);
        const newVol = Math.max(0, (q?.volume || 100) - 10);
        await setVolume(guildId, newVol);
        return true;
    }

    return false;
}

async function handleMusicSelect(interaction) {
    const id = interaction.customId;

    if (id.startsWith('mp_songsearch_')) {
        await interaction.deferUpdate().catch(() => {});
        const value   = interaction.values?.[0];
        const userId  = interaction.user?.id;
        const { playMusic } = require('../lavalink');

        const parts  = value.split('_');
        const index  = parseInt(parts[parts.length - 1]);
        const source = parts.slice(1, parts.length - 1).join('_');

        const userData = await getUserPlaylists(userId);
        let song = null;
        if (source === 'fav') {
            song = userData.favorites?.[index];
        } else if (source.startsWith('pl_')) {
            const listName = source.slice(3);
            song = userData.lists?.[listName]?.[index];
        }

        if (!song) {
            await interaction.followUp({ content: '❌ لم أجد الأغنية.', ephemeral: true }).catch(() => {});
            return true;
        }

        const fakeMsg = {
            guild:   interaction.guild,
            member:  interaction.member,
            channel: interaction.channel,
            author:  { id: userId, username: interaction.user.username },
        };
        const result = await playMusic(fakeMsg, song.title, userId);
        await interaction.followUp({ content: result, ephemeral: true }).catch(() => {});
        return true;
    }

    if (!id.startsWith('mp_playlist_')) return false;

    const userId  = interaction.user?.id;
    const guildId = interaction.guild?.id;
    const value   = interaction.values?.[0];
    const { getQueue, playMusic } = require('../lavalink');
    const q     = getQueue?.(guildId);
    const track = q?.current;

    await interaction.deferUpdate().catch(() => {});

    if (value === 'fav_add') {
        if (!track) {
            await interaction.followUp({ content: '❌ لا توجد أغنية تُشغَّل الآن.', ephemeral: true }).catch(() => {});
            return true;
        }
        await addToFavorites(userId, track);
        await interaction.followUp({ content: `❤️ أُضيفت **${track.title}** للمفضلة!`, ephemeral: true }).catch(() => {});
        return true;
    }

    if (value === 'fav_play_all') {
        const userData = await getUserPlaylists(userId);
        const favs     = userData.favorites || [];
        if (!favs.length) {
            await interaction.followUp({ content: '📖 مفضلتك فارغة.', ephemeral: true }).catch(() => {});
            return true;
        }
        const fakeMsg = {
            guild: interaction.guild, member: interaction.member,
            channel: interaction.channel, author: { id: userId, username: interaction.user.username },
        };
        await playMusic(fakeMsg, favs[0].title, userId);
        if (favs.length > 1 && q?.player) {
            const remaining = favs.slice(1).map(f => ({
                identifier: null, title: f.title, author: f.author || null,
                duration: 0, durationStr: f.duration || '?',
                artworkUrl: f.artworkUrl || null, requester: interaction.user.username,
            }));
            q.tracks.push(...remaining);
        }
        await interaction.followUp({ content: `▶️ تشغيل المفضلة — **${favs.length} أغنية** 🎶`, ephemeral: true }).catch(() => {});
        return true;
    }

    if (value === 'fav_pick') {
        const userData = await getUserPlaylists(userId);
        const favs     = userData.favorites || [];
        if (!favs.length) {
            await interaction.followUp({ content: '📖 مفضلتك فارغة.', ephemeral: true }).catch(() => {});
            return true;
        }
        await interaction.followUp({
            content:    '🎵 اختر أغنية:',
            components: [buildSongSelect(userId, favs, 'fav')],
            ephemeral:  true,
        }).catch(() => {});
        return true;
    }

    if (value.startsWith('pl_play_')) {
        const listName = value.slice('pl_play_'.length);
        const userData = await getUserPlaylists(userId);
        const songs    = userData.lists?.[listName] || [];
        if (!songs.length) {
            await interaction.followUp({ content: `📋 **${listName}** فارغة.`, ephemeral: true }).catch(() => {});
            return true;
        }
        const fakeMsg = {
            guild: interaction.guild, member: interaction.member,
            channel: interaction.channel, author: { id: userId, username: interaction.user.username },
        };
        await playMusic(fakeMsg, songs[0].title, userId);
        if (songs.length > 1 && q?.player) {
            const remaining = songs.slice(1).map(f => ({
                identifier: null, title: f.title, author: f.author || null,
                duration: 0, durationStr: f.duration || '?',
                artworkUrl: f.artworkUrl || null, requester: interaction.user.username,
            }));
            q.tracks.push(...remaining);
        }
        await interaction.followUp({ content: `▶️ تشغيل **${listName}** — **${songs.length} أغنية** 🎶`, ephemeral: true }).catch(() => {});
        return true;
    }

    if (value.startsWith('pl_pick_')) {
        const listName = value.slice('pl_pick_'.length);
        const userData = await getUserPlaylists(userId);
        const songs    = userData.lists?.[listName] || [];
        if (!songs.length) {
            await interaction.followUp({ content: `📋 **${listName}** فارغة.`, ephemeral: true }).catch(() => {});
            return true;
        }
        await interaction.followUp({
            content:    `🎵 اختر من **${listName}**:`,
            components: [buildSongSelect(userId, songs, `pl_${listName}`)],
            ephemeral:  true,
        }).catch(() => {});
        return true;
    }

    if (value.startsWith('pl_add_')) {
        const listName = value.slice('pl_add_'.length);
        if (!track) {
            await interaction.followUp({ content: '❌ لا توجد أغنية تُشغَّل الآن.', ephemeral: true }).catch(() => {});
            return true;
        }
        const count = await addToPlaylist(userId, listName, track);
        await interaction.followUp({
            content: `📃 أُضيفت **${track.title}** لـ **${listName}** (${count} أغنية)`,
            ephemeral: true,
        }).catch(() => {});
        return true;
    }

    if (value === 'pl_new') {
        await interaction.followUp({
            content: '📝 أرسل اسم القائمة الجديدة في الدردشة:\nمثال: `playlist حمودي`',
            ephemeral: true,
        }).catch(() => {});

        const collector = interaction.channel.createMessageCollector({
            filter: m => m.author.id === userId,
            max: 1, time: 30_000,
        });
        collector.on('collect', async (m) => {
            const name = m.content.trim().slice(0, 40);
            if (!name) return;
            await createPlaylist(userId, name);
            m.reply(`✅ تم إنشاء قائمة **${name}**!`).catch(() => {});
            m.delete().catch(() => {});
        });
        return true;
    }

    return false;
}

async function updatePanelMessage(q, trackInfo) {
    if (!q?.panelMessage) return;
    try {
        const userId  = q.panelUserId  || 'unknown';
        const guildId = q.panelGuildId;
        const panel   = await buildMusicPanel(guildId, userId, trackInfo, false);
        if (!panel) return;

        const opts = { components: panel.components };
        if (panel.attachment) opts.files = [panel.attachment];

        await q.panelMessage.edit(opts).catch(() => {});
    } catch (e) {
        console.error('[MusicPanel] updatePanelMessage error:', e.message);
    }
}

module.exports = {
    handleMusicButton,
    handleMusicSelect,
    updatePanelMessage,
};
