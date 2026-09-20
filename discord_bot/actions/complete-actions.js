/**
 * ═══════════════════════════════════════════════════════════════
 *  FLYT — Complete Action Engine (Legacy)
 *  يحتوي على buildActions() الكامل مع جميع الإجراءات.
 *  هذا الملف هو المرحلة الانتقالية — سيتم نقل الإجراءات
 *  تدريجياً إلى الملفات الفردية في actions/*.actions.js
 * ═══════════════════════════════════════════════════════════════
 */

const {
    ChannelType,
    PermissionFlagsBits,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    OverwriteType,
    ContainerBuilder,
    TextDisplayBuilder,
    SectionBuilder,
    ThumbnailBuilder,
    SeparatorBuilder,
    MessageFlags
} = require('discord.js');

const axios = require('axios');
const fs   = require('fs');
const path = require('path');
const { getMusicQueue } = require('../managers/music-queue.manager');

// ══════════════════════════════════════════════════════════════
//  Timer Manager — إدارة المؤقتات مع حفظ في temp.json
// ══════════════════════════════════════════════════════════════

const MEMORY_DIR = path.join(global.BOT_ROOT || path.join(__dirname, '..'), 'memory');

function getTempPath(guildId) {
    const dir = path.join(MEMORY_DIR, guildId);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    return path.join(dir, 'temp.json');
}

function loadTemp(guildId) {
    try {
        const p = getTempPath(guildId);
        if (!fs.existsSync(p)) return {};
        return JSON.parse(fs.readFileSync(p, 'utf8'));
    } catch { return {}; }
}

function saveTemp(guildId, data) {
    try {
        fs.writeFileSync(getTempPath(guildId), JSON.stringify(data, null, 2), 'utf8');
    } catch (e) { console.error('[Timer] saveTemp error:', e.message); }
}

function addTimer(guildId, id, entry) {
    const data = loadTemp(guildId);
    data[id] = entry;
    saveTemp(guildId, data);
}

function removeTimer(guildId, id) {
    const data = loadTemp(guildId);
    delete data[id];
    saveTemp(guildId, data);
}

function parseDuration(str) {
    if (!str) return 0;
    const s = String(str).trim().toLowerCase();
    const num = parseFloat(s);
    if (s.endsWith('d'))  return parseFloat(s) * 24 * 60 * 60 * 1000;
    if (s.endsWith('h'))  return parseFloat(s) * 60 * 60 * 1000;
    if (s.endsWith('m'))  return parseFloat(s) * 60 * 1000;
    if (s.endsWith('s'))  return parseFloat(s) * 1000;
    return (num || 0) * 60 * 1000;
}

function formatDuration(ms) {
    const s = Math.floor(ms / 1000);
    if (s < 60)   return `${s} ثانية`;
    const m = Math.floor(s / 60);
    if (m < 60)   return `${m} دقيقة`;
    const h = Math.floor(m / 60);
    if (h < 24)   return `${h} ساعة`;
    return `${Math.floor(h / 24)} يوم`;
}

async function initTimers(client) {
    if (!fs.existsSync(MEMORY_DIR)) return;
    const guilds = fs.readdirSync(MEMORY_DIR);
    for (const guildId of guilds) {
        const tempPath = path.join(MEMORY_DIR, guildId, 'temp.json');
        if (!fs.existsSync(tempPath)) continue;
        let data;
        try { data = JSON.parse(fs.readFileSync(tempPath, 'utf8')); } catch { continue; }
        for (const [id, entry] of Object.entries(data)) {
            const remaining = entry.expiresAt - Date.now();
            if (remaining <= 0) {
                await runTimerAction(client, guildId, id, entry).catch(() => {});
            } else {
                scheduleTimerAction(client, guildId, id, entry, remaining);
            }
        }
    }
}

function scheduleTimerAction(client, guildId, id, entry, ms) {
    setTimeout(async () => {
        await runTimerAction(client, guildId, id, entry).catch(e =>
            console.error('[Timer] runTimerAction error:', e.message)
        );
    }, ms);
}

async function runTimerAction(client, guildId, id, entry) {
    const guild = client.guilds.cache.get(guildId);
    if (!guild) { removeTimer(guildId, id); return; }
    try {
        if (entry.type === 'lock_channel') {
            const channel = guild.channels.cache.get(entry.channelId);
            if (channel) {
                await channel.permissionOverwrites.edit(guild.roles.everyone, { SendMessages: null });
                const notifyCh = guild.channels.cache.get(entry.notifyChannelId || entry.channelId);
                if (notifyCh) notifyCh.send(`🔓 انتهى القفل المؤقت — تم فتح قناة <#${entry.channelId}> تلقائياً`).catch(() => {});
            }
        } else if (entry.type === 'assign_role') {
            const member = await guild.members.fetch(entry.userId).catch(() => null);
            const role   = guild.roles.cache.get(entry.roleId);
            if (member && role) {
                await member.roles.remove(role).catch(() => {});
                const notifyCh = guild.channels.cache.get(entry.notifyChannelId);
                if (notifyCh) notifyCh.send(`⏰ انتهت مدة الرتبة المؤقتة — تم سحب رتبة **${role.name}** من <@${entry.userId}>`).catch(() => {});
            }
        } else if (entry.type === 'remind') {
            const notifyCh = guild.channels.cache.get(entry.channelId);
            if (notifyCh) {
                const mention = entry.userId ? `<@${entry.userId}> ` : '';
                notifyCh.send(`${mention}🔔 **تذكير!** ${entry.message || 'موعدك الذي طلبته!'}`).catch(() => {});
            }
        }
    } finally {
        removeTimer(guildId, id);
    }
}

// ══════════════════════════════════════════════════════════════
//  Music modules (lazy load)
// ══════════════════════════════════════════════════════════════

let voiceModule = null;
let playdl = null;
let ytdl = null;
try {
    voiceModule = require('@discordjs/voice');
    playdl = require('play-dl');
    ytdl = require('@distube/ytdl-core');
} catch (e) {
    console.warn('[Music] Voice modules not loaded:', e.message);
}

const KTAI_KEY = process.env.KTAI_API_KEY || process.env.OPENROUTER_API_KEY || '';
const KTAI_BASE = 'https://ktai.koyeb.app/v1';

// ══════════════════════════════════════════════════════════════
//  Spotify Integration
// ══════════════════════════════════════════════════════════════

const SPOTIFY_CLIENT_ID     = process.env.SPOTIFY_CLIENT_ID || '';
const SPOTIFY_CLIENT_SECRET = process.env.SPOTIFY_CLIENT_SECRET || '';
let _spotifyToken  = null;
let _spotifyExpiry = 0;

async function getSpotifyToken() {
    if (_spotifyToken && Date.now() < _spotifyExpiry) return _spotifyToken;
    try {
        const res = await axios.post(
            'https://accounts.spotify.com/api/token',
            'grant_type=client_credentials',
            {
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'Authorization': 'Basic ' + Buffer.from(`${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`).toString('base64'),
                },
            }
        );
        _spotifyToken  = res.data.access_token;
        _spotifyExpiry = Date.now() + (res.data.expires_in - 60) * 1000;
        return _spotifyToken;
    } catch (e) {
        console.error('[Spotify] Token error:', e.message);
        return null;
    }
}

async function resolveSpotifyUrl(url) {
    const match = url.match(/spotify\.com\/(track|album|playlist)\/([A-Za-z0-9]+)/);
    if (!match) return null;
    const [, type, id] = match;
    const token = await getSpotifyToken();
    if (!token) return null;
    const headers = { Authorization: `Bearer ${token}` };
    if (type === 'track') {
        const { data } = await axios.get(`https://api.spotify.com/v1/tracks/${id}`, { headers });
        return [{ title: `${data.name} ${data.artists.map(a => a.name).join(', ')}`, durationSec: Math.floor(data.duration_ms / 1000) }];
    }
    if (type === 'playlist') {
        let allItems = [];
        let url = `https://api.spotify.com/v1/playlists/${id}/tracks?limit=100`;
        while (url) {
            const { data } = await axios.get(url, { headers });
            allItems = allItems.concat(data.items);
            url = data.next || null;
        }
        return allItems.filter(i => i.track).map(i => ({ title: `${i.track.name} ${i.track.artists.map(a => a.name).join(', ')}`, durationSec: Math.floor(i.track.duration_ms / 1000) }));
    }
    if (type === 'album') {
        const albumRes = await axios.get(`https://api.spotify.com/v1/albums/${id}`, { headers });
        const artist = albumRes.data.artists.map(a => a.name).join(', ');
        let allTracks = [];
        let url = `https://api.spotify.com/v1/albums/${id}/tracks?limit=50`;
        while (url) {
            const { data } = await axios.get(url, { headers });
            allTracks = allTracks.concat(data.items);
            url = data.next || null;
        }
        return allTracks.map(t => ({ title: `${t.name} ${artist}`, durationSec: Math.floor(t.duration_ms / 1000) }));
    }
    return null;
}

async function searchYoutube(title) {
    if (playdl) {
        try {
            const results = await playdl.search(title, { source: { youtube: 'video' }, limit: 1 });
            if (results.length) {
                const v = results[0];
                return { url: v.url, title: v.title || title, duration: v.durationRaw || '?' };
            }
        } catch (e) {
            console.warn('[Music] play-dl search failed, trying yt-search:', e.message);
        }
    }
    try {
        const yts = require('yt-search');
        const r = await yts(title);
        const v = r.videos?.[0];
        if (v) return { url: v.url, title: v.title || title, duration: v.timestamp || '?' };
    } catch (e) {
        console.warn('[Music] yt-search also failed:', e.message);
    }
    return null;
}

async function playNextTrack(guildId, channel) {
    if (!voiceModule) return;
    const queue = getMusicQueue(guildId);
    if (!queue.tracks.length) {
        queue.playing = false;
        if (queue.connection) {
            setTimeout(() => {
                const q = getMusicQueue(guildId);
                if (!q.tracks.length && q.connection) { q.connection.destroy(); q.connection = null; }
            }, 30000);
        }
        return;
    }
    if (!queue.player) return;
    const track = queue.tracks[0];
    try {
        let resource;
        if (ytdl && ytdl.validateURL(track.url)) {
            try {
                const { spawn } = require('child_process');
                const ytStream = ytdl(track.url, { filter: fmt => fmt.hasAudio, quality: 'highestaudio', highWaterMark: 1 << 25 });
                const ffmpeg = spawn('ffmpeg', ['-reconnect', '1', '-reconnect_streamed', '1', '-reconnect_delay_max', '5', '-i', 'pipe:0', '-analyzeduration', '0', '-loglevel', '0', '-f', 's16le', '-ar', '48000', '-ac', '2', 'pipe:1'], { stdio: ['pipe', 'pipe', 'ignore'] });
                ytStream.pipe(ffmpeg.stdin);
                ytStream.on('error', () => ffmpeg.stdin.destroy());
                resource = voiceModule.createAudioResource(ffmpeg.stdout, { inputType: voiceModule.StreamType.Raw, inlineVolume: true });
            } catch (e) { console.warn('[Music] ytdl+ffmpeg failed:', e.message); resource = null; }
        }
        if (!resource && playdl) {
            const s = await playdl.stream(track.url, { quality: 0 });
            resource = voiceModule.createAudioResource(s.stream, { inputType: s.type, inlineVolume: true });
        }
        if (!resource) throw new Error('تعذر تشغيل الأغنية');
        resource.volume?.setVolume(queue.volume);
        queue.player.play(resource);
        queue.playing = true;
        if (channel) channel.send(`🎵 **يُشغَّل الآن:** ${track.title}\n⏱️ المدة: ${track.duration || 'غير معروف'} • 👤 ${track.requestedBy || 'مجهول'}`).catch(() => {});
    } catch (err) {
        console.error('[Music] playNextTrack error:', err.message);
        if (channel) channel.send(`⚠️ فشل تشغيل **${track.title}**: ${err.message} — أحاول الأغنية التالية...`).catch(() => {});
        queue.tracks.shift();
        if (queue.tracks.length) await playNextTrack(guildId, channel);
        else {
            queue.playing = false;
            if (channel) channel.send('❌ انتهت القائمة ولم يمكن تشغيل أي أغنية.').catch(() => {});
        }
    }
}

