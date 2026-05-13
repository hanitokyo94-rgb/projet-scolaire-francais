/**
 * ═══════════════════════════════════════════════════════════════
 *  MUSIC PANEL — لوحة تحكم الموسيقى
 *  تصميم Canvas: أسود / أبيض / برتقالي — بدون Embed
 * ═══════════════════════════════════════════════════════════════
 */

const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    AttachmentBuilder,
} = require('discord.js');
const { createCanvas, loadImage } = require('canvas');
const path = require('path');
const fs   = require('fs');

const PLAYLISTS_PATH = path.join(__dirname, 'data', 'playlists.json');

// ══════════════════════════════════════════════════════════════
//  Playlist Storage
// ══════════════════════════════════════════════════════════════

function loadPlaylists() {
    try {
        if (!fs.existsSync(PLAYLISTS_PATH)) return {};
        return JSON.parse(fs.readFileSync(PLAYLISTS_PATH, 'utf8'));
    } catch { return {}; }
}

function savePlaylists(data) {
    try {
        fs.mkdirSync(path.dirname(PLAYLISTS_PATH), { recursive: true });
        fs.writeFileSync(PLAYLISTS_PATH, JSON.stringify(data, null, 2));
    } catch (e) { console.error('[Playlists] Save error:', e.message); }
}

function getUserPlaylists(userId) {
    const all = loadPlaylists();
    if (!all[userId]) all[userId] = { favorites: [], lists: {} };
    return all[userId];
}

function addToFavorites(userId, track) {
    const all = loadPlaylists();
    if (!all[userId]) all[userId] = { favorites: [], lists: {} };
    const existing = all[userId].favorites.find(t => t.title === track.title);
    if (!existing) {
        all[userId].favorites.unshift({
            title:      track.title,
            author:     track.author     || null,
            duration:   track.durationStr || '?',
            artworkUrl: track.artworkUrl  || null,
        });
    }
    savePlaylists(all);
}

function addToPlaylist(userId, listName, track) {
    const all = loadPlaylists();
    if (!all[userId]) all[userId] = { favorites: [], lists: {} };
    if (!all[userId].lists[listName]) all[userId].lists[listName] = [];
    const existing = all[userId].lists[listName].find(t => t.title === track.title);
    if (!existing) {
        all[userId].lists[listName].push({
            title:      track.title,
            author:     track.author     || null,
            duration:   track.durationStr || '?',
            artworkUrl: track.artworkUrl  || null,
        });
    }
    savePlaylists(all);
    return all[userId].lists[listName].length;
}

function createPlaylist(userId, listName) {
    const all = loadPlaylists();
    if (!all[userId]) all[userId] = { favorites: [], lists: {} };
    if (!all[userId].lists[listName]) all[userId].lists[listName] = [];
    savePlaylists(all);
}

// ══════════════════════════════════════════════════════════════
//  Canvas Helpers
// ══════════════════════════════════════════════════════════════

function rrPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}

function drawWaveform(ctx, x, y, width, paused) {
    const bars    = 32;
    const barW    = 5;
    const totalSp = width - bars * barW;
    const gap     = totalSp / (bars - 1);
    const maxH    = 24;

    for (let i = 0; i < bars; i++) {
        const wave  = 0.4 + Math.sin(i * 0.55) * 0.28 + Math.sin(i * 1.3) * 0.18 + Math.sin(i * 2.2) * 0.08;
        const h     = Math.max(3, Math.round(maxH * Math.min(1, Math.abs(wave))));
        const bx    = x + i * (barW + gap);
        const by    = y - h / 2;
        const ratio = i / bars;

        if (paused) {
            ctx.fillStyle = '#2A2A2A';
        } else if (ratio < 0.35) {
            ctx.fillStyle = '#FF6600';
        } else if (ratio < 0.68) {
            ctx.fillStyle = '#FF8833';
        } else {
            ctx.fillStyle = '#FFAA55';
        }

        rrPath(ctx, bx, by, barW, h, 2);
        ctx.fill();
    }
}

async function drawArtwork(ctx, artworkUrl, x, y, size) {
    if (artworkUrl) {
        try {
            const img = await loadImage(artworkUrl);
            ctx.save();
            rrPath(ctx, x, y, size, size, 14);
            ctx.clip();
            ctx.drawImage(img, x, y, size, size);
            ctx.restore();
            return;
        } catch {}
    }
    // Placeholder — gradient circle with music icon
    const grad = ctx.createRadialGradient(x + size / 2, y + size / 2, 0, x + size / 2, y + size / 2, size / 2);
    grad.addColorStop(0, '#2A1800');
    grad.addColorStop(1, '#0D0D0D');
    ctx.fillStyle = grad;
    rrPath(ctx, x, y, size, size, 14);
    ctx.fill();

    ctx.fillStyle      = '#FF6600';
    ctx.font           = `${Math.round(size * 0.42)}px Arial`;
    ctx.textAlign      = 'center';
    ctx.textBaseline   = 'middle';
    ctx.fillText('♪', x + size / 2, y + size / 2 + 6);
    ctx.textAlign      = 'left';
    ctx.textBaseline   = 'alphabetic';
}

