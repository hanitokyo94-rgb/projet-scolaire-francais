'use strict';

const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    AttachmentBuilder,
} = require('discord.js');
const { getUserPlaylists } = require('./storage');
const { generateSongCard } = require('./canvas');

function buildMusicButtons(guildId, paused = false) {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`mp_pause_${guildId}`)
            .setLabel(paused ? '▶️ استئناف' : '⏸️ إيقاف')
            .setStyle(paused ? ButtonStyle.Success : ButtonStyle.Primary),
        new ButtonBuilder()
            .setCustomId(`mp_skip_${guildId}`)
            .setLabel('⏭️ التالية')
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(`mp_stop_${guildId}`)
            .setLabel('⏹️ إيقاف كلي')
            .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
            .setCustomId(`mp_vup_${guildId}`)
            .setLabel('🔊 +10')
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(`mp_vdn_${guildId}`)
            .setLabel('🔉 -10')
            .setStyle(ButtonStyle.Secondary),
    );
}

async function buildPlaylistSelect(userId) {
    const userData = await getUserPlaylists(userId);
    const options  = [];

    options.push({
        label:       '❤️ إضافة للمفضلة',
        description: 'أضف الأغنية الحالية لمفضلتك',
        value:       'fav_add',
    });

    const favCount = userData.favorites?.length || 0;
    if (favCount > 0) {
        options.push({
            label:       `▶️ تشغيل المفضلة كلها (${favCount})`,
            description: 'شغّل جميع أغاني مفضلتك بالترتيب',
            value:       'fav_play_all',
        });
        options.push({
            label:       '🎵 اختر أغنية من المفضلة',
            description: 'اختر أغنية محددة من مفضلتك',
            value:       'fav_pick',
        });
    }

    const listNames = Object.keys(userData.lists || {});
    for (const name of listNames.slice(0, 8)) {
        const count = userData.lists[name]?.length || 0;
        if (count > 0) {
            options.push({
                label:       `▶️ ${name} (${count} أغنية)`,
                description: `شغّل كل أغاني قائمة "${name}"`,
                value:       `pl_play_${name}`,
            });
            options.push({
                label:       `🎵 اختر من ${name}`,
                description: `اختر أغنية من قائمة "${name}"`,
                value:       `pl_pick_${name}`,
            });
        } else {
            options.push({
                label:       `➕ أضف لـ ${name}`,
                description: `أضف الأغنية الحالية لقائمة "${name}"`,
                value:       `pl_add_${name}`,
            });
        }
    }

    options.push({
        label:       '🆕 قائمة تشغيل جديدة',
        description: 'أنشئ قائمة تشغيل جديدة',
        value:       'pl_new',
    });

    return new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId(`mp_playlist_${userId}`)
            .setPlaceholder('🎧 المفضلة وقوائم التشغيل')
            .addOptions(options.slice(0, 25))
    );
}

function buildSongSelect(userId, songs, source) {
    const options = songs.slice(0, 25).map((t, i) => ({
        label:       `${i + 1}. ${(t.title || 'أغنية').slice(0, 90)}`,
        description: t.duration || t.durationStr || '?',
        value:       `song_${source}_${i}`,
    }));

    return new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId(`mp_songsearch_${userId}`)
            .setPlaceholder('🎵 اختر أغنية للتشغيل')
            .addOptions(options)
    );
}

async function buildMusicPanel(guildId, userId, trackInfo, paused = false) {
    try {
        const imgBuffer  = await generateSongCard(trackInfo, paused);
        const attachment = new AttachmentBuilder(imgBuffer, { name: 'now_playing.png' });
        const btnRow     = buildMusicButtons(guildId, paused);
        const selectRow  = await buildPlaylistSelect(userId);

        return { embed: null, attachment, components: [btnRow, selectRow] };
    } catch (e) {
        console.error('[MusicPanel] Canvas error:', e.message);
        const btnRow    = buildMusicButtons(guildId, paused);
        const selectRow = await buildPlaylistSelect(userId);
        return { embed: null, attachment: null, components: [btnRow, selectRow] };
    }
}

module.exports = {
    buildMusicButtons,
    buildPlaylistSelect,
    buildSongSelect,
    buildMusicPanel,
};