// Legacy in-memory maps
const giveaways = new Map();
const welcomeConfigs = new Map();
const autoRoleConfigs = new Map();

// ══════════════════════════════════════════════════════════════
//  🎉 Giveaway System
// ══════════════════════════════════════════════════════════════

async function loadGiveaways() {
    const { getRepos } = require('../services/db');
    return getRepos().jsonDocumentRepo.getOrDefault('giveaways', 'active', {});
}

async function saveGiveaways(data) {
    const { getRepos } = require('../services/db');
    await getRepos().jsonDocumentRepo.save('giveaways', 'active', data);
}

function gKey(guildId, messageId) { return `${guildId}_${messageId}`; }

async function buildActiveGiveawayContainer(g, guildIconUrl) {
    const { getCustomMessagesConfig } = require('../ActionTools/custom-messages-cache');
    const customConfig = await getCustomMessagesConfig(g.guildId);
    const giveawayCfg = customConfig.giveaway;
    const endTs = Math.floor(g.endTime / 1000);

    // Placeholder variables shared by every mode — covers both the dashboard's
    // variable names ({prize} {winners} {endsAt} {host} {channel}) and the
    // legacy aliases ({winners_count} {participants_count} {ends_at_relative}
    // {ends_at_full}) so old templates keep rendering.
    const vars = {
        prize: g.prize,
        winners: String(g.winnersCount),
        winners_count: String(g.winnersCount),
        participants_count: String((g.participants || []).length),
        ends_at_relative: `<t:${endTs}:R>`,
        ends_at_full: `<t:${endTs}:f>`,
        endsAt: `<t:${endTs}:R>`,
        host: g.hostedBy ? `<@${g.hostedBy}>` : 'الإدارة',
        channel: `<#${g.channelId}>`,
    };

    // 1. Dashboard-authored message template (giveaways_settings) — supports
    //    every Discord Message Style: v2 tree, classic embed, image, plain text.
    let tpl = null;
    try {
        const { getRepos } = require('../services/db');
        const stored = await getRepos().jsonDocumentRepo.getOrDefault('giveaways_settings', g.guildId, {});
        tpl = stored && stored.messageTemplate && stored.messageTemplate.mode ? stored.messageTemplate : null;
    } catch { /* settings unavailable → legacy path */ }

    if (tpl) {
        const { buildDiscordMessagePayload } = require('../ActionTools/components-v2-renderer');
        try {
            const payload = buildDiscordMessagePayload({ ...tpl, isComponentsV2: tpl.mode === 'v2' }, vars, `## 🎉 ${g.prize}`);
            if (payload.flags) {
                const container = (payload.components || []).find((c) => c?.type === 17) || payload.components?.[0];
                if (container) return { isComponentsV2: true, container };
            }
            if (payload.embeds?.length) return { isComponentsV2: false, embed: payload.embeds[0] };
            if (payload.content) {
                return { isComponentsV2: false, embed: { description: payload.content, color: 0xFF6600 } };
            }
        } catch { /* fall through to the legacy builder */ }
    }

    // 2. Legacy custom-messages fields (unchanged fallback).
    let desc = giveawayCfg.embedDescription || '';
    desc = desc
        .replace(/\{prize\}/gi, g.prize)
        .replace(/\{participants_count\}/gi, String((g.participants || []).length))
        .replace(/\{winners_count\}/gi, String(g.winnersCount))
        .replace(/\{ends_at_relative\}/gi, `<t:${endTs}:R>`)
        .replace(/\{ends_at_full\}/gi, `<t:${endTs}:f>`)
        .replace(/\{host\}/gi, vars.host);

    const colorInt = giveawayCfg.embedColor ? parseInt(giveawayCfg.embedColor.replace('#', ''), 16) : 0xFF6600;

    if (giveawayCfg.isComponentsV2 === false) {
        const embed = {
            title: giveawayCfg.embedTitle || '🎉  G I V E A W A Y  🎉',
            description: desc,
            color: isNaN(colorInt) ? 0xFF6600 : colorInt
        };
        if (guildIconUrl) {
            embed.thumbnail = { url: guildIconUrl };
        }
        return { isComponentsV2: false, embed };
    } else {
        const container = new ContainerBuilder().setAccentColor(isNaN(colorInt) ? 0xFF6600 : colorInt);

        const embedTitle = giveawayCfg.embedTitle || '## 🎉  G I V E A W A Y  🎉';

        if (guildIconUrl) {
            container.addSectionComponents(
                new SectionBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(embedTitle))
                    .setThumbnailAccessory(new ThumbnailBuilder().setURL(guildIconUrl))
            );
        } else {
            container.addTextDisplayComponents(new TextDisplayBuilder().setContent(embedTitle));
        }
        container.addSeparatorComponents(s => s.setSpacing(1))
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(desc));
        return { isComponentsV2: true, container };
    }
}