// ══════════════════════════════════════════════════════════════
//  Main Canvas Card Generator
// ══════════════════════════════════════════════════════════════

async function generateSongCard(trackInfo, paused = false) {
    const W = 720, H = 240;
    const canvas = createCanvas(W, H);
    const ctx    = canvas.getContext('2d');

    const { title, author, requester, durationStr, artworkUrl } = trackInfo;

    // ── Background ────────────────────────────────────────────
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0,   '#0F0F0F');
    bgGrad.addColorStop(0.5, '#131210');
    bgGrad.addColorStop(1,   '#1A1105');
    ctx.fillStyle = bgGrad;
    rrPath(ctx, 0, 0, W, H, 18);
    ctx.fill();

    // ── Left orange accent bar ─────────────────────────────────
    const accentGrad = ctx.createLinearGradient(0, 0, 0, H);
    accentGrad.addColorStop(0,   '#FF6600');
    accentGrad.addColorStop(0.5, '#FF8833');
    accentGrad.addColorStop(1,   'rgba(255,102,0,0.15)');
    ctx.fillStyle = accentGrad;
    rrPath(ctx, 0, 0, 5, H, 3);
    ctx.fill();

    // ── Artwork ────────────────────────────────────────────────
    const artX = 22, artY = 24, artSize = 192;
    await drawArtwork(ctx, artworkUrl, artX, artY, artSize);

    // Orange glow border
    ctx.save();
    ctx.shadowColor = '#FF6600';
    ctx.shadowBlur  = 18;
    ctx.strokeStyle = 'rgba(255,102,0,0.75)';
    ctx.lineWidth   = 2;
    rrPath(ctx, artX, artY, artSize, artSize, 14);
    ctx.stroke();
    ctx.restore();

    // ── Text area (right side) ─────────────────────────────────
    const TX = artX + artSize + 22; // ≈ 236
    const TW = W - TX - 20;         // ≈ 464

    // Status badge
    const isPlay  = !paused;
    const badge   = isPlay ? '▶   يُشغَّل الآن' : '⏸   موقوف';
    const badgeW  = isPlay ? 135 : 95;
    ctx.fillStyle = isPlay ? '#FF6600' : '#3A3A3A';
    rrPath(ctx, TX, 26, badgeW, 26, 7);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font      = 'bold 12px Arial';
    ctx.fillText(badge, TX + 10, 43);

    // Song title
    const t = (title || 'أغنية');
    const shortTitle = t.length > 38 ? t.slice(0, 38) + '…' : t;
    ctx.fillStyle = '#FFFFFF';
    ctx.font      = 'bold 22px Arial';
    ctx.fillText(shortTitle, TX, 93);

    // Artist name
    if (author) {
        const a = author.length > 46 ? author.slice(0, 46) + '…' : author;
        ctx.fillStyle = '#BBBBBB';
        ctx.font      = '15px Arial';
        ctx.fillText(a, TX, 118);
    }

    // Requester
    ctx.fillStyle = '#777777';
    ctx.font      = '13px Arial';
    ctx.fillText(`طُلبت بواسطة: ${requester || 'مجهول'}`, TX, 143);

    // Duration — orange accent
    ctx.fillStyle = '#FF6600';
    ctx.font      = 'bold 14px Arial';
    ctx.fillText(`⏱  ${durationStr || '?'}`, TX, 167);

    // ── Waveform ──────────────────────────────────────────────
    drawWaveform(ctx, TX, 196, TW, paused);

    // ── Bottom orange separator line ──────────────────────────
    const lineGrad = ctx.createLinearGradient(TX, 0, W - 18, 0);
    lineGrad.addColorStop(0,   '#FF6600');
    lineGrad.addColorStop(0.6, '#FF8833');
    lineGrad.addColorStop(1,   'rgba(255,102,0,0.05)');
    ctx.strokeStyle = lineGrad;
    ctx.lineWidth   = 2;
    ctx.beginPath();
    ctx.moveTo(TX, H - 8);
    ctx.lineTo(W - 18, H - 8);
    ctx.stroke();

    return canvas.toBuffer('image/png');
}

// ══════════════════════════════════════════════════════════════
//  Discord Components
// ══════════════════════════════════════════════════════════════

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

function buildPlaylistSelect(userId) {
    const userData = getUserPlaylists(userId);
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

// ══════════════════════════════════════════════════════════════
//  Panel Builder — Canvas only (no Embed)
// ══════════════════════════════════════════════════════════════

async function buildMusicPanel(guildId, userId, trackInfo, paused = false) {
    try {
        const imgBuffer  = await generateSongCard(trackInfo, paused);
        const attachment = new AttachmentBuilder(imgBuffer, { name: 'now_playing.png' });
        const btnRow     = buildMusicButtons(guildId, paused);
        const selectRow  = buildPlaylistSelect(userId);

        return { embed: null, attachment, components: [btnRow, selectRow] };
    } catch (e) {
        console.error('[MusicPanel] Canvas error:', e.message);
        // Fallback: buttons only, no image
        const btnRow    = buildMusicButtons(guildId, paused);
        const selectRow = buildPlaylistSelect(userId);
        return { embed: null, attachment: null, components: [btnRow, selectRow] };
    }
}

// ══════════════════════════════════════════════════════════════
//  Button Interaction Handler
// ══════════════════════════════════════════════════════════════

async function handleMusicButton(interaction) {
    const id = interaction.customId;
    if (!id.startsWith('mp_')) return false;

    const {
        pauseMusic, resumeMusic, skipTrack, stopMusic, setVolume, getQueue,
    } = require('./music_lavalink');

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

// ══════════════════════════════════════════════════════════════
//  Select Menu Interaction Handler
// ══════════════════════════════════════════════════════════════

async function handleMusicSelect(interaction) {
    const id = interaction.customId;

    // ── Song picker sub-menu ─────────────────────────────────
    if (id.startsWith('mp_songsearch_')) {
        await interaction.deferUpdate().catch(() => {});
        const value   = interaction.values?.[0];
        const userId  = interaction.user?.id;
        const { playMusic } = require('./music_lavalink');

        const parts  = value.split('_');
        const index  = parseInt(parts[parts.length - 1]);
        const source = parts.slice(1, parts.length - 1).join('_');

        const userData = getUserPlaylists(userId);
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

    // ── Main playlist select ──────────────────────────────────
    if (!id.startsWith('mp_playlist_')) return false;

    const userId  = interaction.user?.id;
    const guildId = interaction.guild?.id;
    const value   = interaction.values?.[0];
    const { getQueue, playMusic } = require('./music_lavalink');
    const q     = getQueue?.(guildId);
    const track = q?.current;

    await interaction.deferUpdate().catch(() => {});

    // ── إضافة للمفضلة ────────────────────────────────────────
    if (value === 'fav_add') {
        if (!track) {
            await interaction.followUp({ content: '❌ لا توجد أغنية تُشغَّل الآن.', ephemeral: true }).catch(() => {});
            return true;
        }
        addToFavorites(userId, track);
        await interaction.followUp({ content: `❤️ أُضيفت **${track.title}** للمفضلة!`, ephemeral: true }).catch(() => {});
        return true;
    }

    // ── تشغيل المفضلة كلها ────────────────────────────────────
    if (value === 'fav_play_all') {
        const userData = getUserPlaylists(userId);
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

    // ── اختر من المفضلة ──────────────────────────────────────
    if (value === 'fav_pick') {
        const userData = getUserPlaylists(userId);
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

    // ── تشغيل قائمة كلها ─────────────────────────────────────
    if (value.startsWith('pl_play_')) {
        const listName = value.slice('pl_play_'.length);
        const userData = getUserPlaylists(userId);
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

    // ── اختر من قائمة ────────────────────────────────────────
    if (value.startsWith('pl_pick_')) {
        const listName = value.slice('pl_pick_'.length);
        const userData = getUserPlaylists(userId);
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

    // ── إضافة لقائمة موجودة ──────────────────────────────────
    if (value.startsWith('pl_add_')) {
        const listName = value.slice('pl_add_'.length);
        if (!track) {
            await interaction.followUp({ content: '❌ لا توجد أغنية تُشغَّل الآن.', ephemeral: true }).catch(() => {});
            return true;
        }
        const count = addToPlaylist(userId, listName, track);
        await interaction.followUp({
            content: `📃 أُضيفت **${track.title}** لـ **${listName}** (${count} أغنية)`,
            ephemeral: true,
        }).catch(() => {});
        return true;
    }

    // ── قائمة جديدة ──────────────────────────────────────────
    if (value === 'pl_new') {
        await interaction.followUp({
            content: '📝 أرسل اسم القائمة الجديدة في الدردشة:\nمثال: `playlist حمودي`',
            ephemeral: true,
        }).catch(() => {});

        const collector = interaction.channel.createMessageCollector({
            filter: m => m.author.id === userId,
            max: 1, time: 30_000,
        });
        collector.on('collect', m => {
            const name = m.content.trim().slice(0, 40);
            if (!name) return;
            createPlaylist(userId, name);
            m.reply(`✅ تم إنشاء قائمة **${name}**!`).catch(() => {});
            m.delete().catch(() => {});
        });
        return true;
    }

    return false;
}

// ══════════════════════════════════════════════════════════════
//  Update Panel after song change
// ══════════════════════════════════════════════════════════════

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
    buildMusicPanel,
    buildMusicButtons,
    buildPlaylistSelect,
    handleMusicButton,
    handleMusicSelect,
    updatePanelMessage,
    addToFavorites,
    addToPlaylist,
    getUserPlaylists,
    generateSongCard,
};