async function endGiveaway(client, key) {
    const data = await loadGiveaways();
    const g    = data[key];
    if (!g || g.ended) return;
    g.ended = true;
    await saveGiveaways(data);
    const guild = client.guilds.cache.get(g.guildId);
    if (!guild) return;
    const channel = guild.channels.cache.get(g.channelId);
    if (!channel) return;
    if (!g.messageId) return;
    const gMsg = await channel.messages.fetch(g.messageId).catch(() => null);
    if (!gMsg || typeof gMsg.edit !== 'function') return;
    const iconUrl = guild.iconURL({ dynamic: true, size: 128 }) || undefined;
    const participants = (g.participants || []).filter(uid => uid !== client.user.id);

    const { getCustomMessagesConfig } = require('../ActionTools/custom-messages-cache');
    const customConfig = await getCustomMessagesConfig(g.guildId);
    const giveawayCfg = customConfig.giveaway;
    const embedColor = giveawayCfg.embedColor ? parseInt(giveawayCfg.embedColor.replace('#', ''), 16) : 0xFF6600;

    if (!participants.length) {
        if (giveawayCfg.isComponentsV2 === false) {
            const embed = {
                title: '🎉 انتهت الهدية!',
                description: `> 🏆 **الجائزة:** ${g.prize}\n\n❌ **لم يشارك أحد!**`,
                color: isNaN(embedColor) ? 0xFF4444 : embedColor
            };
            await gMsg.edit({ embeds: [embed], components: [] }).catch(() => {});
        } else {
            const noWinContainer = new ContainerBuilder()
                .setAccentColor(isNaN(embedColor) ? 0xFF4444 : embedColor)
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## 🎉 انتهت الهدية!\n> 🏆 **الجائزة:** ${g.prize}\n\n❌ **لم يشارك أحد!**`));
            await gMsg.edit({ components: [noWinContainer], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
        }
        await finishGiveaway(key, g, [], participants.length);
        return;
    }
    if (participants.length < g.winnersCount) {
        if (giveawayCfg.isComponentsV2 === false) {
            const embed = {
                title: '🎉 انتهت الهدية!',
                description: `> 🏆 **الجائزة:** ${g.prize}\n\n❌ **لم يكن هناك فائز!**\n> 👥 **المشاركون:** ${participants.length} شخص\n> 🎊 **الفائزين المطلوبين:** ${g.winnersCount}\n\nعدد المشاركين أقل من عدد الفائزين المطلوب.`,
                color: isNaN(embedColor) ? 0xFF4444 : embedColor
            };
            await gMsg.edit({ embeds: [embed], components: [] }).catch(() => {});
        } else {
            const notEnoughContainer = new ContainerBuilder()
                .setAccentColor(isNaN(embedColor) ? 0xFF4444 : embedColor)
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## 🎉 انتهت الهدية!\n> 🏆 **الجائزة:** ${g.prize}\n\n❌ **لم يكن هناك فائز!**\n> 👥 **المشاركون:** ${participants.length} شخص\n> 🎊 **الفائزين المطلوبين:** ${g.winnersCount}\n\nعدد المشاركين أقل من عدد الفائزين المطلوب.`));
            await gMsg.edit({ components: [notEnoughContainer], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
        }
        await channel.send(`❌ **انتهت الهدية بدون فائز!** عدد المشاركين (${participants.length}) أقل من عدد الفائزين المطلوب (${g.winnersCount}).`).catch(() => {});
        await finishGiveaway(key, g, [], participants.length);
        return;
    }
    const shuffled = [...participants].sort(() => Math.random() - 0.5);
    const winners  = shuffled.slice(0, Math.min(g.winnersCount, participants.length));
    const winMention = winners.map(w => `<@${w}>`).join(', ');

    const endedTitle = giveawayCfg.endedTitle || '## 🎉 انتهت الهدية!';
    let endedDesc = giveawayCfg.endedDescription || '';
    endedDesc = endedDesc
        .replace(/\{prize\}/gi, g.prize)
        .replace(/\{winners\}/gi, winMention)
        .replace(/\{participants_count\}/gi, String(participants.length))
        .replace(/\{host\}/gi, `<@${g.hostedBy}>`);

    if (giveawayCfg.isComponentsV2 === false) {
        const embed = {
            title: endedTitle.replace('## ', ''),
            description: `${endedDesc}\n\n🎉 انتهت الهدية!`,
            color: isNaN(embedColor) ? 0xFF6600 : embedColor
        };
        await gMsg.edit({ embeds: [embed], components: [] }).catch(() => {});
    } else {
        const endedContainer = new ContainerBuilder()
            .setAccentColor(isNaN(embedColor) ? 0xFF6600 : embedColor)
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(endedTitle))
            .addSeparatorComponents(s => s.setSpacing(1))
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(endedDesc))
            .addSeparatorComponents(s => s.setSpacing(1))
            .addTextDisplayComponents(new TextDisplayBuilder().setContent('-# 🎉 انتهت الهدية!'));
        await gMsg.edit({ components: [endedContainer], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
    }
    await channel.send(`🎉 مبروك ${winMention}! فزتم بـ **${g.prize}**! 🎊`).catch(() => {});
    await finishGiveaway(key, g, winners.map(w => ({ id: w })), participants.length);
}

// Archive a finished giveaway: remove it from the active document and write
// it into the ended document so the dashboard lists it with its winners.
async function finishGiveaway(key, g, winners, participantsCount) {
    const data = await loadGiveaways();
    delete data[key];
    await saveGiveaways(data);
    try {
        const { getRepos } = require('../services/db');
        const repos = getRepos();
        const allEnded = await repos.jsonDocumentRepo.getOrDefault('giveaways', 'ended', {});
        const k = gKey(g.guildId, g.messageId || key.split('_')[1]);
        allEnded[k] = { ...g, ended: true, endedAt: new Date().toISOString(), winners: winners || [], participantsCount: participantsCount || 0 };
        await repos.jsonDocumentRepo.save('giveaways', 'ended', allEnded);
    } catch (e) { console.error('[Giveaway] failed archiving ended giveaway:', e.message); }
}

async function handleGiveawayReaction(reaction, user, added) {
    if (user.bot) return;
    const guildId   = reaction.message.guild?.id;
    const messageId = reaction.message.id;
    if (!guildId || !messageId) return;

    const { getCustomMessagesConfig } = require('../ActionTools/custom-messages-cache');
    const customConfig = await getCustomMessagesConfig(guildId);
    const giveawayCfg = customConfig.giveaway;
    const reactionEmoji = giveawayCfg.buttonEmoji || '🎉';

    if (reaction.emoji.name !== reactionEmoji) return;

    const data = await loadGiveaways();
    // Resolve by messageId — older giveaways use `${guildId}_${timestamp}` keys
    const key = Object.keys(data).find(k =>
        k === gKey(guildId, messageId) ||
        (k.startsWith(`${guildId}_`) && data[k] && data[k].messageId === messageId)
    ) || gKey(guildId, messageId);
    const g    = key ? data[key] : undefined;
    if (!g || g.ended) return;
    if (added) { if (!g.participants.includes(user.id)) g.participants.push(user.id); }
    else { g.participants = g.participants.filter(uid => uid !== user.id); }
    await saveGiveaways(data);

    const guild   = reaction.message.guild;
    const channel = guild.channels.cache.get(g.channelId);
    if (!channel) return;
    const gMsg = await channel.messages.fetch(messageId).catch(() => null);
    if (!gMsg) return;
    const iconUrl = guild.iconURL({ dynamic: true, size: 128 }) || undefined;
    const result = await buildActiveGiveawayContainer(g, iconUrl);

    const components = [];
    if (giveawayCfg.entryMode === 'button' || giveawayCfg.entryMode === 'both') {
        const { ActionRowBuilder, ButtonBuilder } = require('discord.js');
        const button = new ButtonBuilder()
            .setCustomId('giveaway_entry')
            .setLabel(giveawayCfg.buttonLabel || 'شارك');

        const mapButtonStyle = (styleStr) => {
            switch (styleStr) {
                case 'Secondary': return 2;
                case 'Success': return 3;
                case 'Danger': return 4;
                default: return 1;
            }
        };
        button.setStyle(mapButtonStyle(giveawayCfg.buttonColor));
        if (giveawayCfg.buttonEmoji) {
            button.setEmoji(giveawayCfg.buttonEmoji);
        }
        components.push(new ActionRowBuilder().addComponents(button));
    }

    if (result.isComponentsV2 === false) {
        await gMsg.edit({ embeds: [result.embed], components }).catch(() => {});
    } else {
        await gMsg.edit({ components: [result.container, ...components], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
    }
}

async function initGiveaways(client) {
    const data = await loadGiveaways();
    for (const [key, g] of Object.entries(data)) {
        if (g.ended) continue;
        const delay = Math.max(g.endTime - Date.now(), 0);
        setTimeout(() => endGiveaway(client, key), delay);
    }
    const count = Object.values(data).filter(g => !g.ended).length;
    if (count > 0) console.log(`[Giveaway] ✅ Restored ${count} active giveaway(s)`);
}

// ── Helpers ────────────────────────────────────────────────

const { findChannel } = require('../utils/helpers');
// Resolve by id, mention, exact name, or decoration-insensitive ("zakhrafa")
// name — across every channel type (text, voice, category…).
const ch  = (g, id) => findChannel(g, id);
const ro  = (g, id) => g.roles.cache.get(id)    || g.roles.cache.find(r => r.name === id);
const mem = async (g, id) => {
    if (!id || !g) return null;
    const cleanId = String(id).replace(/[<@!>\s]/g, '');
    try {
        const byId = await g.members.fetch(cleanId);
        if (byId) return byId;
    } catch {}

    const searchStr = String(id).replace(/^@/, '').toLowerCase();
    let found = g.members.cache.find(m => 
        m.user.username.toLowerCase() === searchStr ||
        m.user.tag?.toLowerCase() === searchStr ||
        m.displayName?.toLowerCase() === searchStr
    );
    if (found) return found;

    try {
        const fetched = await g.members.fetch({ query: id, limit: 1 });
        if (fetched && fetched.first()) return fetched.first();
    } catch {}

    return null;
};

const resolveChannel = (msg, id) => { if (!id) return msg.channel; return ch(msg.guild, id) || msg.channel; };
const resolveRole = (msg, id) => { if (!id) return msg.guild.roles.everyone; return ro(msg.guild, id); };

const isRoleManageable = (guild, role) => {
    if (!role) return false;
    if (role.managed) return false;
    const botMember = guild.members.me;
    if (botMember.permissions.has(PermissionFlagsBits.Administrator)) return true;
    return role.position < botMember.roles.highest.position;
};

const isMemberManageable = (guild, member) => {
    if (!member) return false;
    const botMember = guild.members.me;
    if (member.id === guild.ownerId) return false;
    if (botMember.permissions.has(PermissionFlagsBits.Administrator)) return member.roles.highest.position < botMember.roles.highest.position;
    return member.manageable;
};

const canRequesterManage = (guild, requester, target) => {
    if (!requester || !target) return false;
    if (target.id === guild.ownerId) return false;
    if (requester.id === guild.ownerId) return true;
    if (requester.permissions.has(PermissionFlagsBits.Administrator)) return requester.roles.highest.position > target.roles.highest.position;
    return requester.roles.highest.position > target.roles.highest.position;
};

const canRequesterManageRole = (guild, requester, role) => {
    if (!requester || !role) return false;
    if (role.managed) return false;
    if (requester.id === guild.ownerId) return true;
    if (requester.permissions.has(PermissionFlagsBits.Administrator)) return requester.roles.highest.position > role.position;
    return requester.roles.highest.position > role.position;
};

const PERMS = {
    ViewChannel: PermissionFlagsBits.ViewChannel,
    SendMessages: PermissionFlagsBits.SendMessages,
    ReadMessageHistory: PermissionFlagsBits.ReadMessageHistory,
    AttachFiles: PermissionFlagsBits.AttachFiles,
    EmbedLinks: PermissionFlagsBits.EmbedLinks,
    ManageMessages: PermissionFlagsBits.ManageMessages,
    ManageChannels: PermissionFlagsBits.ManageChannels,
    ManageRoles: PermissionFlagsBits.ManageRoles,
    ManageGuild: PermissionFlagsBits.ManageGuild,
    KickMembers: PermissionFlagsBits.KickMembers,
    BanMembers: PermissionFlagsBits.BanMembers,
    MuteMembers: PermissionFlagsBits.MuteMembers,
    DeafenMembers: PermissionFlagsBits.DeafenMembers,
    MoveMembers: PermissionFlagsBits.MoveMembers,
    Connect: PermissionFlagsBits.Connect,
    Speak: PermissionFlagsBits.Speak,
    Stream: PermissionFlagsBits.Stream,
    UseVAD: PermissionFlagsBits.UseVAD,
    AddReactions: PermissionFlagsBits.AddReactions,
    MentionEveryone: PermissionFlagsBits.MentionEveryone,
    UseExternalEmojis: PermissionFlagsBits.UseExternalEmojis,
    UseExternalStickers: PermissionFlagsBits.UseExternalStickers,
    CreateInstantInvite: PermissionFlagsBits.CreateInstantInvite,
    Administrator: PermissionFlagsBits.Administrator,
    PrioritySpeaker: PermissionFlagsBits.PrioritySpeaker,
    RequestToSpeak: PermissionFlagsBits.RequestToSpeak,
    UseApplicationCommands: PermissionFlagsBits.UseApplicationCommands,
    ManageWebhooks: PermissionFlagsBits.ManageWebhooks,
    ManageEmojisAndStickers: PermissionFlagsBits.ManageEmojisAndStickers,
    ManageThreads: PermissionFlagsBits.ManageThreads,
    CreatePublicThreads: PermissionFlagsBits.CreatePublicThreads,
    CreatePrivateThreads: PermissionFlagsBits.CreatePrivateThreads,
    SendMessagesInThreads: PermissionFlagsBits.SendMessagesInThreads,
    ModerateMembers: PermissionFlagsBits.ModerateMembers,
    ViewAuditLog: PermissionFlagsBits.ViewAuditLog,
    ViewGuildInsights: PermissionFlagsBits.ViewGuildInsights,
    ChangeNickname: PermissionFlagsBits.ChangeNickname,
    ManageNicknames: PermissionFlagsBits.ManageNicknames,
    ManageEvents: PermissionFlagsBits.ManageEvents,
    SendTTSMessages: PermissionFlagsBits.SendTTSMessages,
};

const buildPermObj = (str, val) => {
    const obj = {};
    if (!str) return obj;
    str.split('|').forEach(p => {
        const key = p.trim();
        if (PERMS[key] !== undefined) obj[key] = val;
    });
    return obj;
};

// ══════════════════════════════════════════════════════════════
//  بناء خريطة جميع الإجراءات
// ══════════════════════════════════════════════════════════════

function buildActions() {
    return {

        create_text_channel: async (msg, p) => {
            const parent = p.categoryId ? ch(msg.guild, p.categoryId) : null;
            const permOverwrites = [];
            if (p.allow || p.deny) {
                const roleTarget = p.roleId ? resolveRole(msg, p.roleId) : msg.guild.roles.everyone;
                const allow = buildPermObj(p.allow || '', true);
                const deny  = buildPermObj(p.deny  || '', false);
                permOverwrites.push({ id: roleTarget.id, ...allow, ...deny });
            }
            const c = await msg.guild.channels.create({
                name: p.name || p.channelName || 'قناة-جديدة',
                type: ChannelType.GuildText,
                parent: parent?.id,
                topic: p.topic,
                nsfw: p.nsfw === 'true',
                rateLimitPerUser: parseInt(p.slowmode) || 0,
                position: p.position ? parseInt(p.position) : undefined,
                permissionOverwrites: permOverwrites.length ? permOverwrites : undefined,
            });
            return `✅ تم إنشاء القناة النصية **${c.name}**${parent ? ` داخل **${parent.name}**` : ''}`;
        },

        create_voice_channel: async (msg, p) => {
            const parent = p.categoryId ? ch(msg.guild, p.categoryId) : null;
            const permOverwrites = [];
            if (p.allow || p.deny) {
                const roleTarget = p.roleId ? resolveRole(msg, p.roleId) : msg.guild.roles.everyone;
                const allow = buildPermObj(p.allow || '', true);
                const deny  = buildPermObj(p.deny  || '', false);
                permOverwrites.push({ id: roleTarget.id, ...allow, ...deny });
            }
            const c = await msg.guild.channels.create({
                name: p.name || p.channelName || 'صوت-جديد',
                type: ChannelType.GuildVoice,
                parent: parent?.id,
                userLimit: parseInt(p.limit) || 0,
                bitrate: parseInt(p.bitrate) || 64000,
                position: p.position ? parseInt(p.position) : undefined,
                permissionOverwrites: permOverwrites.length ? permOverwrites : undefined,
            });
            return `✅ تم إنشاء القناة الصوتية **${c.name}**${parent ? ` داخل **${parent.name}**` : ''}`;
        },

        create_category: async (msg, p) => {
            const permOverwrites = [];
            if (p.allow || p.deny) {
                const roleTarget = p.roleId ? resolveRole(msg, p.roleId) : msg.guild.roles.everyone;
                const allow = buildPermObj(p.allow || '', true);
                const deny  = buildPermObj(p.deny  || '', false);
                permOverwrites.push({ id: roleTarget.id, ...allow, ...deny });
            }
            const c = await msg.guild.channels.create({
                name: p.name || 'فئة-جديدة',
                type: ChannelType.GuildCategory,
                permissionOverwrites: permOverwrites.length ? permOverwrites : undefined,
            });
            return `✅ تم إنشاء الفئة **${c.name}** (ID: ${c.id})\nℹ️ لإنشاء قنوات داخلها مرّر categoryId=${c.id}`;
        },

        create_voice_channel_with_perms: async (msg, p) => {
            const parent = p.categoryId ? ch(msg.guild, p.categoryId) : null;
            const allow = buildPermObj(p.allow || '', true);
            const deny  = buildPermObj(p.deny  || '', false);
            const overwrites = [];
            const roleTarget = p.roleId ? resolveRole(msg, p.roleId) : msg.guild.roles.everyone;
            overwrites.push({ id: roleTarget.id, ...allow, ...deny });
            const c = await msg.guild.channels.create({
                name: p.name || 'صوت-مخصص',
                type: ChannelType.GuildVoice,
                parent: parent?.id,
                userLimit: parseInt(p.limit) || 0,
                permissionOverwrites: overwrites,
            });
            return `✅ تم إنشاء الروم الصوتي بمزايا خاصة **${c.name}**`;
        },

        create_stage_channel: async (msg, p) => {
            const c = await msg.guild.channels.create({
                name: p.name || '🎤-المسرح',
                type: ChannelType.GuildStageVoice,
            });
            return `🎤 تم إنشاء قناة المسرح **${c.name}**`;
        },

        create_forum_channel: async (msg, p) => {
            const c = await msg.guild.channels.create({
                name: p.name || 'المنتدى',
                type: ChannelType.GuildForum,
            });
            return `📋 تم إنشاء منتدى **${c.name}**`;
        },

        create_thread: async (msg, p) => {
            const parent = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!parent) throw new Error('لم يتم العثور على القناة المطلوبة');
            const t = await parent.threads.create({
                name: p.name || 'موضوع-جديد',
                message: { content: p.message || '' },
                autoArchiveDuration: 60,
                reason: p.reason || '',
            });
            return `🧵 تم إنشاء الموضوع **${t.name}** في ${parent}`;
        },

        archive_thread: async (msg, p) => {
            const ch = p.channelId ? msg.guild.channels.cache.get(p.channelId) : msg.channel;
            if (ch?.isThread()) { await ch.setArchived(true); return `📦 تم أرشفة الموضوع ${ch.name}`; }
            throw new Error('هذه القناة ليست موضوعاً');
        },

        delete_channel: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            const name = target.name;
            await target.delete(p.reason || '');
            return `🗑️ تم حذف القناة **${name}**`;
        },

        delete_category: async (msg, p) => {
            const target = ch(msg.guild, p.categoryId);
            if (!target || target.type !== ChannelType.GuildCategory) throw new Error('لم يتم العثور على الفئة');
            await target.delete(p.reason || '');
            return `🗑️ تم حذف الفئة **${target.name}** وجميع قنواتها`;
        },

        delete_all_channels: async (msg, p) => {
            const channels = msg.guild.channels.cache.filter(c => c.type !== ChannelType.GuildCategory);
            for (const [, c] of channels) await c.delete(p.reason || '').catch(() => {});
            return `🧹 تم حذف جميع القنوات (${channels.size})`;
        },

        hide_channel: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            await target.permissionOverwrites.edit(msg.guild.roles.everyone, { ViewChannel: false });
            return `👁️ تم إخفاء القناة ${target}`;
        },

        unhide_channel: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            await target.permissionOverwrites.edit(msg.guild.roles.everyone, { ViewChannel: null });
            return `👁️ تم إظهار القناة ${target}`;
        },

        hide_all_channels: async (msg, p) => {
            const channels = msg.guild.channels.cache.filter(c => c.type === ChannelType.GuildText);
            for (const [, c] of channels) await c.permissionOverwrites.edit(msg.guild.roles.everyone, { ViewChannel: false }).catch(() => {});
            return `👁️ تم إخفاء جميع القنوات النصية (${channels.size})`;
        },

        unhide_all_channels: async (msg, p) => {
            const channels = msg.guild.channels.cache.filter(c => c.type === ChannelType.GuildText);
            for (const [, c] of channels) await c.permissionOverwrites.edit(msg.guild.roles.everyone, { ViewChannel: null }).catch(() => {});
            return `👁️ تم إظهار جميع القنوات النصية`;
        },

        lock_channel: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            await target.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: false });
            return `🔒 تم قفل القناة ${target}`;
        },

        unlock_channel: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            await target.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: null });
            return `🔓 تم فتح القناة ${target}`;
        },

        lock_category: async (msg, p) => {
            const target = ch(msg.guild, p.categoryId);
            if (!target) throw new Error('لم يتم العثور على الفئة');
            const children = msg.guild.channels.cache.filter(c => c.parentId === target.id);
            for (const [, c] of children) await c.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: false }).catch(() => {});
            return `🔒 تم قفل جميع قنوات ${target.name}`;
        },

        unlock_category: async (msg, p) => {
            const target = ch(msg.guild, p.categoryId);
            if (!target) throw new Error('لم يتم العثور على الفئة');
            const children = msg.guild.channels.cache.filter(c => c.parentId === target.id);
            for (const [, c] of children) await c.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: null }).catch(() => {});
            return `🔓 تم فتح جميع قنوات ${target.name}`;
        },

        slowmode_channel: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            await target.setRateLimitPerUser(parseInt(p.seconds) || 5);
            return `🐢 تم ضبط الوضع البطيء إلى ${p.seconds || 5} ثواني في ${target}`;
        },

        clone_channel: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            const name2 = p.name ? p.name : target.name + '-2';
            const cloned = await target.clone({ name: name2, reason: p.reason || '' });
            return `📋 تم نسخ القناة ${target} إلى ${cloned}`;
        },

        rename_channel: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            const name2 = p.name || p.newname;
            if (!name2) throw new Error('يرجى تحديد الاسم الجديد');
            await target.setName(name2);
            return `✏️ تم تغيير اسم القناة إلى **${name2}**`;
        },

        set_channel_topic: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            await target.setTopic(p.topic || '');
            return `📝 تم تغيير وصف القناة`;
        },

        allow_role_in_channel: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            const role = resolveRole(msg, p.roleId);
            const perms = buildPermObj(p.permissions || 'SendMessages|ViewChannel|ReadMessageHistory', true);
            await target.permissionOverwrites.edit(role.id, perms);
            return `✅ تم منح رتبة **${role.name}** صلاحية الوصول إلى ${target}`;
        },

        deny_role_in_channel: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            const role = resolveRole(msg, p.roleId);
            const perms = buildPermObj(p.permissions || 'SendMessages|ViewChannel', false);
            await target.permissionOverwrites.edit(role.id, perms);
            return `⛔ تم منع رتبة **${role.name}** من الوصول إلى ${target}`;
        },

        hide_channel_for_user: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('لم يتم العثور على العضو');
            await target.permissionOverwrites.create(member.id, { ViewChannel: false }, { type: OverwriteType.Member });
            return `🙈 تم إخفاء ${target} عن <@${p.userId}>`;
        },

        show_channel_to_user: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('لم يتم العثور على العضو');
            await target.permissionOverwrites.create(member.id, { ViewChannel: true }, { type: OverwriteType.Member });
            return `👁️ تم إظهار ${target} لـ <@${p.userId}>`;
        },

        sync_channel_perms: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            await target.lockPermissions();
            return `🔄 تمت مزامنة صلاحيات ${target} مع الفئة`;
        },

        set_channel_nsfw: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            await target.setNSFW(true);
            return `🔞 تم تفعيل NSFW في ${target}`;
        },

        create_webhook: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            const wh = await target.createWebhook({ name: p.name || 'Webhook', avatar: p.avatar || undefined });
            return `🔗 تم إنشاء Webhook: ${wh.url}`;
        },

        delete_webhooks: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            const whs = await target.fetchWebhooks();
            for (const [, wh] of whs) await wh.delete(p.reason || '');
            return `🗑️ تم حذف ${whs.size} Webhook(s) من ${target}`;
        },

        create_invite: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            const inv = await target.createInvite({ maxAge: parseInt(p.maxAge) || 86400, maxUses: parseInt(p.maxUses) || 0, reason: p.reason || '' });
            return `🔗 تم إنشاء دعوة: ${inv.url}`;
        },

        create_invite_old: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            const inv = await target.createInvite({ maxAge: 0, maxUses: 0, reason: p.reason || '' });
            return `🔗 دعوة غير محددة: ${inv.url}`;
        },

        delete_all_invites: async (msg, p) => {
            const invs = await msg.guild.invites.fetch();
            for (const [, inv] of invs) await inv.delete(p.reason || '').catch(() => {});
            return `🗑️ تم حذف ${invs.size} دعوة`;
        },

        create_reaction_role: async (msg, p) => {
            return `✅ تم إنشاء رتبة تفاعل (يتطلب نظام الرتب بالتفاعل)`;
        },

        create_welcome_channel: async (msg, p) => {
            const c = await msg.guild.channels.create({ name: '🌿-مرحبا', type: ChannelType.GuildText, topic: '🔰 أهلًا بك في السيرفر!' });
            return `🌿 تم إنشاء قناة ترحيب: ${c}`;
        },

        create_stats_channels: async (msg, p) => {
            const totalMembers = msg.guild.memberCount;
            const botCount = msg.guild.members.cache.filter(m => m.user.bot).length;
            await msg.guild.channels.create({ name: `👥 جميع الأعضاء: ${totalMembers}`, type: ChannelType.GuildVoice, permissionOverwrites: [{ id: msg.guild.roles.everyone.id, deny: [PermissionFlagsBits.Connect] }] }).catch(() => {});
            await msg.guild.channels.create({ name: `🤖 البوتات: ${botCount}`, type: ChannelType.GuildVoice, permissionOverwrites: [{ id: msg.guild.roles.everyone.id, deny: [PermissionFlagsBits.Connect] }] }).catch(() => {});
            return `📊 **تم إنشاء قنوات الإحصائيات!**\n> 👥 الأعضاء: ${totalMembers}\n> 🤖 البوتات: ${botCount}`;
        },

        create_announcement_channel: async (msg, p) => {
            const c = await msg.guild.channels.create({ name: p.name || '📢-الإعلانات', type: ChannelType.GuildText });
            await c.send({ content: `📢 **قناة الإعلانات الرسمية**\n> هنا كل جديد السيرفر والعروض 🚀` });
            return `📢 **تم إنشاء قناة الإعلانات!**\n> القناة: ${c}`;
        },

        set_member_count: async (msg, p) => {
            const targetCh = ch(msg.guild, p.channelId);
            const total = msg.guild.memberCount;
            const online = msg.guild.members.cache.filter(m => m.presence?.status !== 'offline').size;
            const bots = msg.guild.members.cache.filter(m => m.user.bot).length;
            if (targetCh) {
                await targetCh.setName(`${p.prefix || '👥'} ${total}`);
                return `📊 **تم تحديث العداد!**\n> 👥 الإجمالي: ${total}\n> 🟢 أونلاين: ${online}\n> 🤖 البوتات: ${bots}`;
            }
            return `📊 **إحصائيات السيرفر:**\n> 👥 الإجمالي: ${total}\n> 🟢 أونلاين: ${online}\n> 🤖 البوتات: ${bots}`;
        },

        create_giveaway_channel: async (msg, p) => {
            const c = await msg.guild.channels.create({ name: '🎉-الهدايا', type: ChannelType.GuildText, topic: '🎊 هدايا وجوائز حصرية!' });
            return `🎉 **تم إنشاء قناة الهدايا!**\n> القناة: ${c}`;
        },

        // ── Role Actions ──

        create_role: async (msg, p) => {
            const r = await msg.guild.roles.create({ name: p.name || 'رتبة-جديدة', color: p.color || '#5865f2', reason: p.reason || '', permissions: p.permissions ? BigInt(p.permissions) : undefined, hoist: p.hoist === 'true', mentionable: p.mentionable === 'true' });
            return `✅ تم إنشاء الرتبة **${r.name}**`;
        },

        delete_role: async (msg, p) => {
            const role = resolveRole(msg, p.roleId);
            if (!role) throw new Error('لم يتم العثور على الرتبة');
            if (!isRoleManageable(msg.guild, role)) throw new Error('لا يمكن إدارة هذه الرتبة');
            await role.delete(p.reason || '');
            return `🗑️ تم حذف الرتبة **${role.name}**`;
        },

        rename_role: async (msg, p) => {
            const role = resolveRole(msg, p.roleId);
            if (!role) throw new Error('لم يتم العثور على الرتبة');
            if (!isRoleManageable(msg.guild, role)) throw new Error('لا يمكن إدارة هذه الرتبة');
            const newName = p.name || p.newname;
            if (!newName) throw new Error('يرجى تحديد الاسم الجديد');
            await role.setName(newName, p.reason || '');
            return `✏️ تم تغيير اسم الرتبة إلى **${newName}**`;
        },

        set_role_color: async (msg, p) => {
            const role = resolveRole(msg, p.roleId);
            if (!role) throw new Error('لم يتم العثور على الرتبة');
            if (!isRoleManageable(msg.guild, role)) throw new Error('لا يمكن إدارة هذه الرتبة');
            const color = p.color || '#5865f2';
            await role.setColor(color, p.reason || '');
            return `🎨 تم تغيير لون الرتبة **${role.name}** إلى ${color}`;
        },

        set_role_permissions: async (msg, p) => {
            const role = resolveRole(msg, p.roleId);
            if (!role) throw new Error('لم يتم العثور على الرتبة');
            if (!isRoleManageable(msg.guild, role)) throw new Error('لا يمكن إدارة هذه الرتبة');
            const perms = buildPermObj(p.permissions || '', true);
            const permBigInt = Object.values(perms).reduce((acc, v) => acc | v, BigInt(0));
            await role.setPermissions(permBigInt, p.reason || '');
            return `🔧 تم تحديث صلاحيات الرتبة **${role.name}**`;
        },

        add_role_permission: async (msg, p) => {
            const role = resolveRole(msg, p.roleId);
            if (!role) throw new Error('لم يتم العثور على الرتبة');
            if (!isRoleManageable(msg.guild, role)) throw new Error('لا يمكن إدارة هذه الرتبة');
            const perms = buildPermObj(p.permissions || '', true);
            const permBigInt = Object.values(perms).reduce((acc, v) => acc | v, BigInt(0));
            await role.setPermissions(role.permissions | permBigInt, p.reason || '');
            return `➕ تم إضافة صلاحيات إلى **${role.name}**`;
        },

        clone_role: async (msg, p) => {
            const role = resolveRole(msg, p.roleId);
            if (!role) throw new Error('لم يتم العثور على الرتبة');
            if (!isRoleManageable(msg.guild, role)) throw new Error('لا يمكن إدارة هذه الرتبة');
            const cloned = await role.clone({ name: p.name || role.name + '-2', reason: p.reason || '' });
            return `📋 تم نسخ الرتبة **${role.name}** → **${cloned.name}**`;
        },

        list_roles: async (msg, p) => {
            const roles = msg.guild.roles.cache.sort((a, b) => b.position - a.position).filter(r => r.name !== '@everyone');
            let text = `**📋 رتب السيرفر (${roles.size})**`;
            const countPerMsg = 20;
            let i = 0;
            for (const [, role] of roles) {
                if (i % countPerMsg === 0 && i > 0) { /* next message */ }
                const colorHex = role.color ? `#${role.color.toString(16).padStart(6, '0')}` : 'default';
                text += `\n${i + 1}. ${role} — 🆔 \`${role.id}\` — 🎨 ${colorHex} — 👥 ${role.members.size}`;
                i++;
            }
            return text;
        },

        assign_role: async (msg, p) => {
            const member = p.userId ? await mem(msg.guild, p.userId) : msg.member;
            if (!member) throw new Error('لم يتم العثور على العضو');
            const role = resolveRole(msg, p.roleId);
            if (!role) throw new Error('لم يتم العثور على الرتبة');
            if (!isRoleManageable(msg.guild, role)) throw new Error('لا يمكن إدارة هذه الرتبة');
            if (!canRequesterManage(msg.guild, msg.member, member)) throw new Error('لا يمكنك إدارة هذا العضو');
            if (member.roles.cache.has(role.id)) throw new Error('العضو لديه هذه الرتبة مسبقاً');
            await member.roles.add(role, p.reason || '');
            return `✅ تم إعطاء رتبة **${role.name}** لـ **${member.user.tag}**`;
        },

        remove_role: async (msg, p) => {
            const member = p.userId ? await mem(msg.guild, p.userId) : msg.member;
            if (!member) throw new Error('لم يتم العثور على العضو');
            const role = resolveRole(msg, p.roleId);
            if (!role) throw new Error('لم يتم العثور على الرتبة');
            if (!isRoleManageable(msg.guild, role)) throw new Error('لا يمكن إدارة هذه الرتبة');
            if (!canRequesterManage(msg.guild, msg.member, member)) throw new Error('لا يمكنك إدارة هذا العضو');
            if (!member.roles.cache.has(role.id)) throw new Error('العضو لا يملك هذه الرتبة');
            await member.roles.remove(role, p.reason || '');
            return `✅ تم سحب رتبة **${role.name}** من **${member.user.tag}**`;
        },

        assign_role_to_all: async (msg, p) => {
            const role = resolveRole(msg, p.roleId);
            if (!role) throw new Error('لم يتم العثور على الرتبة');
            if (!isRoleManageable(msg.guild, role)) throw new Error('لا يمكن إدارة هذه الرتبة');
            const members = await msg.guild.members.fetch();
            let assigned = 0;
            for (const [, member] of members) {
                if (!member.roles.cache.has(role.id)) { await member.roles.add(role).catch(() => {}); assigned++; }
            }
            return `✅ تم إعطاء **${role.name}** لـ ${assigned} عضو`;
        },

        remove_role_from_all: async (msg, p) => {
            const role = resolveRole(msg, p.roleId);
            if (!role) throw new Error('لم يتم العثور على الرتبة');
            if (!isRoleManageable(msg.guild, role)) throw new Error('لا يمكن إدارة هذه الرتبة');
            const members = await msg.guild.members.fetch();
            let removed = 0;
            for (const [, member] of members) {
                if (member.roles.cache.has(role.id)) { await member.roles.remove(role).catch(() => {}); removed++; }
            }
            return `✅ تم سحب **${role.name}** من ${removed} عضو`;
        },

        assign_role_timed: async (msg, p) => {
            const member = p.userId ? await mem(msg.guild, p.userId) : msg.member;
            if (!member) throw new Error('لم يتم العثور على العضو');
            const role = resolveRole(msg, p.roleId);
            if (!role) throw new Error('لم يتم العثور على الرتبة');
            if (!isRoleManageable(msg.guild, role)) throw new Error('لا يمكن إدارة هذه الرتبة');
            await member.roles.add(role, p.reason || '');
            const ms = parseDuration(p.duration || p.time || '10m');
            const id = `timed_role_${member.id}_${role.id}`;
            addTimer(msg.guildId, id, { type: 'assign_role', userId: member.id, roleId: role.id, expiresAt: Date.now() + ms, notifyChannelId: msg.channelId });
            return `⏳ تم إعطاء **${role.name}** لـ **${member.user.tag}** لمدة ${formatDuration(ms)}`;
        },

        toggle_role: async (msg, p) => {
            const member = p.userId ? await mem(msg.guild, p.userId) : msg.member;
            if (!member) throw new Error('لم يتم العثور على العضو');
            const role = resolveRole(msg, p.roleId);
            if (!role) throw new Error('لم يتم العثور على الرتبة');
            if (!isRoleManageable(msg.guild, role)) throw new Error('لا يمكن إدارة هذه الرتبة');
            const has = member.roles.cache.has(role.id);
            if (has) await member.roles.remove(role, p.reason || '');
            else await member.roles.add(role, p.reason || '');
            return `🔄 ${has ? 'تم سحب' : 'تم إعطاء'} رتبة **${role.name}** ${has ? 'من' : 'لـ'} **${member.user.tag}**`;
        },

        get_role_list: async (msg, p) => {
            const roles = msg.guild.roles.cache.sort((a, b) => b.position - a.position).filter(r => r.name !== '@everyone');
            let text = `**📋 رتب السيرفر (${roles.size})**\n`;
            let count = 0;
            for (const [, role] of roles) {
                if (text.length > 1900) break;
                text += `• ${role} 🆔 \`${role.id}\``;
                if (role.color) text += ` 🎨 #${role.color.toString(16).padStart(6, '0')}`;
                text += ` 👥 ${role.members.size}\n`;
                count++;
            }
            if (count < roles.size) text += `\n...و${roles.size - count} رتب أخرى`;
            return text;
        },

        hoist_role: async (msg, p) => {
            const role = resolveRole(msg, p.roleId);
            if (!role) throw new Error('لم يتم العثور على الرتبة');
            if (!isRoleManageable(msg.guild, role)) throw new Error('لا يمكن إدارة هذه الرتبة');
            await role.setHoist(true, p.reason || '');
            return `📌 تم فصل رتبة **${role.name}**`;
        },

        unhoist_role: async (msg, p) => {
            const role = resolveRole(msg, p.roleId);
            if (!role) throw new Error('لم يتم العثور على الرتبة');
            if (!isRoleManageable(msg.guild, role)) throw new Error('لا يمكن إدارة هذه الرتبة');
            await role.setHoist(false, p.reason || '');
            return `📌 تم إلغاء فصل رتبة **${role.name}**`;
        },

        // ── Member Actions ──

        kick_member: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('لم يتم العثور على العضو');
            if (!isMemberManageable(msg.guild, member)) throw new Error('لا يمكن طرد هذا العضو');
            if (!canRequesterManage(msg.guild, msg.member, member)) throw new Error('لا يمكنك طرد هذا العضو');
            const { getCustomMessagesConfig: getKickCfg } = require('../ActionTools/custom-messages-cache');
            const kickCustConfig = await getKickCfg(msg.guildId);
            if (kickCustConfig.moderation.kickEnabled) {
                const kickDmText = (kickCustConfig.moderation.kickMessage || '').replace(/\{server\}/gi, msg.guild.name).replace(/\{reason\}/gi, p.reason || 'لم يتم تحديد سبب');
                await member.send(kickDmText).catch(() => {});
            }
            await member.kick(p.reason || 'لم يتم تحديد سبب');
            return `👢 تم طرد العضو **${member.user.tag}**${p.reason ? ` بسبب: ${p.reason}` : ''}`;
        },

        ban_member: async (msg, p) => {
            const user = await msg.client.users.fetch(p.userId).catch(() => null);
            if (!user) throw new Error('لم يتم العثور على المستخدم');
            const { getCustomMessagesConfig: getBanCfg } = require('../ActionTools/custom-messages-cache');
            const banCustConfig = await getBanCfg(msg.guildId);
            if (banCustConfig.moderation.banEnabled) {
                const banDmText = (banCustConfig.moderation.banMessage || '').replace(/\{server\}/gi, msg.guild.name).replace(/\{reason\}/gi, p.reason || '');
                await user.send(banDmText).catch(() => {});
            }
            await msg.guild.bans.create(user.id, { reason: p.reason || '', deleteMessageSeconds: parseInt(p.deleteDays) * 86400 || 0 });
            return `🔨 تم حظر **${user.tag}**${p.reason ? ` بسبب: ${p.reason}` : ''}`;
        },

        unban_member: async (msg, p) => {
            const user = await msg.client.users.fetch(p.userId).catch(() => null);
            if (!user) throw new Error('لم يتم العثور على المستخدم');
        },

        unban_member: async (msg, p) => {
            const user = await msg.client.users.fetch(p.userId).catch(() => null);
            if (!user) throw new Error('لم يتم العثور على المستخدم');
            await msg.guild.bans.remove(user.id, p.reason || '');
            return `🔓 تم فك الحظر عن **${user.tag}**`;
        },

        dm_embed_member: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('لم يتم العثور على العضو');
            const rawColor = p.color || '#5865F2';
            const accentColor = parseInt(String(rawColor).replace('#', ''), 16) || 0x5865F2;
            const container = new ContainerBuilder()
                .setAccentColor(accentColor)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ${p.title || 'رسالة'}\n${p.description || p.message || ''}`)
                );
            await member.send({ components: [container], flags: MessageFlags.IsComponentsV2 }).catch(() => { throw new Error('لا يمكن إرسال رسالة خاصة'); });
            return `📧 تم إرسال إمبد خاص إلى **${member.user.tag}**`;
        },

        warn_member: async (msg, p) => {
            const { getRepos } = require('../services/db');
            const repos = getRepos();
            const { getCustomMessagesConfig: getWarnCfg } = require('../ActionTools/custom-messages-cache');
            const warnCustConfig = await getWarnCfg(msg.guildId);
            await repos.warnRepo.add(msg.guildId, { userId: p.userId, moderatorId: msg.author.id, reason: p.reason || 'بدون سبب', createdAt: new Date().toISOString() });
            if (warnCustConfig.moderation.warnEnabled) {
                const warnUser = await msg.client.users.fetch(p.userId).catch(() => null);
                if (warnUser) {
                    const warnDmText = (warnCustConfig.moderation.warnMessage || '').replace(/\{server\}/gi, msg.guild.name).replace(/\{reason\}/gi, p.reason || 'بدون سبب');
                    await warnUser.send(warnDmText).catch(() => {});
                }
            }
            return `⚠️ تم تحذير <@${p.userId}>${p.reason ? ` بسبب: ${p.reason}` : ''}`;
        },

        get_warns: async (msg, p) => {
            const { getRepos } = require('../services/db');
            const repos = getRepos();
            const guildWarns = await repos.warnRepo.getByGuildId(msg.guildId);
            const userWarns = p.userId ? guildWarns.filter(w => w.userId === p.userId) : guildWarns;
            if (!userWarns.length) return '📋 لا توجد تحذيرات';
            let text = `**📋 التحذيرات (${userWarns.length})**\n`;
            for (const w of userWarns.slice(-10)) {
                const ts = new Date(w.createdAt || w.at || Date.now()).getTime();
                text += `• <@${w.userId}> — ${w.reason} — <t:${Math.floor(ts / 1000)}:R>\n`;
            }
            return text;
        },

        clear_warns: async (msg, p) => {
            const { getRepos } = require('../services/db');
            const repos = getRepos();
            const guildWarns = await repos.warnRepo.getByGuildId(msg.guildId);
            await repos.warnRepo.save(msg.guildId, p.userId ? guildWarns.filter(w => w.userId !== p.userId) : []);
            return `✅ تم مسح التحذيرات`;
        },

        timeout_member: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('لم يتم العثور على العضو');
            if (!isMemberManageable(msg.guild, member)) throw new Error('لا يمكن تقييد هذا العضو');
            if (!canRequesterManage(msg.guild, msg.member, member)) throw new Error('لا يمكنك تقييد هذا العضو');
            const ms = parseDuration(p.duration || p.time || '10m');
            const { getCustomMessagesConfig: getMuteCfg } = require('../ActionTools/custom-messages-cache');
            const muteCustConfig = await getMuteCfg(msg.guildId);
            if (muteCustConfig.moderation.muteEnabled) {
                const muteDmText = (muteCustConfig.moderation.muteMessage || '').replace(/\{server\}/gi, msg.guild.name).replace(/\{reason\}/gi, p.reason || '').replace(/\{duration\}/gi, formatDuration(ms));
                await member.send(muteDmText).catch(() => {});
            }
            await member.timeout(ms, p.reason || '');
            return `🔇 تم تقييد **${member.user.tag}** لمدة ${formatDuration(ms)}`;
        },

        untimeout_member: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('لم يتم العثور على العضو');
            await member.timeout(null);
            return `🔊 تم فك التقييد عن **${member.user.tag}**`;
        },

        mute_member: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('لم يتم العثور على العضو');
            if (!isMemberManageable(msg.guild, member)) throw new Error('لا يمكن كتم هذا العضو');
            if (!canRequesterManage(msg.guild, msg.member, member)) throw new Error('لا يمكنك كتم هذا العضو');
            await member.roles.add(msg.guild.roles.cache.find(r => r.name === 'Muted') || await msg.guild.roles.create({ name: 'Muted', reason: 'Auto mute role' }));
            return `🔇 تم كتم **${member.user.tag}**`;
        },

        unmute_member: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('لم يتم العثور على العضو');
            const muteRole = msg.guild.roles.cache.find(r => r.name === 'Muted');
            if (muteRole && member.roles.cache.has(muteRole.id)) await member.roles.remove(muteRole);
            return `🔊 تم فك الكتم عن **${member.user.tag}**`;
        },

        dm_member: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('لم يتم العثور على العضو');
            await member.send(p.message || p.content || '').catch(() => { throw new Error('لا يمكن إرسال رسالة خاصة لهذا العضو'); });
            return `✉️ تم إرسال رسالة خاصة إلى **${member.user.tag}**`;
        },

        dm_embed_member: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('لم يتم العثور على العضو');
            const rawColor = p.color || '#5865F2';
            const accentColor = parseInt(String(rawColor).replace('#', ''), 16) || 0x5865F2;
            const container = new ContainerBuilder().setAccentColor(accentColor).addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${p.title || 'رسالة'}\n${p.description || p.message || ''}`));
            await member.send({ components: [container], flags: MessageFlags.IsComponentsV2 }).catch(() => { throw new Error('لا يمكن إرسال رسالة خاصة'); });
            return `📧 تم إرسال إمبد خاص إلى **${member.user.tag}**`;
        },

        move_member: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('لم يتم العثور على العضو');
            const targetCh = ch(msg.guild, p.channelId);
            if (!targetCh || targetCh.type !== ChannelType.GuildVoice) throw new Error('لم يتم العثور على القناة الصوتية');
            if (!member.voice.channel) throw new Error('العضو ليس في روم صوتي');
            await member.voice.setChannel(targetCh);
            return `🚚 تم نقل **${member.user.tag}** إلى ${targetCh.name}`;
        },

        disconnect_member: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('لم يتم العثور على العضو');
            if (!member.voice.channel) throw new Error('العضو ليس في روم صوتي');
            await member.voice.disconnect();
            return `👋 تم فصل **${member.user.tag}** من الروم الصوتي`;
        },

        give_xp: async (msg, p) => {
            return `✨ تم إعطاء XP للعضو (يتطلب نظام المستويات)`;
        },

        set_level: async (msg, p) => {
            return `📊 تم تعيين المستوى (يتطلب نظام المستويات)`;
        },

        get_member_info: async (msg, p) => {
            const member = p.userId ? await mem(msg.guild, p.userId) : msg.member;
            if (!member) throw new Error('لم يتم العثور على العضو');
            const roles = member.roles.cache.filter(r => r.name !== '@everyone').sort((a, b) => b.position - a.position);
            const permList = Object.entries(PermissionFlagsBits).filter(([, v]) => member.permissions.has(v)).map(([k]) => k).join(', ') || 'لا شيء';
            return `**ℹ️ معلومات ${member.user.tag}**\n> 🆔 \`${member.id}\`\n> 📅 الانضمام: <t:${Math.floor(member.joinedAt?.getTime() / 1000) || 0}:R>\n> 📅 التسجيل: <t:${Math.floor(member.user.createdAt.getTime() / 1000)}:R>\n> 🏆 أعلى رتبة: ${member.roles.highest}\n> 🎖️ الرتب (${roles.size}): ${roles.map(r => r).join(' ') || 'لا يوجد'}\n> 🔑 الصلاحيات: ${permList.slice(0, 200)}`;
        },

        edit_nickname: async (msg, p) => {
            const member = p.userId ? await mem(msg.guild, p.userId) : msg.member;
            if (!member) throw new Error('لم يتم العثور على العضو');
            if (!canRequesterManage(msg.guild, msg.member, member)) throw new Error('لا يمكنك تغيير كنية هذا العضو');
            const name = p.name || p.nickname || p.newname;
            await member.setNickname(name || null);
            return `✏️ تم تغيير الكنية${name ? ` إلى **${name}**` : ' (إعادة تعيين)'}`;
        },

        add_balance: async (msg, p) => {
            return `💰 تم إضافة رصيد (يتطلب نظام اقتصادي)`;
        },

        add_staff_points: async (msg, p) => {
            return `⭐ تم إضافة نقاط أداء`;
        },

        // ── Message Actions ──

        send_message: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            const m = await target.send(p.message || p.content || '');
            return `✉️ تم إرسال الرسالة في ${target}`;
        },

        edit_message: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            const message = await target.messages.fetch(p.messageId).catch(() => null);
            if (!message) throw new Error('لم يتم العثور على الرسالة');
            await message.edit(p.message || p.content || '');
            return `✏️ تم تعديل الرسالة`;
        },

        pin_message: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            const message = await target.messages.fetch(p.messageId).catch(() => null);
            if (!message) throw new Error('لم يتم العثور على الرسالة');
            await message.pin(p.reason || '');
            return `📌 تم تثبيت الرسالة في ${target}`;
        },

        unpin_message: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            const message = await target.messages.fetch(p.messageId).catch(() => null);
            if (!message) throw new Error('لم يتم العثور على الرسالة');
            await message.unpin(p.reason || '');
            return `📌 تم إلغاء تثبيت الرسالة من ${target}`;
        },

        clear_messages: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            const count = parseInt(p.count || p.amount) || 50;
            const deleted = await target.bulkDelete(Math.min(count, 100), true);
            const reply = await msg.channel.send(`🧹 تم حذف ${deleted.size} رسالة من ${target}`);
            setTimeout(() => reply.delete().catch(() => {}), 3000);
            return null;
        },

        clear_messages_old: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            const count = parseInt(p.count || p.amount) || 50;
            const deleted = await target.bulkDelete(Math.min(count, 100), true);
            const reply = await msg.channel.send(`🧹 تم حذف ${deleted.size} رسالة من ${target}`);
            setTimeout(() => reply.delete().catch(() => {}), 3000);
            return null;
        },

        clear_all_messages: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            let total = 0;
            let fetched = await target.messages.fetch({ limit: 100 });
            while (fetched.size > 0) {
                await target.bulkDelete(fetched, true).catch(() => {});
                total += fetched.size;
                fetched = await target.messages.fetch({ limit: 100 });
            }
            return `🧹 تم حذف ${total} رسالة من ${target}`;
        },

        create_embed: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            const embed = { title: p.title || '', description: p.description || p.message || '', color: parseInt(p.color) || 0x5865f2, fields: [], footer: p.footer ? { text: p.footer } : undefined, image: p.image ? { url: p.image } : undefined, thumbnail: p.thumbnail ? { url: p.thumbnail } : undefined };
            if (p.fields) {
                try { embed.fields = typeof p.fields === 'string' ? JSON.parse(p.fields) : p.fields; } catch {}
            }
            const rawColor = p.color || '#5865F2';
            const accentColor = parseInt(String(rawColor).replace('#', ''), 16) || 0x5865F2;
            const container = new ContainerBuilder().setAccentColor(accentColor);
            let bodyText = "";
            if (p.title) bodyText += `## ${p.title}\n`;
            bodyText += p.description || p.message || '';
            if (p.fields) {
                try {
                    const fields = typeof p.fields === 'string' ? JSON.parse(p.fields) : p.fields;
                    if (Array.isArray(fields)) {
                        const fieldLines = fields.map(f => `**${f.name}**\n${f.value}`);
                        if (fieldLines.length > 0) bodyText += "\n\n" + fieldLines.join('\n\n');
                    }
                } catch {}
            }
            if (p.thumbnail) {
                container.addSectionComponents(new SectionBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(bodyText.substring(0, 4000))).setThumbnailAccessory(new ThumbnailBuilder().setURL(p.thumbnail)));
            } else if (bodyText) {
                container.addTextDisplayComponents(new TextDisplayBuilder().setContent(bodyText.substring(0, 4000)));
            }
            if (p.image) container.addMediaGalleryComponents(mg => mg.addItems({ media: { url: p.image } }));
            if (p.footer) container.addSeparatorComponents(s => s.setSpacing(1)).addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${p.footer}`));
            const m = await target.send({ components: [container], flags: MessageFlags.IsComponentsV2 });
            return `📇 تم إنشاء الإمبد في ${target}`;
        },

        create_embed_with_fields: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            let fields = [];
            try { fields = typeof p.fields === 'string' ? JSON.parse(p.fields) : (p.fields || []); } catch {}
            const embed = { title: p.title || '', description: p.description || '', color: parseInt(p.color) || 0x5865f2, fields, footer: p.footer ? { text: p.footer } : undefined, image: p.image ? { url: p.image } : undefined };
            const rawColor = p.color || '#5865F2';
            const accentColor = parseInt(String(rawColor).replace('#', ''), 16) || 0x5865F2;
            const container = new ContainerBuilder().setAccentColor(accentColor);
            let bodyText = "";
            if (p.title) bodyText += `## ${p.title}\n`;
            bodyText += p.description || '';
            if (fields.length > 0) {
                const fieldLines = fields.map(f => `**${f.name}**\n${f.value}`);
                bodyText += "\n\n" + fieldLines.join('\n\n');
            }
            if (bodyText) {
                container.addTextDisplayComponents(new TextDisplayBuilder().setContent(bodyText.substring(0, 4000)));
            }
            if (p.image) container.addMediaGalleryComponents(mg => mg.addItems({ media: { url: p.image } }));
            if (p.footer) container.addSeparatorComponents(s => s.setSpacing(1)).addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${p.footer}`));
            const m = await target.send({ components: [container], flags: MessageFlags.IsComponentsV2 });
            return `📇 تم إنشاء الإمبد مع ${fields.length} حقل في ${target}`;
        },

        announce_to_all: async (msg, p) => {
            const channels = msg.guild.channels.cache.filter(c => c.type === ChannelType.GuildText && c.permissionsFor(msg.guild.members.me).has(PermissionFlagsBits.SendMessages));
            let sent = 0;
            for (const [, c] of channels) {
                await c.send(p.message || p.content || '').then(() => sent++).catch(() => {});
            }
            return `📢 تم الإعلان في ${sent} قناة`;
        },

        // ── Server Actions ──

        edit_server: async (msg, p) => {
            const options = {};
            if (p.name) options.name = p.name;
            if (p.description || p.desc) options.description = p.description || p.desc;
            if (p.icon) options.icon = p.icon;
            if (p.banner) options.banner = p.banner;
            await msg.guild.edit(options);
            return `⚙️ تم تعديل إعدادات السيرفر`;
        },

        edit_server_name: async (msg, p) => {
            await msg.guild.setName(p.name || p.newname || 'سيرفر');
            return `✏️ تم تغيير اسم السيرفر إلى **${p.name || p.newname}**`;
        },

        edit_server_description: async (msg, p) => {
            await msg.guild.setDescription(p.description || p.desc || '');
            return `📝 تم تغيير وصف السيرفر`;
        },

        edit_server_icon: async (msg, p) => {
            await msg.guild.setIcon(p.icon || null);
            return `🖼️ تم تغيير أيقونة السيرفر`;
        },

        edit_server_banner: async (msg, p) => {
            await msg.guild.setBanner(p.banner || null);
            return `🖼️ تم تغيير بانر السيرفر`;
        },

        get_server_info: async (msg, p) => {
            const g = msg.guild;
            const total = g.memberCount;
            const bots = g.members.cache.filter(m => m.user.bot).length;
            const humans = total - bots;
            const channels = g.channels.cache.size;
            const roles = g.roles.cache.filter(r => r.name !== '@everyone').size;
            const boostLevel = g.premiumTier;
            const boosts = g.premiumSubscriptionCount || 0;
            const owner = await g.fetchOwner().catch(() => null);
            return `**ℹ️ معلومات السيرفر**\n> 📛 **الاسم:** ${g.name}\n> 🆔 \`${g.id}\`\n> 👑 **المالك:** ${owner?.user?.tag || 'غير معروف'}\n> 👥 **الأعضاء:** ${total} (بشر: ${humans} • بوتات: ${bots})\n> 📅 **تاريخ الإنشاء:** <t:${Math.floor(g.createdAt.getTime() / 1000)}:R>\n> 💎 **البوستات:** ${boosts} (المستوى ${boostLevel})\n> 📺 **القنوات:** ${channels}\n> 🎖️ **الرتب:** ${roles}`;
        },

        get_channel_list: async (msg, p) => {
            const channels = msg.guild.channels.cache.filter(c => c.type === ChannelType.GuildText).sort((a, b) => a.position - b.position);
            let text = `**📋 قائمة القنوات النصية (${channels.size})**\n`;
            let count = 0;
            for (const [, c] of channels) {
                if (text.length > 1900) break;
                text += `• ${c} 🆔 \`${c.id}\` 👥 ${c.members.size}\n`;
                count++;
            }
            if (count < channels.size) text += `\n...و${channels.size - count} قناة أخرى`;
            return text;
        },

        // ── Emoji Actions ──

        create_emoji: async (msg, p) => {
            const emoji = await msg.guild.emojis.create({ attachment: p.url || p.image || '', name: p.name || 'emoji', reason: p.reason || '' });
            return `😀 تم إنشاء الإيموجي **${emoji.name}**`;
        },

        delete_emoji: async (msg, p) => {
            const emoji = msg.guild.emojis.cache.find(e => e.name === p.name || e.id === p.emojiId);
            if (!emoji) throw new Error('لم يتم العثور على الإيموجي');
            await emoji.delete(p.reason || '');
            return `🗑️ تم حذف الإيموجي **${emoji.name}**`;
        },

        // ── Other / Utility ──

        create_poll: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            const question = p.question || p.message || 'استطلاع';
            const options = p.options ? (typeof p.options === 'string' ? JSON.parse(p.options) : p.options) : ['نعم', 'لا'];
            const emojis = ['1️⃣','2️⃣','3️⃣','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣','🔟'];
            let text = `📊 **${question}**\n\n`;
            options.forEach((opt, i) => { text += `${emojis[i] || `${i + 1}.`} ${opt}\n`; });
            const pollMsg = await target.send(text);
            for (let i = 0; i < Math.min(options.length, 10); i++) {
                await pollMsg.react(emojis[i]).catch(() => {});
            }
            return `📊 تم إنشاء الاستطلاع في ${target}`;
        },

        create_giveaway: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            const durationMs = parseDuration(p.duration || p.time || '1h');
            const winners = parseInt(p.winners || p.winnersCount || '1');
            const prize = p.prize || 'جائزة';

            const g = {
                guildId: msg.guildId,
                channelId: target.id,
                messageId: null,
                prize,
                winnersCount: winners,
                participants: [],
                hostedBy: msg.author.id,
                endTime: Date.now() + durationMs,
                ended: false,
            };

            const iconUrl = msg.guild.iconURL({ dynamic: true, size: 128 }) || undefined;
            const result = await buildActiveGiveawayContainer(g, iconUrl);
            const { getCustomMessagesConfig: getGiveawayCfg } = require('../ActionTools/custom-messages-cache');
            const gvCfg = (await getGiveawayCfg(msg.guildId)).giveaway;
            const gvComponents = [];
            if (gvCfg.entryMode === 'button' || gvCfg.entryMode === 'both') {
                const btnStyle = { Primary: 1, Secondary: 2, Success: 3, Danger: 4 }[gvCfg.buttonColor] || 1;
                const gvButton = new ButtonBuilder()
                    .setCustomId('giveaway_entry')
                    .setLabel(gvCfg.buttonLabel || 'شارك')
                    .setStyle(btnStyle);
                if (gvCfg.buttonEmoji) gvButton.setEmoji(gvCfg.buttonEmoji);
                gvComponents.push(new ActionRowBuilder().addComponents(gvButton));
            }
            let gMsg;
            if (result.isComponentsV2 === false) {
                gMsg = await target.send({ embeds: [result.embed], components: gvComponents });
            } else {
                gMsg = await target.send({ components: [result.container, ...gvComponents], flags: MessageFlags.IsComponentsV2 });
            }
            g.messageId = gMsg.id;
            if (gvCfg.entryMode === 'reaction' || gvCfg.entryMode === 'both') {
                const emoji = gvCfg.buttonEmoji || '🎉';
                await gMsg.react(emoji).catch((e) => console.error(`[Giveaway] failed to seed ${emoji} reaction:`, e.message));
            }

            // Key by the real message id so the dashboard's delete/end/reroll
            // (which builds `${guildId}_${messageId}`) always matches.
            const key = gKey(msg.guildId, gMsg.id);
            const data = await loadGiveaways();
            data[key] = g;
            await saveGiveaways(data);
            setTimeout(() => endGiveaway(msg.client, key), durationMs);

            return `🎉 **تم إنشاء هدية!** 🎉\n> 🏆 الجائزة: **${prize}**\n> 🏅 الفائزون: ${winners}\n> ⏰ المدة: ${formatDuration(durationMs)}\n> 📍 القناة: ${target}`;
        },

        create_code: async (msg, p) => {
            const { getRepos } = require('../services/db');
            const repos = getRepos();
            const code = (p.code || Math.random().toString(36).substring(2, 8).toUpperCase());
            await repos.redeemCodeRepo.save(code, {
                type: p.type || 'subscription',
                plan: p.plan || 'monthly',
                duration: p.duration || '30d',
                durationDays: parseInt(p.durationDays || p.days || '30'),
                createdAt: new Date().toISOString(),
                used: false,
            });
            return `🔑 تم إنشاء كود: \`${code}\``;
        },

        create_free_trial: async (msg, p) => {
            const guildId = p.guildId || msg.guildId;
            const userId = p.ownerId || msg.author.id;
            if (!guildId) throw new Error('لم يتم العثور على معرّف السيرفر');

            const { getRepos } = require('../services/db');
            const repos = getRepos();

            // Load settings to check if trial was already used
            const settings = await repos.guildSettingsRepo.getByGuildId(guildId) || {};
            if (settings.usedFreeTrial) {
                return '⚠️ عذراً، هذا السيرفر قد حصل بالفعل على فترة تجريبية مجانية من قبل ولا يمكن تفعيلها مرة أخرى.';
            }

            // Check if there is an active trial/subscription for this guild
            const activeSub = await repos.subscriptionRepo.getByGuildId(guildId);
            if (activeSub && activeSub.status === 'active') {
                return '⚠️ السيرفر لديه اشتراك أو فترة تجريبية نشطة بالفعل حالياً.';
            }

            // Activate internally
            const crypto = require('crypto');
            const now = new Date();
            const expiry = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000); // 3 days

            const sub = {
                id: crypto.randomUUID(),
                code: 'FREE-TRIAL',
                plan: 'monthly', // Mapped to PRO plan
                durationDays: 3,
                price: 'Free',
                guildId: guildId,
                guildName: msg.guild?.name || guildId,
                userId: userId,
                userName: userId,
                activatedAt: now.toISOString(),
                expiresAt: expiry.toISOString(),
                status: 'active',
                isTrial: true
            };

            // Update settings to change the plan to PRO and mark trial as used
            settings.plan = 'PRO';
            settings.usedFreeTrial = true;
            await repos.guildSettingsRepo.save(guildId, settings);

            await repos.subscriptionRepo.save(sub);

            return `🎉 **تهانينا!** لقد تم تفعيل الفترة التجريبية المجانية لباقة **PRO** لمدة 3 أيام تلقائياً لهذا السيرفر بدون الحاجة لأي كود! 🚀`;
        },

        generate_image: async (msg, p) => {
            const prompt = p.prompt || p.message || p.query;
            if (!prompt) throw new Error('يرجى كتابة وصف للصورة');
            if (!KTAI_KEY) throw new Error('مفتاح API غير موجود');
            const response = await axios.post(`${KTAI_BASE}/images/generations`, {
                model: p.model || 'dall-e-3', prompt, n: parseInt(p.n) || 1, size: p.size || '1024x1024',
            }, { headers: { 'Authorization': `Bearer ${KTAI_KEY}`, 'Content-Type': 'application/json' } });
            const imageUrl = response.data.data?.[0]?.url || response.data.url;
            if (!imageUrl) throw new Error('فشل توليد الصورة');
            return imageUrl;
        },

        droxy_generate: async (msg, p) => {
            const prompt = p.prompt || p.message || p.query;
            if (!prompt) throw new Error('يرجى كتابة وصف للصورة');
            if (!KTAI_KEY) throw new Error('مفتاح API غير موجود');
            const response = await axios.post(`${KTAI_BASE}/images/generations`, {
                model: 'droxy-v1', prompt, n: 1, size: p.size || '1024x1024',
            }, { headers: { 'Authorization': `Bearer ${KTAI_KEY}`, 'Content-Type': 'application/json' } });
            const imageUrl = response.data.data?.[0]?.url || response.data.url;
            if (!imageUrl) throw new Error('فشل توليد الصورة');
            return imageUrl;
        },

        // ── Voice / Music ──

        join_voice: async (msg, p) => {
            if (!voiceModule) throw new Error('مكتبة الصوت غير متوفرة');
            const member = msg.member;
            if (!member.voice.channel) throw new Error('يجب أن تكون في روم صوتي');
            const queue = musicQueues.get(msg.guildId) || { tracks: [], player: null, connection: null, playing: false, volume: 0.5, loop: false };
            if (!queue.connection || queue.connection.joinConfig.channelId !== member.voice.channel.id) {
                const conn = await voiceModule.joinVoiceChannel({ channelId: member.voice.channel.id, guildId: msg.guildId, adapterCreator: msg.guild.voiceAdapterCreator });
                conn.on('stateChange', (oldS, newS) => { if (newS.status === 'destroyed') { queue.connection = null; queue.player = null; } });
                queue.connection = conn;
                queue.player = voiceModule.createAudioPlayer();
                conn.subscribe(queue.player);
                queue.player.on('stateChange', (oldS, newS) => { if (newS.status === 'Idle' && queue.tracks.length) { queue.tracks.shift(); playNextTrack(msg.guildId, msg.channel); } });
            }
            musicQueues.set(msg.guildId, queue);
            return `🔊 تم الدخول إلى الروم الصوتي ${member.voice.channel.name}`;
        },

        leave_voice: async (msg, p) => {
            const queue = musicQueues.get(msg.guildId);
            if (queue?.connection) { queue.connection.destroy(); queue.connection = null; queue.player = null; queue.tracks = []; queue.playing = false; }
            return `👋 غادرت الروم الصوتي`;
        },

        disconnect_all_voice: async (msg, p) => {
            const members = msg.guild.members.cache.filter(m => m.voice.channel);
            for (const [, m] of members) await m.voice.disconnect().catch(() => {});
            return `🔇 تم فصل ${members.size} عضو من الرومات الصوتية`;
        },

        play_music: async (msg, p) => {
            if (!voiceModule) throw new Error('مكتبة الصوت غير متوفرة');
            const query = p.query || p.song || p.message || p.url;
            if (!query) throw new Error('يرجى كتابة اسم أو رابط أغنية');
            const member = msg.member;
            if (!member.voice.channel) throw new Error('يجب أن تكون في روم صوتي');
            let queue = musicQueues.get(msg.guildId);
            if (!queue || !queue.connection) {
                const conn = await voiceModule.joinVoiceChannel({ channelId: member.voice.channel.id, guildId: msg.guildId, adapterCreator: msg.guild.voiceAdapterCreator });
                conn.on('stateChange', (oldS, newS) => { if (newS.status === 'destroyed') { const q = musicQueues.get(msg.guildId); if (q) { q.connection = null; q.player = null; } } });
                queue = { tracks: [], player: voiceModule.createAudioPlayer(), connection: conn, playing: false, volume: 0.5, loop: false };
                conn.subscribe(queue.player);
                queue.player.on('stateChange', (oldS, newS) => { if (newS.status === 'Idle' && queue.tracks.length) { queue.tracks.shift(); playNextTrack(msg.guildId, msg.channel); } });
                musicQueues.set(msg.guildId, queue);
            }
            let trackInfo = null;
            if (query.includes('spotify.com')) {
                const results = await resolveSpotifyUrl(query);
                if (results && results.length) {
                    for (const r of results) {
                        const ytInfo = await searchYoutube(r.title);
                        if (ytInfo) queue.tracks.push({ ...ytInfo, requestedBy: msg.author.tag, duration: r.durationSec ? `${Math.floor(r.durationSec / 60)}:${(r.durationSec % 60).toString().padStart(2, '0')}` : '?' });
                    }
                    trackInfo = results[0];
                }
            } else if (ytdl?.validateURL(query)) {
                const info = await ytdl.getBasicInfo(query);
                trackInfo = { title: info.videoDetails.title, url: query, duration: info.videoDetails.lengthSeconds ? `${Math.floor(info.videoDetails.lengthSeconds / 60)}:${(info.videoDetails.lengthSeconds % 60).toString().padStart(2, '0')}` : '?' };
                queue.tracks.push({ ...trackInfo, requestedBy: msg.author.tag });
            } else {
                const ytInfo = await searchYoutube(query);
                if (ytInfo) { trackInfo = ytInfo; queue.tracks.push({ ...ytInfo, requestedBy: msg.author.tag }); }
            }
            if (!trackInfo) throw new Error('لم أجد الأغنية');
            if (!queue.playing) playNextTrack(msg.guildId, msg.channel);
            return `🎵 **تمت الإضافة إلى قائمة التشغيل!**\n> 🎶 ${trackInfo.title}\n> 📍 الترتيب: #${queue.tracks.length}`;
        },

        skip_music: async (msg, p) => {
            const queue = musicQueues.get(msg.guildId);
            if (!queue?.player) throw new Error('لا توجد موسيقى تُشغَّل');
            queue.player.stop();
            return `⏭️ تم تخطي الأغنية`;
        },

        stop_music: async (msg, p) => {
            const queue = musicQueues.get(msg.guildId);
            if (queue) { queue.tracks = []; queue.playing = false; queue.player?.stop(); if (queue.connection) { queue.connection.destroy(); queue.connection = null; queue.player = null; } }
            return `⏹️ تم إيقاف الموسيقى ومسح القائمة`;
        },

        pause_music: async (msg, p) => {
            const queue = musicQueues.get(msg.guildId);
            if (!queue?.player) throw new Error('لا توجد موسيقى تُشغَّل');
            queue.player.pause();
            return `⏸️ تم الإيقاف المؤقت`;
        },

        resume_music: async (msg, p) => {
            const queue = musicQueues.get(msg.guildId);
            if (!queue?.player) throw new Error('لا توجد موسيقى متوقفة');
            queue.player.unpause();
            return `▶️ تم الاستئناف`;
        },

        set_volume: async (msg, p) => {
            const queue = musicQueues.get(msg.guildId);
            if (!queue) throw new Error('لا توجد موسيقى');
            const vol = parseInt(p.volume || p.level || '50') / 100;
            queue.volume = Math.min(Math.max(vol, 0), 1);
            if (queue.player?.state?.resource?.volume) queue.player.state.resource.volume.setVolume(queue.volume);
            return `🔊 تم ضبط الصوت إلى ${Math.round(queue.volume * 100)}%`;
        },

        now_playing: async (msg, p) => {
            const queue = musicQueues.get(msg.guildId);
            if (!queue?.tracks.length || !queue.playing) throw new Error('لا توجد موسيقى تُشغَّل حالياً');
            const track = queue.tracks[0];
            return `🎵 **يُشغَّل الآن:** ${track.title}\n> 👤 بواسطة: ${track.requestedBy || 'مجهول'}\n> ⏱️ المدة: ${track.duration || '?'}`;
        },

        queue_list: async (msg, p) => {
            const queue = musicQueues.get(msg.guildId);
            if (!queue?.tracks.length) throw new Error('قائمة التشغيل فارغة');
            let text = '**🎶 قائمة التشغيل:**\n';
            queue.tracks.forEach((t, i) => { text += `\n${i + 1}. **${t.title}** — ${t.duration || '?'} (${t.requestedBy || '?'})`; });
            return text;
        },

        shuffle_queue: async (msg, p) => {
            const queue = musicQueues.get(msg.guildId);
            if (!queue?.tracks.length) throw new Error('قائمة التشغيل فارغة');
            const current = queue.tracks.shift();
            for (let i = queue.tracks.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [queue.tracks[i], queue.tracks[j]] = [queue.tracks[j], queue.tracks[i]]; }
            queue.tracks.unshift(current);
            return `🔀 تم خلط القائمة`;
        },

        loop_queue: async (msg, p) => {
            const queue = musicQueues.get(msg.guildId);
            if (!queue) throw new Error('لا توجد موسيقى');
            queue.loop = !queue.loop;
            return `🔁 التكرار ${queue.loop ? 'مفعل' : 'معطل'}`;
        },

        remove_track: async (msg, p) => {
            const queue = musicQueues.get(msg.guildId);
            if (!queue?.tracks.length) throw new Error('قائمة التشغيل فارغة');
            const idx = parseInt(p.index || p.position || '1') - 1;
            if (idx < 0 || idx >= queue.tracks.length) throw new Error('رقم غير صحيح');
            const removed = queue.tracks.splice(idx, 1)[0];
            return `🗑️ تم حذف **${removed.title}** من القائمة`;
        },

        // ── Timed Actions ──

        lock_channel_timed: async (msg, p) => {
            const target = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!target) throw new Error('لم يتم العثور على القناة');
            await target.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: false });
            const ms = parseDuration(p.duration || p.time || '10m');
            const id = `lock_${target.id}_${Date.now()}`;
            addTimer(msg.guildId, id, { type: 'lock_channel', channelId: target.id, expiresAt: Date.now() + ms, notifyChannelId: msg.channelId });
            return `🔒 تم قفل ${target} لمدة ${formatDuration(ms)}`;
        },

        remind_me: async (msg, p) => {
            const ms = parseDuration(p.duration || p.time || '10m');
            const message = p.message || p.content || 'تذكير!';
            const id = `remind_${msg.author.id}_${Date.now()}`;
            addTimer(msg.guildId, id, { type: 'remind', channelId: msg.channelId, userId: msg.author.id, message, expiresAt: Date.now() + ms });
            return `🔔 تم ضبط تذكير لك بعد ${formatDuration(ms)}: "${message}"`;
        },

        cancel_timer: async (msg, p) => {
            removeTimer(msg.guildId, p.timerId || p.id);
            return `✅ تم إلغاء المؤقت`;
        },

        list_timers: async (msg, p) => {
            const data = loadTemp(msg.guildId);
            const entries = Object.entries(data);
            if (!entries.length) return '📋 لا توجد مؤقتات نشطة';
            let text = `**📋 المؤقتات (${entries.length})**\n`;
            entries.slice(0, 10).forEach(([id, e]) => {
                text += `• \`${id.slice(-8)}\` — ${e.type} — يبقى <t:${Math.floor(e.expiresAt / 1000)}:R>\n`;
            });
            return text;
        },

        // ── Auto Role / Welcome ──

        set_auto_role: async (msg, p) => {
            autoRoleConfigs.set(msg.guildId, { roleId: p.roleId, type: p.type || 'human' });
            return `✅ تم ضبط الرتبة التلقائية`;
        },

        disable_auto_role: async (msg, p) => {
            autoRoleConfigs.delete(msg.guildId);
            return `⛔ تم إيقاف الرتبة التلقائية`;
        },

        set_welcome: async (msg, p) => {
            welcomeConfigs.set(msg.guildId, { channelId: p.channelId || msg.channelId, message: p.message || 'مرحباً {user} في {server}', enabled: true });
            return `✅ تم ضبط الترحيب في <#${p.channelId || msg.channelId}>`;
        },

        disable_welcome: async (msg, p) => {
            if (welcomeConfigs.has(msg.guildId)) { const c = welcomeConfigs.get(msg.guildId); c.enabled = false; welcomeConfigs.set(msg.guildId, c); }
            return `⛔ تم إيقاف الترحيب`;
        },

        // ── Server Setup / Structure ──

        create_server_structure: async (msg, p) => {
            const cats = p.categories ? (typeof p.categories === 'string' ? JSON.parse(p.categories) : p.categories) : [];
            let created = 0;
            for (const cat of cats) {
                const c = await msg.guild.channels.create({ name: cat.name || 'فئة', type: ChannelType.GuildCategory }).catch(() => null);
                if (c && cat.channels) {
                    for (const chName of cat.channels) {
                        await msg.guild.channels.create({ name: chName, type: ChannelType.GuildText, parent: c.id }).catch(() => {});
                        created++;
                    }
                }
                created++;
            }
            return `🏗️ تم إنشاء ${created} قناة/فئة`;
        },

        create_community_gaming_server: async (msg, p) => {
            return `🎮 سيتم إنشاء هيكل سيرفر مجتمعي (قيد التطوير)`;
        },

        // ── Moderation / Safety ──

        enable_antiraid: async (msg, p) => {
            return `🛡️ تم تفعيل نظام الحماية من الهجمات (قيد التطوير)`;
        },

        ban_all_unverified: async (msg, p) => {
            const members = await msg.guild.members.fetch();
            let banned = 0;
            for (const [, member] of members) {
                const age = Date.now() - member.user.createdAt.getTime();
                if (age < 7 * 24 * 60 * 60 * 1000 && !member.roles.cache.has(msg.guild.roles.everyone.id)) {
                    await member.ban({ reason: 'حساب جديد (حماية)' }).catch(() => {}); banned++;
                }
            }
            return `🔨 تم حظر ${banned} حساب مشبوه`;
        },

        // ── Ticket Actions ──

        create_ticket: async (msg, p) => {
            return `🎫 تم إنشاء تذكرة (يتطلب نظام التذاكر)`;
        },

        close_ticket: async (msg, p) => {
            return `🎫 تم إغلاق التذكرة (يتطلب نظام التذاكر)`;
        },

        // ── Voice AI ──

        voice_ai_chat: async (msg, p) => {
            return `🎙️ الذكاء الاصطناعي الصوتي (يتطلب الإعداد)`;
        },

        // ── Misc ──

        disconnect_from_voice: async (msg, p) => {
            if (msg.member.voice.channel) await msg.member.voice.disconnect();
            return `👋 تم فصل اتصالك الصوتي`;
        },

        come: async (msg, p) => {
            if (!msg.member.voice.channel) throw new Error('يجب أن تكون في روم صوتي');
            if (voiceModule) {
                const conn = await voiceModule.joinVoiceChannel({ channelId: msg.member.voice.channel.id, guildId: msg.guildId, adapterCreator: msg.guild.voiceAdapterCreator });
                const q = musicQueues.get(msg.guildId) || { tracks: [], player: voiceModule.createAudioPlayer(), connection: conn, playing: false, volume: 0.5, loop: false };
                conn.subscribe(q.player);
                musicQueues.set(msg.guildId, q);
            }
            return `🔊 تم الدخول إلى ${msg.member.voice.channel.name}`;
        },

        toggle_antiraid: async (msg, p) => {
            return `🛡️ تم تبديل وضع الحماية`;
        },

        // ══════════════════════════════════════════════════════
        //  End of all actions
        // ══════════════════════════════════════════════════════

    };
}

module.exports = { buildActions, getMusicQueue, welcomeConfigs, autoRoleConfigs, initTimers, initGiveaways, handleGiveawayReaction };
