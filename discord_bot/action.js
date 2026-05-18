/**
 * ═══════════════════════════════════════════════════════════════
 *  FLYT — Universal Action Engine
 *  كل إجراءات الديسكورد في ملف واحد قوي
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

// ══════════════════════════════════════════════════════════════
//  Timer Manager — إدارة المؤقتات مع حفظ في temp.json
// ══════════════════════════════════════════════════════════════

const MEMORY_DIR = path.join(__dirname, 'memory');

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

// تحليل المدة: يقبل "30m" "2h" "1d" أو رقم (دقائق)
function parseDuration(str) {
    if (!str) return 0;
    const s = String(str).trim().toLowerCase();
    const num = parseFloat(s);
    if (s.endsWith('d'))  return parseFloat(s) * 24 * 60 * 60 * 1000;
    if (s.endsWith('h'))  return parseFloat(s) * 60 * 60 * 1000;
    if (s.endsWith('m'))  return parseFloat(s) * 60 * 1000;
    if (s.endsWith('s'))  return parseFloat(s) * 1000;
    // رقم بدون وحدة = دقائق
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

// استعادة المؤقتات عند تشغيل البوت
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
                // منتهية — نفّذ فوراً
                await runTimerAction(client, guildId, id, entry).catch(() => {});
            } else {
                // جدول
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
                if (notifyCh) {
                    notifyCh.send(`🔓 انتهى القفل المؤقت — تم فتح قناة <#${entry.channelId}> تلقائياً`).catch(() => {});
                }
            }
        } else if (entry.type === 'assign_role') {
            const member = await guild.members.fetch(entry.userId).catch(() => null);
            const role   = guild.roles.cache.get(entry.roleId);
            if (member && role) {
                await member.roles.remove(role).catch(() => {});
                const notifyCh = guild.channels.cache.get(entry.notifyChannelId);
                if (notifyCh) {
                    notifyCh.send(`⏰ انتهت مدة الرتبة المؤقتة — تم سحب رتبة **${role.name}** من <@${entry.userId}>`).catch(() => {});
                }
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
//  Spotify Integration — Client Credentials Flow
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

// يعيد قائمة { title, durationSec } من رابط Spotify
async function resolveSpotifyUrl(url) {
    const match = url.match(/spotify\.com\/(track|album|playlist)\/([A-Za-z0-9]+)/);
    if (!match) return null;
    const [, type, id] = match;
    const token = await getSpotifyToken();
    if (!token) return null;
    const headers = { Authorization: `Bearer ${token}` };

    if (type === 'track') {
        const { data } = await axios.get(`https://api.spotify.com/v1/tracks/${id}`, { headers });
        return [{
            title: `${data.name} ${data.artists.map(a => a.name).join(', ')}`,
            durationSec: Math.floor(data.duration_ms / 1000),
        }];
    }
    if (type === 'playlist') {
        let allItems = [];
        let url = `https://api.spotify.com/v1/playlists/${id}/tracks?limit=100`;
        while (url) {
            const { data } = await axios.get(url, { headers });
            allItems = allItems.concat(data.items);
            url = data.next || null;
        }
        return allItems
            .filter(i => i.track)
            .map(i => ({
                title: `${i.track.name} ${i.track.artists.map(a => a.name).join(', ')}`,
                durationSec: Math.floor(i.track.duration_ms / 1000),
            }));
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
        return allTracks.map(t => ({
            title: `${t.name} ${artist}`,
            durationSec: Math.floor(t.duration_ms / 1000),
        }));
    }
    return null;
}

// يبحث عن مقطع يوتيوب من اسم الأغنية
async function searchYoutube(title) {
    // جرب play-dl أولاً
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
    // بديل: yt-search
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

const musicQueues = new Map();

function getMusicQueue(guildId) {
    if (!musicQueues.has(guildId)) {
        musicQueues.set(guildId, {
            tracks: [],
            player: null,
            connection: null,
            playing: false,
            volume: 0.5,
            loop: false,
        });
    }
    return musicQueues.get(guildId);
}

async function playNextTrack(guildId, channel) {
    if (!voiceModule) return;
    const queue = getMusicQueue(guildId);
    if (!queue.tracks.length) {
        queue.playing = false;
        if (queue.connection) {
            setTimeout(() => {
                const q = getMusicQueue(guildId);
                if (!q.tracks.length && q.connection) {
                    q.connection.destroy();
                    q.connection = null;
                }
            }, 30000);
        }
        return;
    }

    if (!queue.player) return;

    const track = queue.tracks[0];
    try {
        let resource;

        // ytdl → ffmpeg → opus (الطريقة الأكثر استقراراً)
        if (ytdl && ytdl.validateURL(track.url)) {
            try {
                const { spawn } = require('child_process');
                const ytStream = ytdl(track.url, {
                    filter: fmt => fmt.hasAudio,
                    quality: 'highestaudio',
                    highWaterMark: 1 << 25,
                });
                const ffmpeg = spawn('ffmpeg', [
                    '-reconnect', '1', '-reconnect_streamed', '1', '-reconnect_delay_max', '5',
                    '-i', 'pipe:0',
                    '-analyzeduration', '0', '-loglevel', '0',
                    '-f', 's16le', '-ar', '48000', '-ac', '2',
                    'pipe:1',
                ], { stdio: ['pipe', 'pipe', 'ignore'] });
                ytStream.pipe(ffmpeg.stdin);
                ytStream.on('error', () => ffmpeg.stdin.destroy());
                resource = voiceModule.createAudioResource(ffmpeg.stdout, {
                    inputType: voiceModule.StreamType.Raw,
                    inlineVolume: true,
                });
            } catch (e) {
                console.warn('[Music] ytdl+ffmpeg failed:', e.message);
                resource = null;
            }
        }

        // بديل: play-dl مباشرة
        if (!resource && playdl) {
            const s = await playdl.stream(track.url, { quality: 0 });
            resource = voiceModule.createAudioResource(s.stream, {
                inputType: s.type,
                inlineVolume: true,
            });
        }

        if (!resource) throw new Error('تعذر تشغيل الأغنية');

        resource.volume?.setVolume(queue.volume);
        queue.player.play(resource);
        queue.playing = true;

        if (channel) {
            channel.send(`🎵 **يُشغَّل الآن:** ${track.title}\n⏱️ المدة: ${track.duration || 'غير معروف'} • 👤 ${track.requestedBy || 'مجهول'}`).catch(() => {});
        }
    } catch (err) {
        console.error('[Music] playNextTrack error:', err.message);
        if (channel) {
            channel.send(`⚠️ فشل تشغيل **${track.title}**: ${err.message} — أحاول الأغنية التالية...`).catch(() => {});
        }
        queue.tracks.shift();
        if (queue.tracks.length) {
            await playNextTrack(guildId, channel);
        } else {
            queue.playing = false;
            if (channel) channel.send('❌ انتهت القائمة ولم يمكن تشغيل أي أغنية.').catch(() => {});
        }
    }
}

// Legacy in-memory giveaways (unused now, kept for compat)
const giveaways = new Map();
const welcomeConfigs = new Map();
const autoRoleConfigs = new Map();

// ══════════════════════════════════════════════════════════════
//  🎉 Giveaway System — نظام الهدايا المستمر
// ══════════════════════════════════════════════════════════════

const GIVEAWAY_PATH = path.join(__dirname, 'giveaway.json');

function loadGiveaways() {
    try {
        if (!fs.existsSync(GIVEAWAY_PATH)) return {};
        return JSON.parse(fs.readFileSync(GIVEAWAY_PATH, 'utf8'));
    } catch { return {}; }
}

function saveGiveaways(data) {
    try { fs.writeFileSync(GIVEAWAY_PATH, JSON.stringify(data, null, 2), 'utf8'); } catch {}
}

function gKey(guildId, messageId) { return `${guildId}_${messageId}`; }

function buildActiveGiveawayContainer(g, guildIconUrl) {
    const endTs = Math.floor(g.endTime / 1000);
    const bodyText =
        `> 🏆 **الجائزة:** ${g.prize}\n` +
        `> 🎟️ **المشاركون:** **${g.participants.length}** شخص\n` +
        `> 🏅 **عدد الفائزين:** **${g.winnersCount}**\n` +
        `> ⏰ **ينتهي:** <t:${endTs}:R> — <t:${endTs}:f>\n` +
        `> 👤 **بواسطة:** <@${g.hostedBy}>`;

    const container = new ContainerBuilder().setAccentColor(0xFF6600);

    if (guildIconUrl) {
        container.addSectionComponents(
            new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent('## 🎉  G I V E A W A Y  🎉')
                )
                .setThumbnailAccessory(new ThumbnailBuilder().setURL(guildIconUrl))
        );
    } else {
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent('## 🎉  G I V E A W A Y  🎉')
        );
    }

    container
        .addSeparatorComponents(s => s.setSpacing(1))
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(bodyText))
        .addSeparatorComponents(s => s.setSpacing(1))
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`🎊 اضغط على **🎉** للمشاركة في الهدية!\n-# 🏆 ${g.winnersCount} فائز • ينتهي في <t:${endTs}:R>`)
        );

    return container;
}

async function endGiveaway(client, key) {
    const data = loadGiveaways();
    const g    = data[key];
    if (!g || g.ended) return;
    g.ended = true;
    saveGiveaways(data);

    const guild = client.guilds.cache.get(g.guildId);
    if (!guild) return;
    const channel = guild.channels.cache.get(g.channelId);
    if (!channel) return;
    const gMsg = await channel.messages.fetch(g.messageId).catch(() => null);
    if (!gMsg) return;

    const iconUrl = guild.iconURL({ dynamic: true, size: 128 }) || undefined;
    const participants = (g.participants || []).filter(uid => uid !== client.user.id);

    if (!participants.length) {
        const noWinContainer = new ContainerBuilder()
            .setAccentColor(0xFF4444)
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `## 🎉 انتهت الهدية!\n` +
                    `> 🏆 **الجائزة:** ${g.prize}\n\n❌ **لم يشارك أحد!**`
                )
            );
        await gMsg.edit({ components: [noWinContainer], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
        delete data[key];
        saveGiveaways(data);
        return;
    }

    // إذا عدد المشاركين أقل من عدد الفائزين المطلوب، لا يفوز أحد
    if (participants.length < g.winnersCount) {
        const notEnoughContainer = new ContainerBuilder()
            .setAccentColor(0xFF4444)
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `## 🎉 انتهت الهدية!\n` +
                    `> 🏆 **الجائزة:** ${g.prize}\n\n` +
                    `❌ **لم يكن هناك فائز!**\n` +
                    `> 👥 **المشاركون:** ${participants.length} شخص\n` +
                    `> 🎊 **الفائزين المطلوبين:** ${g.winnersCount}\n\n` +
                    `عدد المشاركين أقل من عدد الفائزين المطلوب.`
                )
            );
        await gMsg.edit({ components: [notEnoughContainer], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
        await channel.send(`❌ **انتهت الهدية بدون فائز!** عدد المشاركين (${participants.length}) أقل من عدد الفائزين المطلوب (${g.winnersCount}).`).catch(() => {});
        delete data[key];
        saveGiveaways(data);
        return;
    }

    const shuffled = [...participants].sort(() => Math.random() - 0.5);
    const winners  = shuffled.slice(0, Math.min(g.winnersCount, participants.length));
    const winMention = winners.map(w => `<@${w}>`).join(', ');

    const endedContainer = new ContainerBuilder()
        .setAccentColor(0xFF6600)
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent('## 🎉 انتهت الهدية!')
        )
        .addSeparatorComponents(s => s.setSpacing(1))
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `> 🏆 **الجائزة:** ${g.prize}\n` +
                `> 🎊 **الفائزون:** ${winMention}\n` +
                `> 🎟️ **المشاركون:** ${participants.length} شخص\n` +
                `> 👤 **بواسطة:** <@${g.hostedBy}>`
            )
        )
        .addSeparatorComponents(s => s.setSpacing(1))
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent('-# 🎉 انتهت الهدية!')
        );

    await gMsg.edit({ components: [endedContainer], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
    await channel.send(`🎉 مبروك ${winMention}! فزتم بـ **${g.prize}**! 🎊`).catch(() => {});

    delete data[key];
    saveGiveaways(data);
}

async function handleGiveawayReaction(reaction, user, added) {
    if (user.bot) return;
    if (reaction.emoji.name !== '🎉') return;

    const guildId   = reaction.message.guild?.id;
    const messageId = reaction.message.id;
    if (!guildId || !messageId) return;

    const key  = gKey(guildId, messageId);
    const data = loadGiveaways();
    const g    = data[key];
    if (!g || g.ended) return;

    if (added) {
        if (!g.participants.includes(user.id)) g.participants.push(user.id);
    } else {
        g.participants = g.participants.filter(uid => uid !== user.id);
    }
    saveGiveaways(data);

    // Update embed participant count
    const guild   = reaction.message.guild;
    const channel = guild.channels.cache.get(g.channelId);
    if (!channel) return;
    const gMsg = await channel.messages.fetch(messageId).catch(() => null);
    if (!gMsg) return;
    const iconUrl = guild.iconURL({ dynamic: true, size: 128 }) || undefined;
    const updatedContainer = buildActiveGiveawayContainer(g, iconUrl);
    await gMsg.edit({ components: [updatedContainer], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
}

async function initGiveaways(client) {
    const data = loadGiveaways();
    for (const [key, g] of Object.entries(data)) {
        if (g.ended) continue;
        const delay = Math.max(g.endTime - Date.now(), 0);
        setTimeout(() => endGiveaway(client, key), delay);
    }
    const count = Object.values(data).filter(g => !g.ended).length;
    if (count > 0) console.log(`[Giveaway] ✅ Restored ${count} active giveaway(s)`);
}

// ── مساعدات عامة ──────────────────────────────────────────────
const ch  = (g, id) => g.channels.cache.get(id) || g.channels.cache.find(c => c.name === id);
const ro  = (g, id) => g.roles.cache.get(id)    || g.roles.cache.find(r => r.name === id);
const mem = async (g, id) => { try { return await g.members.fetch(id); } catch { return null; } };

const resolveChannel = (msg, id) => {
    if (!id) return msg.channel;
    return ch(msg.guild, id) || msg.channel;
};

const resolveRole = (msg, id) => {
    if (!id) return msg.guild.roles.everyone;
    return ro(msg.guild, id);
};

// تحقق من أن الدور قابل للإدارة من البوت (تحت رتبته في الهرم)
const isRoleManageable = (guild, role) => {
    if (!role) return false;
    if (role.managed) return false; // دور مرتبط بتكامل خارجي
    const botMember = guild.members.me;
    if (botMember.permissions.has(PermissionFlagsBits.Administrator)) return true;
    const botHighest = botMember.roles.highest.position;
    return role.position < botHighest;
};

// تحقق من أن العضو قابل للإدارة من قِبَل البوت
const isMemberManageable = (guild, member) => {
    if (!member) return false;
    const botMember = guild.members.me;
    if (member.id === guild.ownerId) return false;
    if (botMember.permissions.has(PermissionFlagsBits.Administrator)) {
        return member.roles.highest.position < botMember.roles.highest.position;
    }
    return member.manageable;
};

// تحقق من أن المستخدم الطالب يملك صلاحية التحكم في العضو المستهدف
const canRequesterManage = (guild, requester, target) => {
    if (!requester || !target) return false;
    // لا يمكن إدارة صاحب السيرفر
    if (target.id === guild.ownerId) return false;
    // صاحب السيرفر يستطيع إدارة الجميع
    if (requester.id === guild.ownerId) return true;
    // الأدمن يحتاج رتبته تكون أعلى من الهدف
    if (requester.permissions.has(PermissionFlagsBits.Administrator)) {
        return requester.roles.highest.position > target.roles.highest.position;
    }
    // فحص تسلسل الرتب: رتبة الطالب يجب أن تكون أعلى من الهدف
    return requester.roles.highest.position > target.roles.highest.position;
};

// تحقق من أن الطالب يملك صلاحية إدارة رتبة معينة
const canRequesterManageRole = (guild, requester, role) => {
    if (!requester || !role) return false;
    if (role.managed) return false;
    if (requester.id === guild.ownerId) return true;
    if (requester.permissions.has(PermissionFlagsBits.Administrator)) {
        return requester.roles.highest.position > role.position;
    }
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

// بناء صلاحيات من نص (مثل ViewChannel|SendMessages)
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

        // ╔══════════════════════════════════════╗
        // ║         إدارة القنوات النصية         ║
        // ╚══════════════════════════════════════╝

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
                name: p.name || p.channelName || 'فئة-جديدة',
                type: ChannelType.GuildCategory,
                position: p.position ? parseInt(p.position) : undefined,
                permissionOverwrites: permOverwrites.length ? permOverwrites : undefined,
            });
            return `✅ تم إنشاء الفئة **${c.name}** (ID: ${c.id})`;
        },

        set_category_position: async (msg, p) => {
            const cat = ch(msg.guild, p.categoryId || p.name);
            if (!cat) throw new Error('الفئة غير موجودة');
            await cat.setPosition(parseInt(p.position));
            return `📍 تم تغيير ترتيب الفئة **${cat.name}**`;
        },

        create_stage_channel: async (msg, p) => {
            const parent = p.categoryId ? ch(msg.guild, p.categoryId) : null;
            const c = await msg.guild.channels.create({
                name: p.name || p.channelName || 'ستيج-جديد',
                type: ChannelType.GuildStageVoice,
                parent: parent?.id,
            });
            return `✅ تم إنشاء قناة الستيج **${c.name}**${parent ? ` داخل **${parent.name}**` : ''}`;
        },

        create_forum_channel: async (msg, p) => {
            const parent = p.categoryId ? ch(msg.guild, p.categoryId) : null;
            const c = await msg.guild.channels.create({
                name: p.name || p.channelName || 'منتدى-جديد',
                type: ChannelType.GuildForum,
                parent: parent?.id,
                topic: p.topic,
            });
            return `✅ تم إنشاء القناة المنتدى **${c.name}**${parent ? ` داخل **${parent.name}**` : ''}`;
        },

        delete_channel: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const name = c.name;
            await c.delete(p.reason || 'حذف بواسطة Flyt');
            return `🗑️ تم حذف القناة **${name}**`;
        },

        rename_channel: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            await c.setName(p.name || p.newName);
            return `✏️ تم تغيير اسم القناة إلى **${p.name || p.newName}**`;
        },

        set_channel_topic: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            await c.setTopic(p.topic || '');
            return `📝 تم تحديث موضوع **${c.name}**`;
        },

        set_channel_nsfw: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const val = p.nsfw !== 'false';
            await c.setNSFW(val);
            return `🔞 NSFW في **${c.name}**: ${val ? 'مفعّل' : 'موقوف'}`;
        },

        set_channel_slowmode: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const secs = parseInt(p.seconds) || 0;
            await c.setRateLimitPerUser(secs);
            return secs ? `⏱️ تأخير **${c.name}**: ${secs}ث` : `⏱️ تم إلغاء التأخير في **${c.name}**`;
        },

        set_channel_position: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            await c.setPosition(parseInt(p.position));
            return `📍 تم تغيير ترتيب **${c.name}**`;
        },

        move_channel_to_category: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const cat = p.categoryId ? ch(msg.guild, p.categoryId) : null;
            await c.setParent(cat?.id || null, { lockPermissions: p.lockPerms !== 'false' });
            return `📁 تم نقل **${c.name}** إلى ${cat?.name || 'خارج الفئات'}`;
        },

        clone_channel: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const cloned = await c.clone({ name: p.newName || `${c.name}-نسخة` });
            return `📋 تم نسخ **${c.name}** ← **${cloned.name}**`;
        },

        lock_channel: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            await c.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: false });
            return `🔒 تم قفل **${c.name}**`;
        },

        unlock_channel: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            await c.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: null });
            return `🔓 تم فتح **${c.name}**`;
        },

        hide_channel: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const role = resolveRole(msg, p.roleId);
            await c.permissionOverwrites.edit(role, { ViewChannel: false });
            return `🙈 تم إخفاء **${c.name}** عن **${role.name}**`;
        },

        show_channel: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const role = resolveRole(msg, p.roleId);
            await c.permissionOverwrites.edit(role, { ViewChannel: true });
            return `👁️ تم إظهار **${c.name}** لـ **${role.name}**`;
        },

        hide_channel_for_user: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            await c.permissionOverwrites.edit(p.userId, { ViewChannel: false });
            return `🙈 تم إخفاء **${c.name}** عن المستخدم`;
        },

        show_channel_for_user: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            await c.permissionOverwrites.edit(p.userId, { ViewChannel: true });
            return `👁️ تم إظهار **${c.name}** للمستخدم`;
        },

        reset_channel_permissions: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            await c.permissionOverwrites.set([]);
            return `🔄 تم إعادة ضبط صلاحيات **${c.name}**`;
        },

        set_channel_permissions: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const role = resolveRole(msg, p.roleId);
            const allow = buildPermObj(p.allow, true);
            const deny  = buildPermObj(p.deny,  false);
            await c.permissionOverwrites.edit(role, { ...allow, ...deny });
            return `⚙️ تم ضبط صلاحيات **${role.name}** في **${c.name}**`;
        },

        allow_role_in_channel: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const role = resolveRole(msg, p.roleId);
            const perms = buildPermObj(p.perms || 'ViewChannel|SendMessages|ReadMessageHistory', true);
            await c.permissionOverwrites.edit(role, perms);
            return `✅ تم السماح لـ **${role.name}** في **${c.name}**`;
        },

        deny_role_in_channel: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const role = resolveRole(msg, p.roleId);
            const perms = buildPermObj(p.perms || 'ViewChannel|SendMessages', false);
            await c.permissionOverwrites.edit(role, perms);
            return `🚫 تم منع **${role.name}** في **${c.name}**`;
        },

        // ╔══════════════════════════════════════╗
        // ║           إدارة الفئات               ║
        // ╚══════════════════════════════════════╝

        hide_category: async (msg, p) => {
            const cat = ch(msg.guild, p.categoryId || p.name);
            if (!cat) throw new Error('الفئة غير موجودة');
            await cat.permissionOverwrites.edit(msg.guild.roles.everyone, { ViewChannel: false });
            const children = msg.guild.channels.cache.filter(c => c.parentId === cat.id);
            for (const [, child] of children) {
                await child.permissionOverwrites.edit(msg.guild.roles.everyone, { ViewChannel: false }).catch(() => {});
            }
            return `🙈 تم إخفاء الفئة **${cat.name}** وجميع قنواتها`;
        },

        show_category: async (msg, p) => {
            const cat = ch(msg.guild, p.categoryId || p.name);
            if (!cat) throw new Error('الفئة غير موجودة');
            await cat.permissionOverwrites.edit(msg.guild.roles.everyone, { ViewChannel: null });
            const children = msg.guild.channels.cache.filter(c => c.parentId === cat.id);
            for (const [, child] of children) {
                await child.permissionOverwrites.edit(msg.guild.roles.everyone, { ViewChannel: null }).catch(() => {});
            }
            return `👁️ تم إظهار الفئة **${cat.name}** وجميع قنواتها`;
        },

        lock_category: async (msg, p) => {
            const cat = ch(msg.guild, p.categoryId || p.name);
            if (!cat) throw new Error('الفئة غير موجودة');
            await cat.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: false });
            const children = msg.guild.channels.cache.filter(c => c.parentId === cat.id && c.type === ChannelType.GuildText);
            for (const [, child] of children) {
                await child.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: false }).catch(() => {});
            }
            return `🔒 تم قفل الفئة **${cat.name}** وجميع قنواتها`;
        },

        unlock_category: async (msg, p) => {
            const cat = ch(msg.guild, p.categoryId || p.name);
            if (!cat) throw new Error('الفئة غير موجودة');
            await cat.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: null });
            const children = msg.guild.channels.cache.filter(c => c.parentId === cat.id && c.type === ChannelType.GuildText);
            for (const [, child] of children) {
                await child.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: null }).catch(() => {});
            }
            return `🔓 تم فتح الفئة **${cat.name}** وجميع قنواتها`;
        },

        delete_category: async (msg, p) => {
            const cat = ch(msg.guild, p.categoryId || p.name);
            if (!cat) throw new Error('الفئة غير موجودة');
            const name = cat.name;
            if (p.deleteChildren === 'true') {
                const children = msg.guild.channels.cache.filter(c => c.parentId === cat.id);
                for (const [, child] of children) await child.delete().catch(() => {});
            }
            await cat.delete();
            return `🗑️ تم حذف الفئة **${name}**`;
        },

        rename_category: async (msg, p) => {
            const cat = ch(msg.guild, p.categoryId || p.name);
            if (!cat) throw new Error('الفئة غير موجودة');
            await cat.setName(p.newName);
            return `✏️ تم تغيير اسم الفئة إلى **${p.newName}**`;
        },

        set_category_permissions: async (msg, p) => {
            const cat = ch(msg.guild, p.categoryId || p.name);
            if (!cat) throw new Error('الفئة غير موجودة');
            const role = resolveRole(msg, p.roleId);
            const allow = buildPermObj(p.allow, true);
            const deny  = buildPermObj(p.deny,  false);
            await cat.permissionOverwrites.edit(role, { ...allow, ...deny });
            return `⚙️ تم ضبط صلاحيات الفئة **${cat.name}**`;
        },

        // ╔══════════════════════════════════════╗
        // ║            إدارة الأدوار             ║
        // ╚══════════════════════════════════════╝

        create_role: async (msg, p) => {
            const permsRaw = p.permissions || p.perms || '';
            const perms = permsRaw
                ? permsRaw.split('|').map(x => PermissionFlagsBits[x.trim()]).filter(Boolean)
                : [];
            const r = await msg.guild.roles.create({
                name: p.name || p.roleName || 'دور-جديد',
                color: p.color || null,
                hoist: p.hoist === 'true',
                mentionable: p.mentionable === 'true',
                permissions: perms,
                reason: p.reason || 'إنشاء بواسطة Flyt',
            });
            return `✅ تم إنشاء الدور **${r.name}**${perms.length ? ` مع ${perms.length} صلاحية` : ''}`;
        },

        set_role_permissions: async (msg, p) => {
            const r = resolveRole(msg, p.roleId || p.roleName || p.name);
            if (!r) throw new Error('الدور غير موجود');
            if (!isRoleManageable(msg.guild, r)) return `⚠️ لا يمكن تعديل صلاحيات الدور **${r.name}**`;
            const permsRaw = p.permissions || p.perms || '';
            const perms = permsRaw
                ? permsRaw.split('|').map(x => PermissionFlagsBits[x.trim()]).filter(Boolean)
                : [];
            await r.setPermissions(perms);
            return `✅ تم تعيين صلاحيات الدور **${r.name}** (${perms.length} صلاحية)`;
        },

        delete_role: async (msg, p) => {
            const r = resolveRole(msg, p.roleId);
            if (!r || r.id === msg.guild.id) throw new Error('الدور غير موجود');
            if (!isRoleManageable(msg.guild, r)) return `⚠️ لا يمكن حذف الدور **${r.name}** (رتبته أعلى من البوت أو مرتبط بتكامل)`;
            const name = r.name;
            await r.delete(p.reason || 'حذف بواسطة Flyt');
            return `🗑️ تم حذف الدور **${name}**`;
        },

        rename_role: async (msg, p) => {
            const r = resolveRole(msg, p.roleId);
            if (!r) throw new Error('الدور غير موجود');
            if (!isRoleManageable(msg.guild, r)) return `⚠️ لا يمكن تعديل الدور **${r.name}**`;
            await r.setName(p.newName || p.name);
            return `✏️ تم تغيير اسم الدور إلى **${p.newName || p.name}**`;
        },

        set_role_color: async (msg, p) => {
            const r = resolveRole(msg, p.roleId);
            if (!r) throw new Error('الدور غير موجود');
            if (!isRoleManageable(msg.guild, r)) return `⚠️ لا يمكن تعديل الدور **${r.name}**`;
            await r.setColor(p.color);
            return `🎨 تم تغيير لون الدور **${r.name}** إلى ${p.color}`;
        },

        set_role_hoist: async (msg, p) => {
            const r = resolveRole(msg, p.roleId);
            if (!r) throw new Error('الدور غير موجود');
            if (!isRoleManageable(msg.guild, r)) return `⚠️ لا يمكن تعديل الدور **${r.name}**`;
            const val = p.hoist !== 'false';
            await r.setHoist(val);
            return `📌 الدور **${r.name}** ${val ? 'يظهر' : 'لا يظهر'} بشكل منفصل`;
        },

        set_role_mentionable: async (msg, p) => {
            const r = resolveRole(msg, p.roleId);
            if (!r) throw new Error('الدور غير موجود');
            if (!isRoleManageable(msg.guild, r)) return `⚠️ لا يمكن تعديل الدور **${r.name}**`;
            const val = p.mentionable !== 'false';
            await r.setMentionable(val);
            return `📢 الدور **${r.name}** ${val ? 'قابل للمنشن' : 'غير قابل للمنشن'}`;
        },

        set_role_position: async (msg, p) => {
            const r = resolveRole(msg, p.roleId);
            if (!r) throw new Error('الدور غير موجود');
            if (!isRoleManageable(msg.guild, r)) return `⚠️ لا يمكن تعديل ترتيب الدور **${r.name}**`;
            await r.setPosition(parseInt(p.position));
            return `📍 تم تغيير ترتيب الدور **${r.name}**`;
        },

        add_role_permission: async (msg, p) => {
            const r = resolveRole(msg, p.roleId);
            if (!r) throw new Error('الدور غير موجود');
            if (!isRoleManageable(msg.guild, r)) return `⚠️ لا يمكن تعديل صلاحيات الدور **${r.name}**`;
            const perms = p.perms.split('|').map(x => PermissionFlagsBits[x.trim()]).filter(Boolean);
            await r.setPermissions([...r.permissions.toArray().map(x => PermissionFlagsBits[x]).filter(Boolean), ...perms]);
            return `✅ تم إضافة صلاحيات للدور **${r.name}**`;
        },

        remove_role_permission: async (msg, p) => {
            const r = resolveRole(msg, p.roleId);
            if (!r) throw new Error('الدور غير موجود');
            if (!isRoleManageable(msg.guild, r)) return `⚠️ لا يمكن تعديل صلاحيات الدور **${r.name}**`;
            const toRemove = new Set(p.perms.split('|').map(x => x.trim()));
            const remaining = r.permissions.toArray().filter(x => !toRemove.has(x)).map(x => PermissionFlagsBits[x]).filter(Boolean);
            await r.setPermissions(remaining);
            return `✅ تم حذف صلاحيات من الدور **${r.name}**`;
        },

        clone_role: async (msg, p) => {
            const r = resolveRole(msg, p.roleId);
            if (!r) throw new Error('الدور غير موجود');
            const cloned = await msg.guild.roles.create({
                name: p.newName || `${r.name}-نسخة`,
                color: r.color,
                hoist: r.hoist,
                mentionable: r.mentionable,
                permissions: isRoleManageable(msg.guild, r) ? r.permissions : [],
            });
            return `📋 تم نسخ الدور **${r.name}** ← **${cloned.name}**`;
        },

        assign_role: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('العضو غير موجود');
            const r = resolveRole(msg, p.roleId);
            if (!r) throw new Error('الدور غير موجود');
            if (!msg.member.permissions.has(PermissionFlagsBits.ManageRoles))
                return `⛔ ليس لديك صلاحية إدارة الرتب`;
            if (!canRequesterManageRole(msg.guild, msg.member, r))
                return `⛔ لا يمكنك إعطاء دور **${r.name}** لأن رتبته أعلى من أعلى رتبة لديك`;
            if (!isRoleManageable(msg.guild, r)) return `⚠️ لا يمكن إضافة الدور **${r.name}** (رتبته أعلى من البوت)`;
            await member.roles.add(r, p.reason);
            return `✅ تم إعطاء دور **${r.name}** لـ **${member.user.username}**`;
        },

        remove_role: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('العضو غير موجود');
            const r = resolveRole(msg, p.roleId);
            if (!r) throw new Error('الدور غير موجود');
            if (!msg.member.permissions.has(PermissionFlagsBits.ManageRoles))
                return `⛔ ليس لديك صلاحية إدارة الرتب`;
            if (!canRequesterManageRole(msg.guild, msg.member, r))
                return `⛔ لا يمكنك سحب دور **${r.name}** لأن رتبته أعلى من أعلى رتبة لديك`;
            if (!isRoleManageable(msg.guild, r)) return `⚠️ لا يمكن سحب الدور **${r.name}** (رتبته أعلى من البوت)`;
            await member.roles.remove(r, p.reason);
            return `✅ تم سحب دور **${r.name}** من **${member.user.username}**`;
        },

        assign_role_to_all: async (msg, p) => {
            const r = resolveRole(msg, p.roleId);
            if (!r) throw new Error('الدور غير موجود');
            if (!isRoleManageable(msg.guild, r)) return `⚠️ لا يمكن إضافة الدور **${r.name}** (رتبته أعلى من البوت)`;
            const members = await msg.guild.members.fetch();
            let count = 0;
            for (const [, m] of members) {
                if (!m.user.bot || p.includeBots === 'true') {
                    await m.roles.add(r).catch(() => {});
                    count++;
                }
            }
            return `✅ تم إعطاء دور **${r.name}** لـ ${count} عضو`;
        },

        remove_role_from_all: async (msg, p) => {
            const r = resolveRole(msg, p.roleId);
            if (!r) throw new Error('الدور غير موجود');
            if (!isRoleManageable(msg.guild, r)) return `⚠️ لا يمكن سحب الدور **${r.name}** (رتبته أعلى من البوت)`;
            const members = await msg.guild.members.fetch();
            let count = 0;
            for (const [, m] of members) {
                if (m.roles.cache.has(r.id)) {
                    await m.roles.remove(r).catch(() => {});
                    count++;
                }
            }
            return `✅ تم سحب دور **${r.name}** من ${count} عضو`;
        },

        // ╔══════════════════════════════════════╗
        // ║           إدارة الأعضاء              ║
        // ╚══════════════════════════════════════╝

        kick_member: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('العضو غير موجود');
            if (!msg.member.permissions.has(PermissionFlagsBits.KickMembers))
                return `⛔ ليس لديك صلاحية طرد الأعضاء`;
            if (!canRequesterManage(msg.guild, msg.member, member))
                return `⛔ لا يمكنك طرد **${member.user.username}** لأن رتبته أعلى من رتبتك أو مساوية لها`;
            if (!isMemberManageable(msg.guild, member))
                return `⚠️ لا يمكن طرد **${member.user.username}** (رتبته أعلى من البوت)`;
            await member.kick(p.reason || 'طرد بواسطة Flyt');
            return `👢 تم طرد **${member.user.username}**`;
        },

        ban_member: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!msg.member.permissions.has(PermissionFlagsBits.BanMembers))
                return `⛔ ليس لديك صلاحية حظر الأعضاء`;
            if (member) {
                if (!canRequesterManage(msg.guild, msg.member, member))
                    return `⛔ لا يمكنك حظر **${member.user.username}** لأن رتبته أعلى من رتبتك أو مساوية لها`;
                if (!isMemberManageable(msg.guild, member))
                    return `⚠️ لا يمكن حظر **${member.user.username}** (رتبته أعلى من البوت)`;
            }
            await msg.guild.members.ban(p.userId, {
                reason: p.reason || 'حظر بواسطة Flyt',
                deleteMessageSeconds: parseInt(p.deleteDays || '0') * 86400
            });
            return `🔨 تم حظر <@${p.userId}>`;
        },

        unban_member: async (msg, p) => {
            if (!msg.member.permissions.has(PermissionFlagsBits.BanMembers))
                return `⛔ ليس لديك صلاحية رفع الحظر`;
            await msg.guild.members.unban(p.userId, p.reason);
            return `✅ تم رفع الحظر عن <@${p.userId}>`;
        },

        timeout_member: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('العضو غير موجود');
            if (!msg.member.permissions.has(PermissionFlagsBits.ModerateMembers))
                return `⛔ ليس لديك صلاحية إسكات الأعضاء`;
            if (!canRequesterManage(msg.guild, msg.member, member))
                return `⛔ لا يمكنك إسكات **${member.user.username}** لأن رتبته أعلى من رتبتك أو مساوية لها`;
            if (!isMemberManageable(msg.guild, member))
                return `⚠️ لا يمكن إسكات **${member.user.username}** (رتبته أعلى من البوت)`;
            const ms = parseInt(p.duration || '60') * 1000;
            await member.timeout(ms, p.reason || 'مهلة بواسطة Flyt');
            return `🔇 تم إسكات **${member.user.username}** لـ ${p.duration || 60}ث`;
        },

        remove_timeout: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('العضو غير موجود');
            await member.timeout(null);
            return `🔊 تم إلغاء إسكات **${member.user.username}**`;
        },

        set_nickname: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('العضو غير موجود');
            if (!isMemberManageable(msg.guild, member)) return `⚠️ لا يمكن تغيير لقب **${member.user.username}**`;
            await member.setNickname(p.nickname || null, p.reason);
            return `✏️ تم تغيير لقب **${member.user.username}** إلى **${p.nickname}**`;
        },

        reset_nickname: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('العضو غير موجود');
            if (!isMemberManageable(msg.guild, member)) return `⚠️ لا يمكن إعادة ضبط لقب **${member.user.username}**`;
            await member.setNickname(null);
            return `✅ تم إعادة ضبط لقب **${member.user.username}**`;
        },

        move_to_voice: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('العضو غير موجود');
            const vc = ch(msg.guild, p.channelId);
            if (!vc) throw new Error('القناة الصوتية غير موجودة');
            await member.voice.setChannel(vc);
            return `🚀 تم نقل **${member.user.username}** إلى **${vc.name}**`;
        },

        disconnect_from_voice: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('العضو غير موجود');
            await member.voice.disconnect();
            return `🔌 تم فصل **${member.user.username}** من الصوت`;
        },

        server_mute_member: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('العضو غير موجود');
            if (!msg.member.permissions.has(PermissionFlagsBits.MuteMembers))
                return `⛔ ليس لديك صلاحية كتم الأعضاء في الصوت`;
            if (!canRequesterManage(msg.guild, msg.member, member))
                return `⛔ لا يمكنك كتم **${member.user.username}** لأن رتبته أعلى من رتبتك`;
            await member.voice.setMute(true, p.reason);
            return `🔇 تم كتم **${member.user.username}** في جميع الصوتيات`;
        },

        server_unmute_member: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('العضو غير موجود');
            if (!msg.member.permissions.has(PermissionFlagsBits.MuteMembers))
                return `⛔ ليس لديك صلاحية إلغاء كتم الأعضاء`;
            await member.voice.setMute(false);
            return `🔊 تم إلغاء كتم **${member.user.username}**`;
        },

        server_deafen_member: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('العضو غير موجود');
            if (!msg.member.permissions.has(PermissionFlagsBits.DeafenMembers))
                return `⛔ ليس لديك صلاحية صمّ الأعضاء`;
            if (!canRequesterManage(msg.guild, msg.member, member))
                return `⛔ لا يمكنك صمّ **${member.user.username}** لأن رتبته أعلى من رتبتك`;
            await member.voice.setDeaf(true, p.reason);
            return `🦻 تم صمّ **${member.user.username}**`;
        },

        server_undeafen_member: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('العضو غير موجود');
            if (!msg.member.permissions.has(PermissionFlagsBits.DeafenMembers))
                return `⛔ ليس لديك صلاحية إلغاء صمّ الأعضاء`;
            await member.voice.setDeaf(false);
            return `✅ تم إلغاء صمّ **${member.user.username}**`;
        },

        get_warns: async (msg, p) => {
            const WARN_PATH = path.join(__dirname, 'warn.json');
            let warns = {};
            try { warns = JSON.parse(fs.readFileSync(WARN_PATH, 'utf8')); } catch {}
            const userId = p.userId || msg.author.id;
            const guildWarns = (warns[msg.guild.id]?.[userId]) || [];
            if (guildWarns.length === 0) return `ℹ️ لا يوجد تحذيرات لـ <@${userId}>`;
            const list = guildWarns.map((w, i) => `${i + 1}. ${w.reason} — بواسطة <@${w.moderatorId}>`).join('\n');
            return `⚠️ **تحذيرات <@${userId}> (${guildWarns.length}):**\n${list}`;
        },

        dm_member: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('العضو غير موجود');
            await member.user.send(p.content || p.message);
            return `📩 تم إرسال رسالة خاصة لـ **${member.user.username}**`;
        },

        dm_embed_member: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('العضو غير موجود');
            const rawColor = p.color || '#5865F2';
            const accentColor = parseInt(rawColor.replace('#', ''), 16) || 0x5865F2;
            const dmContainer = new ContainerBuilder()
                .setAccentColor(accentColor)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ${p.title || 'رسالة'}\n${p.content || '.'}`)
                );
            await member.user.send({ components: [dmContainer], flags: MessageFlags.IsComponentsV2 });
            return `📩 تم إرسال إيمبد خاص لـ **${member.user.username}**`;
        },

        get_member_info: async (msg, p) => {
            const member = await mem(msg.guild, p.userId || msg.author.id);
            if (!member) throw new Error('العضو غير موجود');
            const roles = member.roles.cache.filter(r => r.id !== msg.guild.id).map(r => r.name).join(', ') || 'لا يوجد';
            return `👤 **${member.user.username}** | انضم: ${member.joinedAt?.toLocaleDateString('ar')} | الأدوار: ${roles}`;
        },

        // ╔══════════════════════════════════════╗
        // ║            إدارة الرسائل             ║
        // ╚══════════════════════════════════════╝

        send_message: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const text = (p.content || p.message || '.').replace(/\\n/g, '\n');
            await c.send(text);
            return `📨 تم إرسال رسالة في **${c.name}**`;
        },

        // ╔══════════════════════════════════════════════════════╗
        // ║  send_embed — الإجراء الملك للإيمبد، تحكم كامل 💎  ║
        // ╚══════════════════════════════════════════════════════╝
        send_embed: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const rawColor = p.color || '#5865F2';
            const accentColor = parseInt(rawColor.replace('#', ''), 16) || 0x5865F2;

            const titlePart  = p.title       ? `## ${p.title.replace(/\\n/g, '\n')}\n`                       : '';
            const descPart   = (p.description || p.content) ? (p.description || p.content).replace(/\\n/g, '\n') : '';
            const authorPart = p.authorName  ? `*${p.authorName}*\n`                                          : '';
            const footerPart = (p.footer || p.footerText) ? `\n-# ${p.footer || p.footerText}`               : '';

            // ── الحقول (fields)
            const fieldLines = [];
            for (let i = 1; i <= 5; i++) {
                const name  = p[`f${i}name`]  || p[`field${i}name`];
                const value = p[`f${i}value`] || p[`field${i}value`];
                if (name && value) {
                    fieldLines.push(`**${name.replace(/\\n/g, '\n')}**\n${value.replace(/\\n/g, '\n')}`);
                }
            }
            const fieldsPart = fieldLines.length ? '\n\n' + fieldLines.join('\n\n') : '';

            const bodyContent = `${authorPart}${titlePart}${descPart}${fieldsPart}${footerPart}`;

            const container = new ContainerBuilder().setAccentColor(accentColor);

            if (p.thumbnail) {
                container.addSectionComponents(
                    new SectionBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(bodyContent))
                        .setThumbnailAccessory(new ThumbnailBuilder().setURL(p.thumbnail))
                );
            } else {
                container.addTextDisplayComponents(new TextDisplayBuilder().setContent(bodyContent));
            }

            if (p.image) {
                container.addMediaGalleryComponents(mg => mg.addItems({ media: { url: p.image } }));
            }

            // ── الأزرار (buttons)
            const buttons = [];
            for (let i = 1; i <= 5; i++) {
                const label = p[`btn${i}Label`] || p[`btn${i}label`];
                const url   = p[`btn${i}Url`]   || p[`btn${i}url`];
                if (label && url) {
                    buttons.push(new ButtonBuilder().setLabel(label).setURL(url).setStyle(ButtonStyle.Link));
                }
            }
            const extraComponents = buttons.length ? [new ActionRowBuilder().addComponents(buttons)] : [];
            const mention = p.mention ? `${p.mention} ` : '';

            await c.send({ content: mention || undefined, components: [container, ...extraComponents], flags: MessageFlags.IsComponentsV2 });
            return `📢 تم إرسال الإيمبد في **${c.name}**`;
        },

        // ── aliases لتوافق مع الإجراءات القديمة (كلها تستخدم send_embed داخلياً)
        send_rules: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const rawColor = p.color || '#00b4d8';
            const accentColor = parseInt(rawColor.replace('#', ''), 16) || 0x00b4d8;
            const titlePart  = `## ${p.title || '📜 قوانين السيرفر'}\n`;
            const descPart   = p.content || '• احترام الجميع\n• ممنوع السباب\n• ممنوع السبام';
            const footerPart = (p.footer || p.footerText) ? `\n-# ${p.footer || p.footerText}` : '';
            const authorPart = p.authorName ? `*${p.authorName}*\n` : '';
            const rulesContainer = new ContainerBuilder()
                .setAccentColor(accentColor)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${authorPart}${titlePart}${descPart}${footerPart}`)
                );
            if (p.image) rulesContainer.addMediaGalleryComponents(mg => mg.addItems({ media: { url: p.image } }));
            await c.send({ components: [rulesContainer], flags: MessageFlags.IsComponentsV2 });
            return `✅ تم إرسال القوانين في **${c.name}**`;
        },

        send_announcement: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const rawColor = p.color || '#ff6b35';
            const accentColor = parseInt(rawColor.replace('#', ''), 16) || 0xff6b35;
            const titlePart  = `## ${p.title || '📣 إعلان'}\n`;
            const descPart   = p.content || '.';
            const footerPart = (p.footer || p.footerText) ? `\n-# ${p.footer || p.footerText}` : '';
            const authorPart = p.authorName ? `*${p.authorName}*\n` : '';
            const annoContainer = new ContainerBuilder()
                .setAccentColor(accentColor)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${authorPart}${titlePart}${descPart}${footerPart}`)
                );
            if (p.thumbnail) annoContainer.addSectionComponents(
                new SectionBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${authorPart}${titlePart}${descPart}${footerPart}`))
                    .setThumbnailAccessory(new ThumbnailBuilder().setURL(p.thumbnail))
            );
            if (p.image) annoContainer.addMediaGalleryComponents(mg => mg.addItems({ media: { url: p.image } }));
            const mention = p.mention ? `${p.mention} ` : '@everyone ';
            await c.send({ content: mention, components: [annoContainer], flags: MessageFlags.IsComponentsV2 });
            return `📣 تم إرسال الإعلان في **${c.name}**`;
        },

        send_welcome_message: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const rawColor = p.color || '#00ff88';
            const accentColor = parseInt(rawColor.replace('#', ''), 16) || 0x00ff88;
            const thumbUrl = p.thumbnail || msg.guild.iconURL();
            const titlePart = `## ${p.title || `🎉 مرحباً بك في ${msg.guild.name}!`}\n`;
            const descPart  = p.content || 'نتمنى لك وقتاً ممتعاً معنا!';
            const footerPart = (p.footer || p.footerText) ? `\n-# ${p.footer || p.footerText}` : '';
            const welContainer = new ContainerBuilder().setAccentColor(accentColor);
            if (thumbUrl) {
                welContainer.addSectionComponents(
                    new SectionBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${titlePart}${descPart}${footerPart}`))
                        .setThumbnailAccessory(new ThumbnailBuilder().setURL(thumbUrl))
                );
            } else {
                welContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(`${titlePart}${descPart}${footerPart}`));
            }
            if (p.image) welContainer.addMediaGalleryComponents(mg => mg.addItems({ media: { url: p.image } }));
            await c.send({ components: [welContainer], flags: MessageFlags.IsComponentsV2 });
            return `🎉 تم إرسال رسالة الترحيب في **${c.name}**`;
        },

        clear_messages: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const amount = Math.min(parseInt(p.amount) || 10, 100);
            const deleted = await c.bulkDelete(amount, true);
            return `🗑️ تم مسح ${deleted.size} رسالة من **${c.name}**`;
        },

        clear_all_messages: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            let total = 0;
            let deleted;
            do {
                deleted = await c.bulkDelete(100, true).catch(() => ({ size: 0 }));
                total += deleted.size;
            } while (deleted.size === 100);
            return `🗑️ تم مسح ${total} رسالة من **${c.name}**`;
        },

        // ══════════════════════════════════════════════════════
        //  purge_user_messages — حذف رسائل مستخدم في قناة
        //  params: userId, channelId (اختياري), amount (اختياري — عدد أو 'all')
        // ══════════════════════════════════════════════════════
        purge_user_messages: async (msg, p) => {
            const c        = resolveChannel(msg, p.channelId);
            const targetId = p.userId;
            if (!targetId) return `❌ يجب تحديد userId`;

            const allMode  = String(p.amount).toLowerCase() === 'all';
            const maxDel   = allMode ? 10000 : Math.min(parseInt(p.amount) || 10, 1000);

            let total      = 0;
            let lastId     = undefined;

            while (total < maxDel) {
                const fetchOpts = { limit: 100 };
                if (lastId) fetchOpts.before = lastId;

                const msgs = await c.messages.fetch(fetchOpts).catch(() => null);
                if (!msgs || msgs.size === 0) break;

                const userMsgs = msgs.filter(m => m.author.id === targetId);
                if (userMsgs.size === 0) {
                    lastId = msgs.last()?.id;
                    if (!lastId) break;
                    continue;
                }

                // bulkDelete فقط للرسائل أقل من 14 يوم
                const recent = userMsgs.filter(m => Date.now() - m.createdTimestamp < 12 * 24 * 60 * 60 * 1000);
                if (recent.size > 1) {
                    const del = await c.bulkDelete(recent, true).catch(() => ({ size: 0 }));
                    total += del.size;
                } else if (recent.size === 1) {
                    await recent.first().delete().catch(() => {});
                    total++;
                }

                lastId = msgs.last()?.id;
                if (msgs.size < 100) break;
                if (total >= maxDel) break;

                // تأخير بسيط لتجنب rate limit
                await new Promise(r => setTimeout(r, 500));
            }

            const targetMember = await mem(msg.guild, targetId).catch(() => null);
            const name = targetMember?.displayName || `<@${targetId}>`;
            return `🗑️ تم حذف **${total}** رسالة لـ ${name} في **${c.name}**`;
        },

        pin_message: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const m = await c.messages.fetch(p.messageId).catch(() => null);
            if (!m) throw new Error('الرسالة غير موجودة');
            await m.pin();
            return `📌 تم تثبيت الرسالة في **${c.name}**`;
        },

        unpin_message: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const m = await c.messages.fetch(p.messageId).catch(() => null);
            if (!m) throw new Error('الرسالة غير موجودة');
            await m.unpin();
            return `📌 تم إلغاء تثبيت الرسالة`;
        },

        unpin_all: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const pinned = await c.messages.fetchPinned();
            for (const [, m] of pinned) await m.unpin().catch(() => {});
            return `📌 تم إلغاء تثبيت ${pinned.size} رسالة`;
        },

        react_to_message: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const m = await c.messages.fetch(p.messageId).catch(() => null);
            if (!m) throw new Error('الرسالة غير موجودة');
            await m.react(p.emoji);
            return `✅ تم إضافة رد فعل ${p.emoji}`;
        },

        // ╔══════════════════════════════════════╗
        // ║           إدارة السيرفر              ║
        // ╚══════════════════════════════════════╝

        edit_server_name: async (msg, p) => {
            await msg.guild.setName(p.name);
            return `✅ تم تغيير اسم السيرفر إلى **${p.name}**`;
        },

        edit_server_icon: async (msg, p) => {
            await msg.guild.setIcon(p.url);
            return `✅ تم تغيير أيقونة السيرفر`;
        },

        edit_server_banner: async (msg, p) => {
            await msg.guild.setBanner(p.url);
            return `✅ تم تغيير بانر السيرفر`;
        },

        edit_server_description: async (msg, p) => {
            await msg.guild.setDescription(p.description);
            return `✅ تم تحديث وصف السيرفر`;
        },

        set_afk_channel: async (msg, p) => {
            const c = p.channelId ? ch(msg.guild, p.channelId) : null;
            await msg.guild.setAFKChannel(c);
            await msg.guild.setAFKTimeout(parseInt(p.timeout) || 300);
            return `✅ تم ضبط قناة AFK: **${c?.name || 'لا يوجد'}**`;
        },

        set_system_channel: async (msg, p) => {
            const c = ch(msg.guild, p.channelId);
            await msg.guild.setSystemChannel(c);
            return `✅ تم ضبط قناة النظام: **${c.name}**`;
        },

        set_verification_level: async (msg, p) => {
            const levels = { none: 0, low: 1, medium: 2, high: 3, highest: 4 };
            const level = levels[p.level?.toLowerCase()] ?? 0;
            await msg.guild.setVerificationLevel(level);
            return `✅ تم ضبط مستوى التحقق: **${p.level}**`;
        },

        set_content_filter: async (msg, p) => {
            const filters = { disabled: 0, members_without_roles: 1, all_members: 2 };
            const filter = filters[p.filter?.toLowerCase()] ?? 0;
            await msg.guild.setExplicitContentFilter(filter);
            return `✅ تم ضبط فلتر المحتوى`;
        },

        create_invite: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const inv = await c.createInvite({
                maxAge: parseInt(p.maxAge) || 0,
                maxUses: parseInt(p.maxUses) || 0,
                unique: true,
                reason: p.reason
            });
            return `🔗 رابط الدعوة: **${inv.url}** (${p.maxUses ? `${p.maxUses} استخدام` : 'غير محدود'})`;
        },

        delete_all_invites: async (msg, p) => {
            const invites = await msg.guild.invites.fetch();
            for (const [, inv] of invites) await inv.delete().catch(() => {});
            return `✅ تم حذف ${invites.size} دعوة`;
        },

        // ══════════════════════════════════════════════════════
        //  show_invite_stats — إحصائيات دعوات مستخدم
        //  params: userId (اختياري — نفسه إن لم يُحدد)
        // ══════════════════════════════════════════════════════
        show_invite_stats: async (msg, p) => {
            const INVITES_PATH = path.join(__dirname, 'invites.json');
            const targetId     = p.userId || msg.author.id;
            const member       = await mem(msg.guild, targetId).catch(() => null);
            const name         = member?.displayName || member?.user?.username || `<@${targetId}>`;
            const guildId      = msg.guild.id;

            // Live invites from Discord API
            let allInvites;
            try { allInvites = await msg.guild.invites.fetch(); } catch { allInvites = new Map(); }
            const userInvites = [...allInvites.values()].filter(i => i.inviter?.id === targetId);
            const totalUses   = userInvites.reduce((s, i) => s + (i.uses || 0), 0);

            // Tracker data from invites.json
            let invData = {};
            try { if (fs.existsSync(INVITES_PATH)) invData = JSON.parse(fs.readFileSync(INVITES_PATH, 'utf8')); } catch {}
            const guildData  = invData[guildId]  || {};
            const tData      = guildData[targetId] || { joined: [], left: [] };
            const joined     = tData.joined || [];
            const left       = tData.left   || [];

            // Build mention lists
            const joinedMentions = joined.slice(0, 20).map(id => `<@${id}>`).join(' ') || 'لا يوجد';
            const leftMentions   = left.slice(0, 20).map(id => `<@${id}>`).join(' ')   || 'لا يوجد';

            const lines = [];
            lines.push(`📨 **إحصائيات دعوات ${name}**`);
            lines.push(`> 🔗 روابط نشطة: **${userInvites.length}** | ➕ إجمالي الاستخدامات: **${totalUses}**`);
            lines.push(`> 👥 منضمين حالياً: **${joined.length}** | 👋 طلعوا: **${left.length}**`);

            if (userInvites.length > 0) {
                lines.push('');
                lines.push('📋 **الروابط النشطة:**');
                for (const inv of userInvites.slice(0, 8)) {
                    const max = inv.maxUses ? `/${inv.maxUses}` : '/∞';
                    lines.push(`> \`discord.gg/${inv.code}\` — **${inv.uses}${max}** استخدام`);
                }
            }

            if (joined.length > 0) {
                lines.push('');
                lines.push(`✅ **دخلوا من روابطه (${joined.length}):**`);
                lines.push(`> ${joinedMentions}${joined.length > 20 ? ` و${joined.length - 20} آخرين...` : ''}`);
            }

            if (left.length > 0) {
                lines.push('');
                lines.push(`❌ **طلعوا (${left.length}):**`);
                lines.push(`> ${leftMentions}${left.length > 20 ? ` و${left.length - 20} آخرين...` : ''}`);
            }

            // حقن النتيجة مباشرة في رسالة البوت (بدل ملخص -#)
            const output = lines.join('\n');
            if (msg._actionResult) {
                msg._actionResult.displayContent = (msg._actionResult.displayContent || '') + output;
            }
            return '✅';
        },

        // ╔══════════════════════════════════════╗
        // ║         إدارة الإيموجي والملصقات     ║
        // ╚══════════════════════════════════════╝

        create_emoji: async (msg, p) => {
            const emoji = await msg.guild.emojis.create({
                attachment: p.url,
                name: p.name,
                reason: p.reason
            });
            return `✅ تم إنشاء الإيموجي ${emoji}`;
        },

        delete_emoji: async (msg, p) => {
            const emoji = msg.guild.emojis.cache.get(p.emojiId) || msg.guild.emojis.cache.find(e => e.name === p.name);
            if (!emoji) throw new Error('الإيموجي غير موجود');
            await emoji.delete(p.reason);
            return `🗑️ تم حذف الإيموجي **${p.name || p.emojiId}**`;
        },

        rename_emoji: async (msg, p) => {
            const emoji = msg.guild.emojis.cache.get(p.emojiId) || msg.guild.emojis.cache.find(e => e.name === p.name);
            if (!emoji) throw new Error('الإيموجي غير موجود');
            await emoji.setName(p.newName);
            return `✏️ تم تغيير اسم الإيموجي إلى **${p.newName}**`;
        },

        // ══════════════════════════════════════════════════════
        //  steal_emoji — سرقة/إضافة إيموجي من سيرفر آخر
        //  params: emojis=<:name:id> <a:name2:id2> ...  (مفصولة بمسافات)
        //          name=اسم_مخصص (اختياري — يُستخدم عند إيموجي واحد فقط)
        // ══════════════════════════════════════════════════════
        steal_emoji: async (msg, p) => {
            const raw    = p.emojis || p.emoji || '';
            // استخرج كل الإيموجيات من النص
            const matches = [...raw.matchAll(/<(a?):([^:]+):(\d+)>/g)];
            if (!matches.length) return `❌ لم أجد إيموجيات صالحة — أرسلها بالصيغة <:name:id>`;

            const results = [];
            for (const m of matches) {
                const animated = m[1] === 'a';
                const emojiName = p.name && matches.length === 1 ? p.name : m[2];
                const emojiId   = m[3];
                const ext       = animated ? 'gif' : 'png';
                const cdnUrl    = `https://cdn.discordapp.com/emojis/${emojiId}.${ext}`;
                try {
                    const created = await msg.guild.emojis.create({ attachment: cdnUrl, name: emojiName });
                    results.push(`✅ ${created}`);
                } catch (e) {
                    results.push(`❌ فشل إضافة **:${emojiName}:** — ${e.message}`);
                }
            }
            return results.join('\n');
        },

        // ╔══════════════════════════════════════╗
        // ║           إدارة الويبهوك             ║
        // ╚══════════════════════════════════════╝

        create_webhook: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const wh = await c.createWebhook({
                name: p.name || 'Flyt Webhook',
                avatar: p.avatar || null,
                reason: p.reason
            });
            return `🔗 تم إنشاء Webhook **${wh.name}** في **${c.name}**\nURL: ${wh.url}`;
        },

        delete_webhooks: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const hooks = await c.fetchWebhooks();
            for (const [, hook] of hooks) await hook.delete().catch(() => {});
            return `🗑️ تم حذف ${hooks.size} Webhook`;
        },

        // ╔══════════════════════════════════════╗
        // ║           إدارة الثريدات             ║
        // ╚══════════════════════════════════════╝

        create_thread: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const thread = await c.threads.create({
                name: p.name || 'ثريد جديد',
                autoArchiveDuration: parseInt(p.archiveDuration) || 1440,
                reason: p.reason,
                type: p.private === 'true' ? ChannelType.PrivateThread : ChannelType.PublicThread,
            });
            return `💬 تم إنشاء الثريد **${thread.name}**`;
        },

        archive_thread: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            if (!c.isThread()) throw new Error('هذه ليست ثريد');
            await c.setArchived(true);
            return `📦 تم أرشفة الثريد **${c.name}**`;
        },

        unarchive_thread: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            if (!c.isThread()) throw new Error('هذه ليست ثريد');
            await c.setArchived(false);
            return `✅ تم إلغاء أرشفة الثريد **${c.name}**`;
        },

        lock_thread: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            if (!c.isThread()) throw new Error('هذه ليست ثريد');
            await c.setLocked(true);
            return `🔒 تم قفل الثريد **${c.name}**`;
        },

        delete_thread: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            if (!c.isThread()) throw new Error('هذه ليست ثريد');
            await c.delete();
            return `🗑️ تم حذف الثريد`;
        },

        // ╔══════════════════════════════════════╗
        // ║         إعدادات القناة الصوتية       ║
        // ╚══════════════════════════════════════╝

        set_voice_bitrate: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            await c.setBitrate(parseInt(p.bitrate) || 64000);
            return `🎙️ تم ضبط جودة الصوت في **${c.name}**: ${p.bitrate}kbps`;
        },

        set_voice_user_limit: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            await c.setUserLimit(parseInt(p.limit) || 0);
            return `👥 حد المستخدمين في **${c.name}**: ${p.limit || 'غير محدود'}`;
        },

        disconnect_all_voice: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const members = c.members;
            for (const [, m] of members) await m.voice.disconnect().catch(() => {});
            return `🔌 تم فصل ${members.size} عضو من **${c.name}**`;
        },

        // ╔══════════════════════════════════════╗
        // ║         إجراءات متقدمة / شاملة       ║
        // ╚══════════════════════════════════════╝

        lockdown_server: async (msg, p) => {
            const textChannels = msg.guild.channels.cache.filter(c => c.type === ChannelType.GuildText);
            let count = 0;
            for (const [, c] of textChannels) {
                await c.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: false }).catch(() => {});
                count++;
            }
            return `🔒 تم قفل السيرفر كاملاً (${count} قناة)`;
        },

        unlock_server: async (msg, p) => {
            const textChannels = msg.guild.channels.cache.filter(c => c.type === ChannelType.GuildText);
            let count = 0;
            for (const [, c] of textChannels) {
                await c.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: null }).catch(() => {});
                count++;
            }
            return `🔓 تم فتح السيرفر (${count} قناة)`;
        },

        hide_all_channels: async (msg, p) => {
            const role = resolveRole(msg, p.roleId);
            const channels = msg.guild.channels.cache.filter(c => c.type !== ChannelType.GuildCategory);
            for (const [, c] of channels) {
                await c.permissionOverwrites.edit(role, { ViewChannel: false }).catch(() => {});
            }
            return `🙈 تم إخفاء جميع القنوات عن **${role.name}**`;
        },

        show_all_channels: async (msg, p) => {
            const role = resolveRole(msg, p.roleId);
            const channels = msg.guild.channels.cache.filter(c => c.type !== ChannelType.GuildCategory);
            for (const [, c] of channels) {
                await c.permissionOverwrites.edit(role, { ViewChannel: null }).catch(() => {});
            }
            return `👁️ تم إظهار جميع القنوات لـ **${role.name}**`;
        },

        delete_all_channels: async (msg, p) => {
            const channels = msg.guild.channels.cache.filter(c => c.id !== msg.channel.id);
            for (const [, c] of channels) await c.delete().catch(() => {});
            return `🗑️ تم حذف جميع القنوات`;
        },

        nuke_channel: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const name = c.name;
            const parent = c.parentId;
            const position = c.position;
            const perms = [...c.permissionOverwrites.cache.values()].map(ow => ({
                id: ow.id, type: ow.type, allow: ow.allow, deny: ow.deny
            }));
            const topic = c.topic;
            await c.delete();
            const newC = await msg.guild.channels.create({
                name, parent, position, topic,
                type: ChannelType.GuildText,
                permissionOverwrites: perms,
            });
            return `💣 تم تفجير القناة وإعادة إنشائها: <#${newC.id}>`;
        },

        set_slowmode_all: async (msg, p) => {
            const secs = parseInt(p.seconds) || 0;
            const channels = msg.guild.channels.cache.filter(c => c.type === ChannelType.GuildText);
            for (const [, c] of channels) await c.setRateLimitPerUser(secs).catch(() => {});
            return `⏱️ تم ضبط التأخير (${secs}ث) على ${channels.size} قناة`;
        },

        ban_all_unverified: async (msg, p) => {
            const role = resolveRole(msg, p.roleId);
            if (!role) throw new Error('دور التحقق غير موجود');
            const members = await msg.guild.members.fetch();
            let count = 0;
            for (const [, m] of members) {
                if (!m.user.bot && !m.roles.cache.has(role.id)) {
                    await m.ban({ reason: p.reason || 'لم يجتز التحقق' }).catch(() => {});
                    count++;
                }
            }
            return `🔨 تم حظر ${count} عضو غير موثق`;
        },

        announce_to_all: async (msg, p) => {
            const textChannels = msg.guild.channels.cache.filter(c => c.type === ChannelType.GuildText);
            const text = `📣 **${p.title || 'إعلان عام'}**\n${p.content || '.'}`;
            let count = 0;
            for (const [, c] of textChannels) {
                await c.send(text).catch(() => {});
                count++;
            }
            return `📣 تم إرسال الإعلان في ${count} قناة`;
        },

        mass_dm: async (msg, p) => {
            const members = await msg.guild.members.fetch();
            let count = 0;
            for (const [, m] of members) {
                if (!m.user.bot) {
                    await m.user.send(p.content || '.').catch(() => {});
                    count++;
                }
            }
            return `📩 تم إرسال رسالة خاصة لـ ${count} عضو`;
        },

        create_server_structure: async (msg, p) => {
            // إنشاء هيكل سيرفر كامل
            const cat1 = await msg.guild.channels.create({ name: 'عام', type: ChannelType.GuildCategory });
            const cat2 = await msg.guild.channels.create({ name: 'صوتيات', type: ChannelType.GuildCategory });
            const cat3 = await msg.guild.channels.create({ name: 'إدارة', type: ChannelType.GuildCategory });

            await msg.guild.channels.create({ name: 'ترحيب', type: ChannelType.GuildText, parent: cat1.id });
            await msg.guild.channels.create({ name: 'قوانين', type: ChannelType.GuildText, parent: cat1.id });
            await msg.guild.channels.create({ name: 'دردشة-عامة', type: ChannelType.GuildText, parent: cat1.id });
            await msg.guild.channels.create({ name: 'إعلانات', type: ChannelType.GuildText, parent: cat1.id });
            await msg.guild.channels.create({ name: 'صوت-عام', type: ChannelType.GuildVoice, parent: cat2.id });
            await msg.guild.channels.create({ name: 'موسيقى', type: ChannelType.GuildVoice, parent: cat2.id });
            await msg.guild.channels.create({ name: 'سجل-المشرفين', type: ChannelType.GuildText, parent: cat3.id });
            await msg.guild.channels.create({ name: 'أوامر-البوت', type: ChannelType.GuildText, parent: cat3.id });

            return `✅ تم إنشاء هيكل السيرفر الأساسي (3 فئات، 8 قنوات)`;
        },

        // ╔══════════════════════════════════════╗
        // ║         إجراءات الأمان               ║
        // ╚══════════════════════════════════════╝

        enable_antiraid: async (msg, p) => {
            const security = require('./ActionTools/security');
            if (typeof security.enable === 'function') return await security.enable(msg, p);
            return `🛡️ تم تفعيل الحماية من الريد`;
        },

        set_log_channel: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const security = require('./ActionTools/security');
            if (typeof security.setLogChannel === 'function') await security.setLogChannel(msg.guild.id, c.id);
            return `📋 تم ضبط قناة السجلات: **${c.name}**`;
        },

        // ╔══════════════════════════════════════╗
        // ║         إجراءات التذاكر              ║
        // ╚══════════════════════════════════════╝

        setup_ticket: async (msg, p) => {
            const ticket = require('./ActionTools/ticket');
            return await ticket.execute(msg, { action: 'setup', ...p });
        },

        ticket_add_option: async (msg, p) => {
            const ticket = require('./ActionTools/ticket');
            const tickets = ticket.loadTickets();
            if (!tickets[msg.guild.id]) return '❌ نظام التذاكر غير مفعل.';
            const cfg = tickets[msg.guild.id];
            const configs = cfg.configs || [cfg];
            if (configs[0]) {
                configs[0].config.options = configs[0].config.options || [];
                configs[0].config.options.push({ label: p.label, role: p.role, category: p.category, emoji: p.emoji });
            }
            ticket.saveTickets(tickets);
            await ticket.updateTicketMessage(msg.guild);
            return `✅ تم إضافة خيار التذكرة **${p.label}**`;
        },

        ticket_edit_content: async (msg, p) => {
            const ticket = require('./ActionTools/ticket');
            const tickets = ticket.loadTickets();
            if (!tickets[msg.guild.id]) return '❌ نظام التذاكر غير مفعل.';
            tickets[msg.guild.id].config = tickets[msg.guild.id].config || {};
            tickets[msg.guild.id].config.type = 'embed';
            tickets[msg.guild.id].config.embed = { title: p.title, description: p.desc };
            ticket.saveTickets(tickets);
            await ticket.updateTicketMessage(msg.guild);
            return `✅ تم تحديث محتوى التذاكر`;
        },

        ticket_set_image: async (msg, p) => {
            const ticket = require('./ActionTools/ticket');
            const tickets = ticket.loadTickets();
            if (!tickets[msg.guild.id]) return '❌ نظام التذاكر غير مفعل.';
            tickets[msg.guild.id].config.type = 'image';
            tickets[msg.guild.id].config.imageUrl = p.url;
            ticket.saveTickets(tickets);
            await ticket.updateTicketMessage(msg.guild);
            return `✅ تم تحويل التذاكر لاستخدام صورة`;
        },

        ticket_resend: async (msg, p) => {
            const ticket = require('./ActionTools/ticket');
            return await ticket.resendTicket(msg, p.channelId);
        },

        ticket_claim:   async (msg, p) => { const t = require('./ActionTools/ticket'); return await t.claimTicket(msg); },
        ticket_close:   async (msg, p) => { const t = require('./ActionTools/ticket'); return await t.closeTicket(msg); },
        ticket_unclaim: async (msg, p) => { const t = require('./ActionTools/ticket'); return await t.unclaimTicket(msg); },

        // ضبط نظام الخمول للتذاكر
        set_ticket_idle: async (msg, p) => {
            const ticket = require('./ActionTools/ticket');
            const tickets = ticket.loadTickets();
            if (!tickets[msg.guild.id]) return '❌ نظام التذاكر غير مفعل.';

            const enabled = p.enabled !== 'false' && p.enabled !== false;
            let timeoutMs = 2 * 60 * 60 * 1000; // افتراضي: ساعتان

            if (p.duration) {
                const d = String(p.duration).trim().toLowerCase();
                if (d === 'off' || d === 'false') {
                    // تعطيل النظام
                    tickets[msg.guild.id].idleConfig = { enabled: false };
                    ticket.saveTickets(tickets);
                    return '✅ تم **تعطيل** نظام الخمول للتذاكر. لن تُغلق التذاكر تلقائياً.';
                }
                if (d.endsWith('h'))  timeoutMs = parseFloat(d) * 60 * 60 * 1000;
                else if (d.endsWith('m')) timeoutMs = parseFloat(d) * 60 * 1000;
                else if (d.endsWith('d')) timeoutMs = parseFloat(d) * 24 * 60 * 60 * 1000;
                else timeoutMs = parseFloat(d) * 60 * 1000; // افتراضي: دقائق
            }

            tickets[msg.guild.id].idleConfig = { enabled, timeoutMs };
            ticket.saveTickets(tickets);

            const hrs = Math.floor(timeoutMs / 3600000);
            const mins = Math.floor((timeoutMs % 3600000) / 60000);
            const label = hrs > 0 ? `${hrs} ساعة${mins > 0 ? ` و${mins} دقيقة` : ''}` : `${mins} دقيقة`;
            return enabled
                ? `✅ تم ضبط نظام الخمول: **${label}** بدون نشاط = إغلاق تلقائي`
                : `✅ تم **تعطيل** نظام الخمول للتذاكر`;
        },

        // نداء عضو في خاص مع زر رابط للقناة
        come: async (msg, p) => {
            const targetId = p.userId || p.user;
            if (!targetId) throw new Error('يجب تحديد userId');

            const member = await msg.guild.members.fetch(targetId).catch(() => null);
            if (!member) throw new Error('العضو غير موجود في السيرفر');

            const channelId = p.channelId || msg.channel.id;
            const channel   = msg.guild.channels.cache.get(channelId) || msg.channel;
            const channelLink = `https://discord.com/channels/${msg.guild.id}/${channel.id}`;

            const comeContainer = new ContainerBuilder()
                .setAccentColor(0xFEE75C)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `## 📣 أنت مطلوب!\n` +
                        `**${msg.author.username}** يطلب حضورك في قناة **#${channel.name}**\n` +
                        `السيرفر: **${msg.guild.name}**`
                    )
                );

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setLabel('🚀 اذهب للقناة')
                    .setStyle(ButtonStyle.Link)
                    .setURL(channelLink)
            );

            await member.user.send({ components: [comeContainer, row], flags: MessageFlags.IsComponentsV2 });
            return `📣 تم إرسال نداء لـ **${member.user.username}** مع رابط <#${channel.id}>`;
        },

        // ╔══════════════════════════════════════╗
        // ║         الأدوات العامة               ║
        // ╚══════════════════════════════════════╝

        security: async (msg, p) => {
            const security = require('./ActionTools/security');
            return await security.execute(msg, p);
        },

        get_server_info: async (msg, p) => {
            const g = msg.guild;
            return `📊 **${g.name}** | أعضاء: ${g.memberCount} | قنوات: ${g.channels.cache.size} | أدوار: ${g.roles.cache.size} | إيموجي: ${g.emojis.cache.size}`;
        },

        get_channel_list: async (msg, p) => {
            const cats = msg.guild.channels.cache.filter(c => c.type === ChannelType.GuildCategory);
            let out = `**قنوات ${msg.guild.name}:**\n`;
            for (const [, cat] of cats) {
                out += `\n📁 **${cat.name}**\n`;
                const children = msg.guild.channels.cache.filter(c => c.parentId === cat.id);
                children.forEach(c => { out += `  ${c.type === ChannelType.GuildVoice ? '🔊' : '#'} ${c.name}\n`; });
            }
            return out;
        },

        get_role_list: async (msg, p) => {
            const roles = msg.guild.roles.cache.filter(r => r.id !== msg.guild.id).sort((a, b) => b.position - a.position);
            return `**أدوار ${msg.guild.name}:** ${roles.map(r => r.name).join(' | ')}`;
        },

        // ══════════════════════════════════════════════════════
        // Aliases — توافق مع الأسماء القديمة تلقائياً
        // ══════════════════════════════════════════════════════

        edit_server: async (msg, p) => {
            if (p.name) await msg.guild.setName(p.name);
            if (p.icon) await msg.guild.setIcon(p.icon);
            return `✅ تم تحديث إعدادات السيرفر`;
        },

        edit_nickname: async (msg, p) => {
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('العضو غير موجود');
            await member.setNickname(p.nickname || null);
            return `✏️ تم تغيير لقب **${member.user.username}**`;
        },

        slowmode: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            await c.setRateLimitPerUser(parseInt(p.seconds) || 0);
            return `⏱️ تم ضبط التأخير في **${c.name}**`;
        },

        lock_channel_old: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            await c.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: false });
            return `🔒 تم قفل **${c.name}**`;
        },

        clear_messages_old: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const deleted = await c.bulkDelete(Math.min(parseInt(p.amount) || 10, 100), true);
            return `🗑️ تم مسح ${deleted.size} رسالة`;
        },

        create_invite_old: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const inv = await c.createInvite({ maxAge: parseInt(p.maxAge) || 0, unique: true });
            return `🔗 ${inv.url}`;
        },

        // ── manager_member (قديم) → يوزّع على الإجراءات الجديدة ──
        manager_member: async (msg, p) => {
            const actions = {
                send_message:   async () => { const c = resolveChannel(msg, p.channelId); await c.send(p.content || '.'); return `📨 تم الإرسال`; },
                kick:           async () => { const m2 = await mem(msg.guild, p.userId); if (!m2) throw new Error('عضو غير موجود'); if (!isMemberManageable(msg.guild, m2)) return `⚠️ لا يمكن طرد هذا العضو`; await m2.kick(p.reason); return `👢 تم الطرد`; },
                ban:            async () => { await msg.guild.members.ban(p.userId, { reason: p.reason }); return `🔨 تم الحظر`; },
                unban:          async () => { await msg.guild.members.unban(p.userId); return `✅ تم رفع الحظر`; },
                mute:           async () => { const m2 = await mem(msg.guild, p.userId); if (!m2) throw new Error('عضو غير موجود'); if (!isMemberManageable(msg.guild, m2)) return `⚠️ لا يمكن إسكات هذا العضو`; await m2.timeout((parseInt(p.duration) || 60) * 1000, p.reason); return `🔇 تم الإسكات`; },
                unmute:         async () => { const m2 = await mem(msg.guild, p.userId); if (!m2) throw new Error('عضو غير موجود'); await m2.timeout(null); return `🔊 تم إلغاء الإسكات`; },
                timeout:        async () => { const m2 = await mem(msg.guild, p.userId); if (!m2) throw new Error('عضو غير موجود'); if (!isMemberManageable(msg.guild, m2)) return `⚠️ لا يمكن تطبيق التايم أوت`; await m2.timeout((parseInt(p.duration) || 60) * 1000, p.reason); return `⏱️ تم التايم أوت`; },
                warn:           async () => { const c = resolveChannel(msg, p.channelId); await c.send(`⚠️ تحذير رسمي | <@${p.userId}>\n**السبب:** ${p.reason || 'غير محدد'}`); return `⚠️ تم التحذير`; },
                move_vc:        async () => { const m2 = await mem(msg.guild, p.userId); if (!m2) throw new Error('عضو غير موجود'); const vc = ch(msg.guild, p.channelId); if (!vc) throw new Error('قناة صوتية غير موجودة'); await m2.voice.setChannel(vc); return `🚀 تم النقل`; },
                add_role:       async () => { const m2 = await mem(msg.guild, p.userId); if (!m2) throw new Error('عضو غير موجود'); const r = resolveRole(msg, p.roleId); if (!r) throw new Error('الدور غير موجود'); if (!isRoleManageable(msg.guild, r)) return `⚠️ لا يمكن إضافة الدور **${r.name}**`; await m2.roles.add(r); return `✅ تم إضافة الدور`; },
                remove_role:    async () => { const m2 = await mem(msg.guild, p.userId); if (!m2) throw new Error('عضو غير موجود'); const r = resolveRole(msg, p.roleId); if (!r) throw new Error('الدور غير موجود'); if (!isRoleManageable(msg.guild, r)) return `⚠️ لا يمكن سحب الدور **${r.name}**`; await m2.roles.remove(r); return `✅ تم سحب الدور`; },
                user_info:      async () => { const m2 = await mem(msg.guild, p.userId || msg.author.id); if (!m2) return `👤 العضو غير موجود`; return `👤 ${m2.user.tag} | انضم: ${m2.joinedAt?.toLocaleDateString()}`; },
                dm:             async () => { const m2 = await mem(msg.guild, p.userId); if (!m2) throw new Error('عضو غير موجود'); await m2.user.send(p.content).catch(() => {}); return `📩 تم الإرسال`; },
                set_nickname:   async () => { const m2 = await mem(msg.guild, p.userId); if (!m2) throw new Error('عضو غير موجود'); if (!isMemberManageable(msg.guild, m2)) return `⚠️ لا يمكن تغيير لقب هذا العضو`; await m2.setNickname(p.nickname); return `✏️ تم تغيير اللقب`; },
                disconnect_vc:  async () => { const m2 = await mem(msg.guild, p.userId); if (!m2) throw new Error('عضو غير موجود'); await m2.voice.disconnect(); return `🔌 تم الفصل`; },
            };
            const fn = actions[p.action];
            if (!fn) throw new Error(`manager_member: إجراء غير معروف "${p.action}"`);
            return await fn();
        },

        // ── manager_channels (قديم) → يوزّع على الإجراءات الجديدة ──
        manager_channels: async (msg, p) => {
            const g = msg.guild;
            const getParent = (id) => id ? ch(g, id) : null;
            const actions = {
                create: async () => {
                    const isCat = p.type === 'category';
                    const isVoice = p.type === 'voice';
                    const parent = getParent(p.categoryId);
                    const c = await g.channels.create({
                        name: (p.channelName || p.name || 'قناة-جديدة').substring(0, 100),
                        type: isCat ? ChannelType.GuildCategory : (isVoice ? ChannelType.GuildVoice : ChannelType.GuildText),
                        parent: parent?.id,
                        topic: p.topic,
                        nsfw: p.nsfw === 'true',
                        rateLimitPerUser: parseInt(p.slowmode) || 0,
                    });
                    return `✅ تم إنشاء **${c.name}**`;
                },
                create_category: async () => {
                    const c = await g.channels.create({ name: (p.channelName || p.name).substring(0, 100), type: ChannelType.GuildCategory });
                    return `✅ فئة **${c.name}**`;
                },
                delete: async () => {
                    const c = ch(g, p.channelId) || ch(g, p.channelName);
                    if (c) await c.delete();
                    return `🗑️ تم الحذف`;
                },
                edit: async () => {
                    const c = ch(g, p.channelId) || ch(g, p.channelName);
                    if (!c) return `القناة غير موجودة`;
                    const data = {};
                    if (p.channelName || p.name) data.name = (p.channelName || p.name).substring(0, 100);
                    if (p.topic) data.topic = p.topic;
                    if (p.nsfw !== undefined) data.nsfw = p.nsfw === 'true';
                    if (p.slowmode) data.rateLimitPerUser = parseInt(p.slowmode);
                    if (p.categoryId) data.parent = ch(g, p.categoryId)?.id || null;
                    await c.edit(data);
                    return `✏️ تم التعديل`;
                },
                move: async () => {
                    const c = ch(g, p.channelId) || ch(g, p.channelName);
                    if (!c) throw new Error('القناة غير موجودة');
                    if (p.categoryId) await c.setParent(ch(g, p.categoryId)?.id || null, { lockPermissions: false });
                    if (p.position) await c.setPosition(parseInt(p.position));
                    return `📁 تم النقل`;
                },
                clone: async () => {
                    const c = ch(g, p.channelId) || ch(g, p.channelName);
                    if (!c) throw new Error('القناة غير موجودة');
                    const cloned = await c.clone({ name: p.newName || `${c.name}-نسخة` });
                    return `📋 تم النسخ: **${cloned.name}**`;
                },
                set_permissions: async () => {
                    const c = ch(g, p.channelId) || ch(g, p.channelName);
                    const role = resolveRole(msg, p.roleId);
                    const allow = buildPermObj(p.allow, true);
                    const deny  = buildPermObj(p.deny, false);
                    await c.permissionOverwrites.edit(role, { ...allow, ...deny });
                    return `⚙️ تم ضبط الصلاحيات`;
                },
            };
            const fn = actions[p.action];
            if (!fn) throw new Error(`manager_channels: إجراء غير معروف "${p.action}"`);
            return await fn();
        },

        // ── manager_roles (قديم) → يوزّع على الإجراءات الجديدة ──
        manager_roles: async (msg, p) => {
            const g = msg.guild;
            const actions = {
                create: async () => {
                    const r = await g.roles.create({ name: p.roleName || p.name || 'دور-جديد', color: p.color, hoist: p.hoist === 'true', mentionable: p.mentionable === 'true' });
                    return `✅ دور **${r.name}**`;
                },
                delete: async () => {
                    const r = resolveRole(msg, p.roleId || p.roleName);
                    if (r && isRoleManageable(msg.guild, r)) await r.delete();
                    else if (r) return `⚠️ لا يمكن حذف الدور **${r.name}**`;
                    return `🗑️ تم الحذف`;
                },
                edit: async () => {
                    const r = resolveRole(msg, p.roleId || p.roleName);
                    if (!r) throw new Error('الدور غير موجود');
                    if (!isRoleManageable(msg.guild, r)) return `⚠️ لا يمكن تعديل الدور **${r.name}**`;
                    const data = {};
                    if (p.roleName || p.name) data.name = p.roleName || p.name;
                    if (p.color) data.color = p.color;
                    if (p.hoist !== undefined) data.hoist = p.hoist === 'true';
                    if (p.mentionable !== undefined) data.mentionable = p.mentionable === 'true';
                    await r.edit(data);
                    return `✏️ تم التعديل`;
                },
                assign: async () => {
                    const m2 = await mem(g, p.targetUser || p.userId);
                    const r = resolveRole(msg, p.roleId || p.roleName);
                    if (!m2 || !r) throw new Error('عضو أو دور غير موجود');
                    await m2.roles.add(r);
                    return `✅ تم إعطاء **${r.name}**`;
                },
                remove: async () => {
                    const m2 = await mem(g, p.targetUser || p.userId);
                    const r = resolveRole(msg, p.roleId || p.roleName);
                    if (!m2 || !r) throw new Error('عضو أو دور غير موجود');
                    await m2.roles.remove(r);
                    return `✅ تم سحب **${r.name}**`;
                },
            };
            const fn = actions[p.action];
            if (!fn) throw new Error(`manager_roles: إجراء غير معروف "${p.action}"`);
            return await fn();
        },

        // ── manager_admin (قديم) → يوزّع على الإجراءات الجديدة ──
        manager_admin: async (msg, p) => {
            const g = msg.guild;
            const actions = {
                lock_channel:   async () => { const c = resolveChannel(msg, p.channelId); await c.permissionOverwrites.edit(g.roles.everyone, { SendMessages: false }); return `🔒 تم القفل`; },
                unlock_channel: async () => { const c = resolveChannel(msg, p.channelId); await c.permissionOverwrites.edit(g.roles.everyone, { SendMessages: null }); return `🔓 تم الفتح`; },
                hide_channel:   async () => { const c = resolveChannel(msg, p.channelId); await c.permissionOverwrites.edit(g.roles.everyone, { ViewChannel: false }); return `🙈 مخفي`; },
                show_channel:   async () => { const c = resolveChannel(msg, p.channelId); await c.permissionOverwrites.edit(g.roles.everyone, { ViewChannel: null }); return `👁️ ظاهر`; },
                hide_category:  async () => { const cat = ch(g, p.targetName || p.categoryId); if (!cat) throw new Error('فئة غير موجودة'); await cat.permissionOverwrites.edit(g.roles.everyone, { ViewChannel: false }); const kids = g.channels.cache.filter(c => c.parentId === cat.id); for (const [, k] of kids) await k.permissionOverwrites.edit(g.roles.everyone, { ViewChannel: false }).catch(()=>{}); return `🙈 فئة مخفية`; },
                show_category:  async () => { const cat = ch(g, p.targetName || p.categoryId); if (!cat) throw new Error('فئة غير موجودة'); await cat.permissionOverwrites.edit(g.roles.everyone, { ViewChannel: null }); const kids = g.channels.cache.filter(c => c.parentId === cat.id); for (const [, k] of kids) await k.permissionOverwrites.edit(g.roles.everyone, { ViewChannel: null }).catch(()=>{}); return `👁️ فئة ظاهرة`; },
                set_permissions: async () => { const c = resolveChannel(msg, p.channelId); const role = resolveRole(msg, p.roleId); const allow = buildPermObj(p.allow, true); const deny = buildPermObj(p.deny, false); await c.permissionOverwrites.edit(role, { ...allow, ...deny }); return `⚙️ تم`; },
                slowmode:       async () => { const c = resolveChannel(msg, p.channelId); await c.setRateLimitPerUser(parseInt(p.seconds) || 0); return `⏱️ تم`; },
                clear_messages: async () => { const c = resolveChannel(msg, p.channelId); const d = await c.bulkDelete(Math.min(parseInt(p.amount) || 10, 100), true); return `🗑️ ${d.size} رسالة`; },
                send_embed:     async () => { const c = resolveChannel(msg, p.channelId); const ac = parseInt((p.color || '#5865F2').replace('#', ''), 16) || 0x5865F2; const ct = new ContainerBuilder().setAccentColor(ac).addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${p.title || 'إعلان'}\n${p.content || '.'}`)); await c.send({ components: [ct], flags: MessageFlags.IsComponentsV2 }); return `📢 تم`; },
                send_rules:     async () => { const c = resolveChannel(msg, p.channelId); const ac = parseInt((p.color || '#00b4d8').replace('#', ''), 16) || 0x00b4d8; const ct = new ContainerBuilder().setAccentColor(ac).addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${p.title || '📜 قوانين'}\n${p.content || '.'}`)); await c.send({ components: [ct], flags: MessageFlags.IsComponentsV2 }); return `✅ تم`; },
                create_invite:  async () => { const c = resolveChannel(msg, p.channelId); const inv = await c.createInvite({ maxAge: parseInt(p.maxAge) || 0, unique: true }); return `🔗 ${inv.url}`; },
                pin_message:    async () => { const c = resolveChannel(msg, p.channelId); const m2 = await c.messages.fetch(p.messageId); await m2.pin(); return `📌 تم`; },
                create_webhook: async () => { const c = resolveChannel(msg, p.channelId); const wh = await c.createWebhook({ name: p.name || 'Flyt', avatar: p.avatar || null }); return `🔗 ${wh.url}`; },
                set_topic:      async () => { const c = resolveChannel(msg, p.channelId); await c.setTopic(p.topic || ''); return `✏️ تم`; },
                nsfw_toggle:    async () => { const c = resolveChannel(msg, p.channelId); await c.setNSFW(p.nsfw !== 'false'); return `🔞 تم`; },
                send_message:   async () => { const c = resolveChannel(msg, p.channelId); await c.send(p.content || '.'); return `📨 تم`; },
            };
            const fn = actions[p.action];
            if (!fn) throw new Error(`manager_admin: إجراء غير معروف "${p.action}"`);
            return await fn();
        },

        // ╔══════════════════════════════════════╗
        // ║         🎵 نظام الموسيقى             ║
        // ╚══════════════════════════════════════╝

        play_music: async (msg, p) => {
            const { playMusic } = require('./music_lavalink');
            const query = (p.query || p.song || p.url || '').trim();
            if (!query) return '❌ حدد اسم الأغنية أو رابطها.';
            return await playMusic(msg, query, p.userId);
        },

        stop_music: async (msg, p) => {
            const { stopMusic } = require('./music_lavalink');
            return await stopMusic(msg.guild.id);
        },

        skip_music: async (msg, p) => {
            const { skipTrack } = require('./music_lavalink');
            return await skipTrack(msg.guild.id);
        },

        pause_music: async (msg, p) => {
            const { pauseMusic } = require('./music_lavalink');
            return await pauseMusic(msg.guild.id);
        },

        resume_music: async (msg, p) => {
            const { resumeMusic } = require('./music_lavalink');
            return await resumeMusic(msg.guild.id);
        },

        show_queue: async (msg, p) => {
            const { showQueue } = require('./music_lavalink');
            const result = showQueue(msg.guild.id);
            await msg.channel.send(result).catch(() => {});
            return null;
        },

        set_volume: async (msg, p) => {
            const { setVolume } = require('./music_lavalink');
            return await setVolume(msg.guild.id, p.volume);
        },

        toggle_loop: async (msg, p) => {
            const { toggleLoop } = require('./music_lavalink');
            return toggleLoop(msg.guild.id);
        },

        join_voice: async (msg, p) => {
            const { joinVoice } = require('./music_lavalink');
            return await joinVoice(msg, p.channelId, p.userId);
        },

        leave_voice: async (msg, p) => {
            const { leaveVoice } = require('./music_lavalink');
            return await leaveVoice(msg.guild.id);
        },

        // ╔══════════════════════════════════════╗
        // ║       🎨 توليد الصور بالذكاء         ║
        // ╚══════════════════════════════════════╝

        generate_image: async (msg, p) => {
            const prompt = p.prompt || p.description || p.text || 'صورة فنية جميلة';
            const targetChannel = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            const size = p.size || '1024x1024';
            const quality = p.quality || 'standard';

            await targetChannel.sendTyping().catch(() => {});

            const response = await axios.post(`${KTAI_BASE}/images/generations`, {
                model: 'dall-e-3',
                prompt: prompt,
                n: 1,
                size: size,
                quality: quality,
            }, {
                headers: {
                    'Authorization': `Bearer ${KTAI_KEY}`,
                    'Content-Type': 'application/json',
                },
                timeout: 60000,
            });

            const imageUrl = response.data?.data?.[0]?.url;
            if (!imageUrl) return '❌ فشل توليد الصورة، جرب مرة أخرى.';

            const aiImgContainer = new ContainerBuilder()
                .setAccentColor(0x7c3aed)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## 🎨 صورة مولّدة بالذكاء الاصطناعي\n> ${prompt}`)
                )
                .addMediaGalleryComponents(mg => mg.addItems({ media: { url: imageUrl } }))
                .addSeparatorComponents(s => s.setSpacing(1))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`-# طُلبت بواسطة ${msg.author.username}`)
                );

            await targetChannel.send({ components: [aiImgContainer], flags: MessageFlags.IsComponentsV2 });
            return `🎨 تم توليد الصورة بنجاح!`;
        },

        // ╔══════════════════════════════════════╗
        // ║       📊 استطلاعات وتفاعلات          ║
        // ╚══════════════════════════════════════╝

        create_poll: async (msg, p) => {
            const targetChannel = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            const question = p.question || p.title || 'استطلاع رأي';
            const optionsRaw = p.options || 'نعم,لا';
            const options = optionsRaw.split('|').map(o => o.trim()).slice(0, 10);
            const emojis = ['1️⃣','2️⃣','3️⃣','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣','🔟'];
            const duration = parseInt(p.duration) || 0;

            let desc = '';
            for (let i = 0; i < options.length; i++) {
                desc += `${emojis[i]} ${options[i]}\n`;
            }

            const footerText = duration > 0 ? `\n-# ⏱️ ينتهي خلال ${duration} دقيقة` : '';
            const pollContainer = new ContainerBuilder()
                .setAccentColor(0x5865F2)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## 📊 ${question}\n${desc}${footerText}`)
                );

            const pollMsg = await targetChannel.send({ components: [pollContainer], flags: MessageFlags.IsComponentsV2 });
            for (let i = 0; i < options.length; i++) {
                await pollMsg.react(emojis[i]).catch(() => {});
            }

            if (duration > 0) {
                setTimeout(async () => {
                    const updatedMsg = await pollMsg.fetch().catch(() => null);
                    if (!updatedMsg) return;
                    const results = [];
                    for (let i = 0; i < options.length; i++) {
                        const reaction = updatedMsg.reactions.cache.get(emojis[i]);
                        const count = (reaction?.count || 1) - 1;
                        results.push(`${emojis[i]} **${options[i]}**: ${count} صوت`);
                    }
                    const resultContainer = new ContainerBuilder()
                        .setAccentColor(0x00b4d8)
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`## 📊 نتائج: ${question}\n${results.join('\n')}`)
                        );
                    await targetChannel.send({ components: [resultContainer], flags: MessageFlags.IsComponentsV2 });
                }, duration * 60 * 1000);
            }

            return `✅ تم إنشاء الاستطلاع في **${targetChannel.name}** بـ ${options.length} خيارات.`;
        },

        // ╔══════════════════════════════════════╗
        // ║       🎉 نظام الهدايا                ║
        // ╚══════════════════════════════════════╝

        create_giveaway: async (msg, p) => {
            // صلاحيات الإدارة مطلوبة
            if (!msg.member.permissions.has(PermissionFlagsBits.ManageGuild))
                return `⛔ هذا الإجراء متاح فقط لأعضاء الإدارة.`;

            const targetChannel = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            if (!targetChannel) return '❌ لم يتم تحديد قناة صحيحة.';

            const prize        = p.prize || p.reward || 'جائزة مفاجئة';
            const durationMs   = parseDuration(p.duration || '60m');
            const winnersCount = Math.max(1, parseInt(p.winners) || 1);
            const endTime      = Date.now() + durationMs;
            const iconUrl      = msg.guild.iconURL({ dynamic: true, size: 128 }) || undefined;

            const giveawayEntry = {
                guildId:      msg.guild.id,
                channelId:    targetChannel.id,
                messageId:    null,
                prize,
                winnersCount,
                endTime,
                hostedBy:     msg.author?.id || 'unknown',
                hostedByName: msg.author?.username || 'مجهول',
                participants:  [],
                ended:        false,
            };

            const giveawayContainer = buildActiveGiveawayContainer(giveawayEntry, iconUrl);
            const giveawayMsg = await targetChannel.send({ components: [giveawayContainer], flags: MessageFlags.IsComponentsV2 });
            await giveawayMsg.react('🎉').catch(() => {});

            giveawayEntry.messageId = giveawayMsg.id;
            const key = gKey(msg.guild.id, giveawayMsg.id);
            const allData = loadGiveaways();
            allData[key] = giveawayEntry;
            saveGiveaways(allData);

            const client = msg.guild.client;
            setTimeout(() => endGiveaway(client, key), durationMs);

            const durStr = formatDuration(durationMs);
            return `🎉 تم إنشاء الهدية في <#${targetChannel.id}>! تنتهي خلال **${durStr}**.`;
        },

        reroll_giveaway: async (msg, p) => {
            if (!msg.member.permissions.has(PermissionFlagsBits.ManageGuild))
                return `⛔ هذا الإجراء متاح فقط لأعضاء الإدارة.`;

            const messageId = p.messageId;
            const targetChannel = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            const gMsg = await targetChannel.messages.fetch(messageId).catch(() => null);
            if (!gMsg) return '❌ الرسالة غير موجودة.';

            // Try from saved data first
            const key  = gKey(msg.guild.id, messageId);
            const data = loadGiveaways();
            const g    = data[key];
            let participants = [];
            if (g && g.participants?.length) {
                participants = g.participants;
            } else {
                const reaction = gMsg.reactions.cache.get('🎉');
                if (!reaction) return '❌ لا يوجد تفاعل 🎉.';
                const users = await reaction.users.fetch();
                participants = [...users.filter(u => !u.bot).keys()];
            }
            if (!participants.length) return '❌ لا يوجد مشاركون.';

            const shuffled = [...participants].sort(() => Math.random() - 0.5);
            const winners  = shuffled.slice(0, Math.min(g?.winnersCount || 1, participants.length));
            const winMention = winners.map(w => `<@${w}>`).join(', ');
            await targetChannel.send(`🎲 **إعادة السحب!** الفائز الجديد: ${winMention}! مبروك 🎉`).catch(() => {});
            await targetChannel.send(`🎲 الفائز الجديد هو: <@${winner.id}>! مبروك! 🎉`);
            return `🎲 تم اختيار فائز جديد!`;
        },

        // ╔══════════════════════════════════════╗
        // ║       👋 رسائل الترحيب والوداع       ║
        // ╚══════════════════════════════════════╝

        setup_welcome: async (msg, p) => {
            const targetChannel = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            const welcomeMsg = p.message || p.content || 'مرحباً {user} في **{server}**! 🎉';
            const embedTitle = p.title || '👋 أهلاً بك!';
            const embedColor = p.color || '#00b4d8';

            welcomeConfigs.set(msg.guild.id, {
                channelId: targetChannel.id,
                message: welcomeMsg,
                embedTitle,
                embedColor,
                enabled: true,
            });

            return `✅ تم إعداد رسائل الترحيب في **${targetChannel.name}**!`;
        },

        disable_welcome: async (msg, p) => {
            const config = welcomeConfigs.get(msg.guild.id);
            if (!config) return '❌ رسائل الترحيب غير مفعلة.';
            config.enabled = false;
            return '✅ تم تعطيل رسائل الترحيب.';
        },

        setup_goodbye: async (msg, p) => {
            const targetChannel = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            const byeMsg = p.message || p.content || 'وداعاً **{user}**! نتمنى أن تعود قريباً. 👋';

            if (!welcomeConfigs.has(msg.guild.id)) welcomeConfigs.set(msg.guild.id, {});
            const config = welcomeConfigs.get(msg.guild.id);
            config.goodbyeChannelId = targetChannel.id;
            config.goodbyeMessage = byeMsg;
            config.goodbyeEnabled = true;

            return `✅ تم إعداد رسائل الوداع في **${targetChannel.name}**!`;
        },

        // ╔══════════════════════════════════════╗
        // ║       🏷️ نظام الأدوار التلقائية      ║
        // ╚══════════════════════════════════════╝

        setup_auto_role: async (msg, p) => {
            const role = resolveRole(msg, p.roleId);
            if (!role) return '❌ الدور غير موجود.';
            if (!isRoleManageable(msg.guild, role)) return `⚠️ لا يمكن إدارة الدور **${role.name}**.`;
            autoRoleConfigs.set(msg.guild.id, { roleId: role.id, roleName: role.name, enabled: true });
            return `✅ سيحصل كل عضو جديد تلقائياً على دور **${role.name}**!`;
        },

        disable_auto_role: async (msg, p) => {
            const config = autoRoleConfigs.get(msg.guild.id);
            if (!config) return '❌ الأدوار التلقائية غير مفعلة.';
            config.enabled = false;
            return '✅ تم تعطيل الأدوار التلقائية.';
        },

        // ╔══════════════════════════════════════╗
        // ║       📈 إحصائيات متقدمة             ║
        // ╚══════════════════════════════════════╝

        show_server_stats: async (msg, p) => {
            const g = msg.guild;
            await g.members.fetch();
            const allMembers = g.members.cache;
            const bots = allMembers.filter(m => m.user.bot).size;
            const humans = allMembers.filter(m => !m.user.bot).size;
            const online = allMembers.filter(m => !m.user.bot && ['online','idle','dnd'].includes(m.presence?.status)).size;
            const textChannels = g.channels.cache.filter(c => c.type === ChannelType.GuildText).size;
            const voiceChannels = g.channels.cache.filter(c => c.type === ChannelType.GuildVoice).size;
            const categories = g.channels.cache.filter(c => c.type === ChannelType.GuildCategory).size;
            const roles = g.roles.cache.size - 1;
            const emojis = g.emojis.cache.size;
            const boosts = g.premiumSubscriptionCount || 0;
            const boostLevel = g.premiumTier;
            const createdAt = `<t:${Math.floor(g.createdTimestamp / 1000)}:D>`;

            await msg.channel.send(
                `📊 **إحصائيات ${g.name}**\n` +
                `👥 الأعضاء: **${allMembers.size}** (${humans} بشر • ${bots} بوت) • 🟢 متصل: ${online}\n` +
                `💬 نصية: ${textChannels} • 🔊 صوتية: ${voiceChannels} • 📁 فئات: ${categories}\n` +
                `🏷️ أدوار: ${roles} • 😄 إيموجي: ${emojis} • 🚀 تعزيزات: ${boosts} (المستوى ${boostLevel})\n` +
                `📅 تاريخ الإنشاء: ${createdAt} • 🆔 \`${g.id}\``
            );
            return `📊 تم عرض إحصائيات **${g.name}**!`;
        },

        show_member_stats: async (msg, p) => {
            const target = await mem(msg.guild, p.userId || msg.author.id);
            if (!target) return '❌ العضو غير موجود.';
            const joinedAt = `<t:${Math.floor(target.joinedTimestamp / 1000)}:R>`;
            const createdAt = `<t:${Math.floor(target.user.createdTimestamp / 1000)}:R>`;
            const roles = target.roles.cache.filter(r => r.id !== msg.guild.id).map(r => r.toString()).join(' ') || 'لا يوجد';
            await msg.channel.send(
                `👤 **معلومات ${target.user.username}**\n` +
                `🆔 \`${target.user.id}\` • 📛 اللقب: ${target.nickname || 'لا يوجد'} • 🤖 بوت: ${target.user.bot ? 'نعم' : 'لا'}\n` +
                `📅 انضم إلى السيرفر: ${joinedAt} • أنشأ الحساب: ${createdAt}\n` +
                `🏷️ الأدوار: ${roles.length > 500 ? roles.substring(0, 500) + '...' : roles}`
            );
            return `👤 تم عرض معلومات **${target.user.username}**!`;
        },

        // ╔══════════════════════════════════════╗
        // ║       🎭 أدوار التفاعل               ║
        // ╚══════════════════════════════════════╝

        create_reaction_role: async (msg, p) => {
            const targetChannel = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            const role = resolveRole(msg, p.roleId);
            const emoji = p.emoji || '✅';
            const title = p.title || 'احصل على دور!';
            const description = p.description || `تفاعل بـ ${emoji} للحصول على دور **${role?.name || ''}**`;

            if (!role) return '❌ الدور غير موجود.';
            if (!isRoleManageable(msg.guild, role)) return `⚠️ لا يمكن إدارة الدور **${role.name}**.`;

            const rrContainer = new ContainerBuilder()
                .setAccentColor(0x57F287)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `## ${title}\n${description}\n-# ${emoji} = ${role.name}`
                    )
                );

            const rrMsg = await targetChannel.send({ components: [rrContainer], flags: MessageFlags.IsComponentsV2 });
            await rrMsg.react(emoji);

            const collector = rrMsg.createReactionCollector({ dispose: true });
            collector.on('collect', async (reaction, user) => {
                if (user.bot) return;
                if (reaction.emoji.name !== emoji && reaction.emoji.toString() !== emoji) return;
                const member = await mem(msg.guild, user.id);
                if (member) await member.roles.add(role).catch(() => {});
            });
            collector.on('remove', async (reaction, user) => {
                if (user.bot) return;
                if (reaction.emoji.name !== emoji && reaction.emoji.toString() !== emoji) return;
                const member = await mem(msg.guild, user.id);
                if (member) await member.roles.remove(role).catch(() => {});
            });

            return `✅ تم إنشاء رسالة أدوار التفاعل! **${emoji}** = **${role.name}**`;
        },

        // ╔══════════════════════════════════════╗
        // ║       🧹 تنظيف متقدم                 ║
        // ╚══════════════════════════════════════╝

        purge_bots: async (msg, p) => {
            const c = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            const amount = Math.min(parseInt(p.amount) || 50, 100);
            const messages = await c.messages.fetch({ limit: amount });
            const botMsgs = messages.filter(m => m.author.bot);
            await c.bulkDelete(botMsgs, true).catch(() => {});
            return `🤖 تم مسح ${botMsgs.size} رسالة بوت من **${c.name}**.`;
        },

        purge_user: async (msg, p) => {
            if (!p.userId) return '❌ حدد ID المستخدم.';
            const c = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            const amount = Math.min(parseInt(p.amount) || 50, 100);
            const messages = await c.messages.fetch({ limit: amount });
            const userMsgs = messages.filter(m => m.author.id === p.userId);
            await c.bulkDelete(userMsgs, true).catch(() => {});
            return `🗑️ تم مسح ${userMsgs.size} رسالة للمستخدم.`;
        },

        purge_contains: async (msg, p) => {
            const keyword = p.keyword || p.text || '';
            const c = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            const amount = Math.min(parseInt(p.amount) || 50, 100);
            const messages = await c.messages.fetch({ limit: amount });
            const matching = messages.filter(m => m.content.toLowerCase().includes(keyword.toLowerCase()));
            await c.bulkDelete(matching, true).catch(() => {});
            return `🗑️ تم مسح ${matching.size} رسالة تحتوي على "${keyword}".`;
        },

        // ╔══════════════════════════════════════╗
        // ║       📢 إعلانات مخصصة               ║
        // ╚══════════════════════════════════════╝

        // ── send_fancy_embed و create_embed_with_fields → alias لـ send_embed
        send_fancy_embed: async (msg, p) => {
            // نمرر نفس p لـ send_embed
            if (p.author && !p.authorName) p.authorName = p.author;
            const actions = buildActions();
            return await actions.send_embed(msg, p);
        },

        create_embed_with_fields: async (msg, p) => {
            const actions = buildActions();
            return await actions.send_embed(msg, p);
        },

        send_countdown: async (msg, p) => {
            const c = p.channelId ? ch(msg.guild, p.channelId) : msg.channel;
            const title = p.title || 'العد التنازلي';
            const ms = parseDuration(p.duration || (p.minutes ? `${p.minutes}m` : '60m'));
            const endTimeStamp = Math.floor((Date.now() + ms) / 1000);
            const rawColor = p.color || '#ff6b35';
            const acColor = parseInt(rawColor.replace('#', ''), 16) || 0xff6b35;
            const footerPart = p.footer ? `\n-# ${p.footer}` : '';
            const countdownContainer = new ContainerBuilder()
                .setAccentColor(acColor)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `## ⏰ ${title}\nينتهي <t:${endTimeStamp}:R>\n📅 <t:${endTimeStamp}:F>${footerPart}`
                    )
                );
            if (p.thumbnail) {
                countdownContainer.addSectionComponents(
                    new SectionBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ⏰ ${title}\nينتهي <t:${endTimeStamp}:R>\n📅 <t:${endTimeStamp}:F>${footerPart}`))
                        .setThumbnailAccessory(new ThumbnailBuilder().setURL(p.thumbnail))
                );
            }
            await c.send({ components: [countdownContainer], flags: MessageFlags.IsComponentsV2 });
            return `⏰ تم إرسال العد التنازلي في **${c.name}**`;
        },

        // ╔══════════════════════════════════════════════════════╗
        // ║       ⏰ الإجراءات المؤقتة — Timed Actions          ║
        // ╚══════════════════════════════════════════════════════╝

        lock_channel_timed: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            const ms = parseDuration(p.duration || p.time || '60m');
            if (!ms) throw new Error('حدد مدة مثل: 30m أو 2h أو 1d');

            // قفل القناة
            await c.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: false });

            const expiresAt = Date.now() + ms;
            const timerId   = `lock_${c.id}_${Date.now()}`;
            addTimer(msg.guild.id, timerId, {
                type: 'lock_channel',
                channelId: c.id,
                notifyChannelId: msg.channel.id,
                expiresAt,
            });

            // جدول فتح تلقائي
            const client = global.discordClient;
            if (client) scheduleTimerAction(client, msg.guild.id, timerId,
                { type: 'lock_channel', channelId: c.id, notifyChannelId: msg.channel.id, expiresAt }, ms);

            const endTs = Math.floor(expiresAt / 1000);
            await msg.channel.send(`🔒 تم قفل <#${c.id}> لمدة **${formatDuration(ms)}** — تُفتح تلقائياً <t:${endTs}:R>`);
            return `🔒 تم قفل **${c.name}** لمدة ${formatDuration(ms)}`;
        },

        unlock_channel_timed: async (msg, p) => {
            const c = resolveChannel(msg, p.channelId);
            await c.permissionOverwrites.edit(msg.guild.roles.everyone, { SendMessages: null });
            // احذف أي مؤقت قفل لهذه القناة
            const data = loadTemp(msg.guild.id);
            for (const [id, entry] of Object.entries(data)) {
                if (entry.type === 'lock_channel' && entry.channelId === c.id) {
                    removeTimer(msg.guild.id, id);
                }
            }
            return `🔓 تم فتح **${c.name}** وإلغاء المؤقت`;
        },

        assign_role_timed: async (msg, p) => {
            if (!p.userId) throw new Error('حدد userId');
            if (!p.roleId) throw new Error('حدد roleId');
            const member = await mem(msg.guild, p.userId);
            if (!member) throw new Error('العضو غير موجود');
            const role = resolveRole(msg, p.roleId);
            if (!role) throw new Error('الرتبة غير موجودة');
            if (!isRoleManageable(msg.guild, role)) return `⚠️ لا يمكن إضافة الرتبة **${role.name}**`;

            const ms = parseDuration(p.duration || p.time || '60m');
            if (!ms) throw new Error('حدد مدة مثل: 30m أو 2h أو 1d');

            await member.roles.add(role);

            const expiresAt = Date.now() + ms;
            const timerId   = `role_${p.userId}_${role.id}_${Date.now()}`;
            addTimer(msg.guild.id, timerId, {
                type: 'assign_role',
                userId: p.userId,
                roleId: role.id,
                notifyChannelId: msg.channel.id,
                expiresAt,
            });

            const client = global.discordClient;
            if (client) scheduleTimerAction(client, msg.guild.id, timerId,
                { type: 'assign_role', userId: p.userId, roleId: role.id, notifyChannelId: msg.channel.id, expiresAt }, ms);

            const endTs = Math.floor(expiresAt / 1000);
            await msg.channel.send(`🏷️ تم إعطاء <@${p.userId}> رتبة **${role.name}** لمدة **${formatDuration(ms)}** — تُسحب تلقائياً <t:${endTs}:R>`);
            return `✅ تم إعطاء **${member.user.username}** رتبة **${role.name}** لمدة ${formatDuration(ms)}`;
        },

        remind_me: async (msg, p) => {
            const ms = parseDuration(p.duration || p.time || p.in || '30m');
            if (!ms) throw new Error('حدد مدة مثل: 30m أو 2h أو 1d');
            const message   = p.message || p.text || p.reminder || '⏰ تذكيرك!';
            const channelId = p.channelId ? ch(msg.guild, p.channelId)?.id : msg.channel.id;
            const userId    = p.userId || msg.author.id;
            const expiresAt = Date.now() + ms;
            const timerId   = `remind_${userId}_${Date.now()}`;

            addTimer(msg.guild.id, timerId, {
                type: 'remind',
                userId,
                channelId,
                message,
                expiresAt,
            });

            const client = global.discordClient;
            if (client) scheduleTimerAction(client, msg.guild.id, timerId,
                { type: 'remind', userId, channelId, message, expiresAt }, ms);

            const endTs = Math.floor(expiresAt / 1000);
            await msg.channel.send(`<@${userId}> 🔔 تم ضبط التذكير بـ: **${message}** — سيصلك <t:${endTs}:R>`);
            return `✅ ضُبط التذكير بعد ${formatDuration(ms)}`;
        },

        list_timers: async (msg, p) => {
            const data = loadTemp(msg.guild.id);
            const entries = Object.entries(data);
            if (!entries.length) return `📭 لا يوجد مؤقتات نشطة`;
            const typeMap = { lock_channel: '🔒 قفل قناة', assign_role: '🏷️ رتبة مؤقتة', remind: '🔔 تذكير' };
            const lines = entries.slice(0, 10).map(([id, entry]) => {
                const endTs = Math.floor(entry.expiresAt / 1000);
                const label = typeMap[entry.type] || entry.type;
                return `**${label}** — ينتهي <t:${endTs}:R> | \`${id}\``;
            });
            await msg.channel.send(`⏰ **المؤقتات النشطة (${entries.length}):**\n${lines.join('\n')}`);
            return `📋 تم عرض ${entries.length} مؤقت نشط`;
        },

        cancel_timer: async (msg, p) => {
            if (!p.timerId) throw new Error('حدد timerId — استخدم list_timers لرؤية الأيدي');
            const data = loadTemp(msg.guild.id);
            if (!data[p.timerId]) return `❌ لم يُعثر على مؤقت بهذا الـ ID`;
            removeTimer(msg.guild.id, p.timerId);
            return `✅ تم إلغاء المؤقت \`${p.timerId}\``;
        },

        // ══════════════════════════════════════════════════════
        //  create_code — توليد كود اشتراك وحفظه في codes.json
        //  params: plan (monthly|yearly|free) · userId
        // ══════════════════════════════════════════════════════
        create_code: async (msg, p) => {
            const ALLOWED_USER = '1170686818224705607';
            const requesterId  = p.userId || msg.author?.id;
            if (requesterId !== ALLOWED_USER)
                return `⛔ هذا الإجراء مخصص فقط للمشغّل الرئيسي.`;

            const plan = (p.plan || 'monthly').toLowerCase();
            if (!['monthly', 'yearly', 'free', 'max_monthly', 'max_yearly'].includes(plan))
                return `❌ خطة غير صالحة — استخدم: monthly | yearly | max_monthly | max_yearly | free`;

            const codesPath = path.join(__dirname, 'codes.json');
            let store = { codes: {} };
            try { store = JSON.parse(fs.readFileSync(codesPath, 'utf8')); } catch {}

            const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
            const rand  = (n) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
            let code;
            do { code = `${rand(3)}-${rand(4)}-${rand(3)}`; } while (store.codes[code]);

            const planMap = {
                monthly:     { durationDays: 30,  price: '$7.00'   },
                yearly:      { durationDays: 365, price: '$70.00'  },
                max_monthly: { durationDays: 30,  price: '$14.00'  },
                max_yearly:  { durationDays: 365, price: '$140.00' },
                free:        { durationDays: 30,  price: '$0.00'   },
            };

            store.codes[code] = {
                plan,
                durationDays: planMap[plan].durationDays,
                price:        planMap[plan].price,
                used:         false,
                usedBy:       null,
                usedAt:       null,
                createdBy:    requesterId,
                createdAt:    new Date().toISOString(),
            };

            fs.writeFileSync(codesPath, JSON.stringify(store, null, 2), 'utf8');

            const planLabel = {
                monthly:     '✨ PRO شهري',
                yearly:      '✨ PRO سنوي',
                max_monthly: '⭐ MAX شهري',
                max_yearly:  '⭐ MAX سنوي',
                free:        '🎁 مجاني',
            }[plan] || plan;

            const info = planMap[plan];
            const result = [
                `🔑 تم إنشاء كود الاشتراك`,
                ``,
                `الكود: \`${code}\``,
                `الخطة: ${planLabel}`,
                `المدة: ${info.durationDays} يوم`,
                `السعر: ${info.price}`,
            ].join('\n');

            if (msg._actionResult) {
                msg._actionResult.displayContent = (msg._actionResult.displayContent || '') + result;
            }

            return result;
        },

        // ══════════════════════════════════════════════════════
        //  add_balance — إضافة رصيد لمستخدم (الأونر فقط)
        //  params: userId · amount
        // ══════════════════════════════════════════════════════
        add_balance: async (msg, p) => {
            const OWNER_ID   = '1170686818224705607';
            const UNLIMITED  = '&%';
            const requesterId = msg.author?.id;
            if (requesterId !== OWNER_ID)
                return `⛔ هذا الإجراء مخصص فقط للأونر.`;

            const targetId = p.userId || p.user;
            if (!targetId) return `❌ يجب تحديد معرّف المستخدم (userId).`;

            const rawAmount = String(p.amount || '').trim();
            const isUnlimited = rawAmount === UNLIMITED;

            if (!isUnlimited) {
                const amount = parseFloat(rawAmount);
                if (isNaN(amount) || amount <= 0)
                    return `❌ يجب إدخال مبلغ صحيح أكبر من صفر، أو استخدم &% لجعل الرصيد غير محدود.`;
            }

            const balPath = path.join(__dirname, '..', 'JSON', 'credits.json');
            let store = {};
            try { store = JSON.parse(fs.readFileSync(balPath, 'utf8')); } catch {}

            const prev = store[targetId];
            const prevLabel = prev === UNLIMITED ? '♾️ غير محدود' : `$${(parseFloat(prev) || 0).toFixed(2)}`;

            let memberTag = `<@${targetId}>`;
            try {
                const member = await msg.guild.members.fetch(targetId).catch(() => null);
                if (member) memberTag = `**${member.user.username}** (<@${targetId}>)`;
            } catch {}

            if (isUnlimited) {
                store[targetId] = UNLIMITED;
                fs.writeFileSync(balPath, JSON.stringify(store, null, 2), 'utf8');
                return [
                    `♾️ **تم تعيين الرصيد غير المحدود!**`,
                    `👤 **المستخدم:** ${memberTag}`,
                    `💵 **الرصيد السابق:** ${prevLabel}`,
                    `✅ **الرصيد الجديد:** ♾️ غير محدود (لا يُخصم منه شيء)`,
                ].join('\n');
            }

            const amount = parseFloat(rawAmount);
            const prevNum = prev === UNLIMITED ? 0 : (parseFloat(prev) || 0);
            store[targetId] = Math.round((prevNum + amount) * 100) / 100;
            fs.writeFileSync(balPath, JSON.stringify(store, null, 2), 'utf8');

            return [
                `💰 **تم إضافة الرصيد بنجاح!**`,
                `👤 **المستخدم:** ${memberTag}`,
                `➕ **المضاف:** $${amount.toFixed(2)}`,
                `💵 **الرصيد السابق:** ${prevLabel}`,
                `✅ **الرصيد الجديد:** $${store[targetId].toFixed(2)}`,
            ].join('\n');
        },

        // ══════════════════════════════════════════════════════
        //  warn_member — تحذير عضو مع حفظ في warn.json + DM
        // ══════════════════════════════════════════════════════
        warn_member: async (msg, p) => {
            const WARN_PATH = path.join(__dirname, 'warn.json');
            const loadWarns = () => { try { return JSON.parse(fs.readFileSync(WARN_PATH, 'utf8')); } catch { return {}; } };
            const saveWarns = (d) => fs.writeFileSync(WARN_PATH, JSON.stringify(d, null, 2), 'utf8');

            const guildId = msg.guild.id;
            const userId  = p.userId;
            const reason  = p.reason || 'غير محدد';

            const member = await mem(msg.guild, userId);
            if (!member) throw new Error('العضو غير موجود');

            const warns = loadWarns();
            if (!warns[guildId]) warns[guildId] = {};
            if (!warns[guildId][userId]) warns[guildId][userId] = [];

            const warnEntry = {
                id: Date.now().toString(),
                reason,
                moderatorId: msg.author.id,
                moderatorTag: msg.author.username,
                timestamp: Date.now()
            };
            warns[guildId][userId].push(warnEntry);
            saveWarns(warns);

            const warnCount = warns[guildId][userId].length;

            // رسالة خاصة للمستخدم فقط (بدون embed في القناة)
            try {
                const warnDmContainer = new ContainerBuilder()
                    .setAccentColor(0xFF6B00)
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `## ⚠️ تلقيت تحذيراً في ${msg.guild.name}\n` +
                            `📋 **السبب:** ${reason}\n` +
                            `🔢 **مجموع تحذيراتك:** ${warnCount}\n` +
                            `👮 **المشرف:** ${msg.author.username}`
                        )
                    );
                await member.user.send({ components: [warnDmContainer], flags: MessageFlags.IsComponentsV2 });
            } catch {}

            return `⚠️ تم توجيه تحذير رقم **${warnCount}** لـ <@${userId}>\n📋 السبب: ${reason}\n📩 تم إرسال تنبيه له في الخاص`;
        },

        // ══════════════════════════════════════════════════════
        //  remove_warn — شيل تحذير من مستخدم
        //  params: userId, all=true (اختياري لشيل كلهم)
        // ══════════════════════════════════════════════════════
        remove_warn: async (msg, p) => {
            const WARN_PATH = path.join(__dirname, 'warn.json');
            const loadWarns = () => { try { return JSON.parse(fs.readFileSync(WARN_PATH, 'utf8')); } catch { return {}; } };
            const saveWarns = (d) => fs.writeFileSync(WARN_PATH, JSON.stringify(d, null, 2), 'utf8');

            const guildId = msg.guild.id;
            const userId  = p.userId;
            const removeAll = p.all === 'true';

            const warns = loadWarns();
            if (!warns[guildId] || !warns[guildId][userId] || warns[guildId][userId].length === 0) {
                return `ℹ️ لا يوجد تحذيرات لـ <@${userId}>`;
            }

            const before = warns[guildId][userId].length;

            if (removeAll) {
                warns[guildId][userId] = [];
                saveWarns(warns);
                return `✅ تم حذف جميع التحذيرات (${before}) من <@${userId}>`;
            } else {
                warns[guildId][userId].pop();
                saveWarns(warns);
                const after = warns[guildId][userId].length;
                return `✅ تم حذف آخر تحذير من <@${userId}> — التحذيرات المتبقية: **${after}**`;
            }
        },

        // ══════════════════════════════════════════════════════
        //  show_rank — عرض رانك/لفل المستخدم كبطاقة canvas
        //  params: userId (اختياري — يعرض لنفسه إن لم يُحدد)
        // ══════════════════════════════════════════════════════
        show_rank: async (msg, p) => {
            const { createCanvas, loadImage } = require('canvas');
            const { AttachmentBuilder: AB } = require('discord.js');
            const { getUserData, getSetup, xpForLevel } = require('./level-system');

            const targetId = p.userId || msg.author.id;
            const member   = await mem(msg.guild, targetId);
            if (!member) throw new Error('العضو غير موجود');

            const guildId = msg.guild.id;
            const { all, user } = getUserData(guildId, targetId);

            // حساب الرانك بالنسبة للسيرفر
            const allUsers = all[guildId] || {};
            const sorted = Object.entries(allUsers)
                .sort(([, a], [, b]) => (b.textXp + b.voiceXp) - (a.textXp + a.voiceXp));
            const rankPos = sorted.findIndex(([id]) => id === targetId) + 1;

            const textXp    = user.textXp || 0;
            const textLvl   = user.textLevel || 0;
            const voiceXp   = user.voiceXp || 0;
            const voiceLvl  = user.voiceLevel || 0;

            // XP needed for current level
            const textNeeded  = xpForLevel(textLvl);
            const voiceNeeded = xpForLevel(voiceLvl);

            // XP accumulated in current level (since last level-up)
            let textAccum = textXp;
            for (let i = 0; i < textLvl; i++) textAccum -= xpForLevel(i);
            textAccum = Math.max(0, textAccum);

            let voiceAccum = voiceXp;
            for (let i = 0; i < voiceLvl; i++) voiceAccum -= xpForLevel(i);
            voiceAccum = Math.max(0, voiceAccum);

            const textPct  = Math.min(textAccum  / textNeeded,  1);
            const voicePct = Math.min(voiceAccum / voiceNeeded, 1);

            // Canvas dimensions
            const W = 900, H = 220;
            const canvas = createCanvas(W, H);
            const ctx    = canvas.getContext('2d');

            // Background — white
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, W, H);

            // Orange glow on right side
            const glow = ctx.createRadialGradient(W - 60, H / 2, 10, W - 80, H / 2, 320);
            glow.addColorStop(0,   'rgba(255,107,0,0.35)');
            glow.addColorStop(0.5, 'rgba(255,107,0,0.12)');
            glow.addColorStop(1,   'rgba(255,255,255,0)');
            ctx.fillStyle = glow;
            ctx.fillRect(0, 0, W, H);

            // Rank badge — top-right orange ribbon
            const bx = W - 115, by = 10, bw = 105, bh = 52;
            ctx.fillStyle = '#FF6B00';
            ctx.beginPath();
            ctx.moveTo(bx + 14, by);
            ctx.lineTo(bx + bw, by);
            ctx.lineTo(bx + bw, by + bh);
            ctx.lineTo(bx, by + bh);
            ctx.lineTo(bx, by + 14);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.font      = 'bold 26px Arial';
            ctx.textAlign = 'center';
            ctx.fillText(`#${rankPos}`, bx + bw / 2 + 5, by + 34);

            // Avatar circle
            const avatarSize = 120;
            const avatarX = 40, avatarY = (H - avatarSize) / 2;
            ctx.save();
            ctx.beginPath();
            ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
            ctx.clip();
            try {
                const avatarUrl = member.user.displayAvatarURL({ extension: 'png', size: 128 });
                const avatarImg = await loadImage(avatarUrl);
                ctx.drawImage(avatarImg, avatarX, avatarY, avatarSize, avatarSize);
            } catch {
                ctx.fillStyle = '#FF6B00';
                ctx.fillRect(avatarX, avatarY, avatarSize, avatarSize);
            }
            ctx.restore();

            // Orange ring around avatar
            ctx.strokeStyle = '#FF6B00';
            ctx.lineWidth   = 4;
            ctx.beginPath();
            ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2 + 2, 0, Math.PI * 2);
            ctx.stroke();

            // Username
            const textX = avatarX + avatarSize + 24;
            ctx.fillStyle = '#111111';
            ctx.font      = 'bold 30px Arial';
            ctx.textAlign = 'left';
            const displayName = member.displayName || member.user.username;
            ctx.fillText(displayName.length > 20 ? displayName.slice(0, 18) + '…' : displayName, textX, 58);

            // TEXT Level row
            const row1Y = 85;
            // Draw chat icon (speech bubble shape)
            const icon1X = textX + 2, icon1Y = row1Y - 14;
            ctx.fillStyle = '#5865F2';
            ctx.beginPath();
            ctx.roundRect(icon1X, icon1Y, 18, 14, 3);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(icon1X + 4, icon1Y + 14);
            ctx.lineTo(icon1X + 2, icon1Y + 18);
            ctx.lineTo(icon1X + 9, icon1Y + 14);
            ctx.fill();
            ctx.fillStyle = '#222222';
            ctx.font      = 'bold 16px Arial';
            ctx.fillText(`LVL ${textLvl}`, textX + 28, row1Y);
            ctx.fillStyle = '#888888';
            ctx.font      = '14px Arial';
            ctx.fillText(`RANK: #${rankPos}`, textX + 100, row1Y);

            // XP text
            ctx.fillStyle = '#555555';
            ctx.textAlign = 'right';
            ctx.font      = 'bold 15px Arial';
            ctx.fillText(`${textAccum}/${textNeeded}`, W - 130, row1Y);
            ctx.textAlign = 'left';

            // TEXT XP Bar
            const barX = textX, barY = row1Y + 8, barW = W - textX - 130, barH = 12;
            ctx.fillStyle = '#E0E0E0';
            ctx.beginPath();
            ctx.roundRect(barX, barY, barW, barH, 6);
            ctx.fill();
            if (textPct > 0) {
                const grad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
                grad.addColorStop(0,   '#5865F2');
                grad.addColorStop(1,   '#7289DA');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.roundRect(barX, barY, barW * textPct, barH, 6);
                ctx.fill();
            }

            // VOICE Level row
            const row2Y = row1Y + 46;
            // Draw mic icon (rounded rect body + base)
            const icon2X = textX + 4, icon2Y = row2Y - 14;
            ctx.fillStyle = '#FF6B00';
            ctx.beginPath();
            ctx.roundRect(icon2X + 3, icon2Y, 10, 13, 4);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(icon2X + 8, icon2Y + 13, 6, Math.PI, 0, true);
            ctx.strokeStyle = '#FF6B00';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillRect(icon2X + 7, icon2Y + 19, 2, 4);
            ctx.fillRect(icon2X + 4, icon2Y + 23, 8, 2);
            ctx.fillStyle = '#222222';
            ctx.font      = 'bold 16px Arial';
            ctx.fillText(`LVL ${voiceLvl}`, textX + 28, row2Y);

            // Voice XP text
            ctx.fillStyle = '#555555';
            ctx.textAlign = 'right';
            ctx.font      = 'bold 15px Arial';
            ctx.fillText(`${voiceAccum}/${voiceNeeded}`, W - 130, row2Y);
            ctx.textAlign = 'left';

            // VOICE XP Bar
            const bar2Y = row2Y + 8;
            ctx.fillStyle = '#E0E0E0';
            ctx.beginPath();
            ctx.roundRect(barX, bar2Y, barW, barH, 6);
            ctx.fill();
            if (voicePct > 0) {
                const grad2 = ctx.createLinearGradient(barX, bar2Y, barX + barW, bar2Y);
                grad2.addColorStop(0,   '#FF6B00');
                grad2.addColorStop(1,   '#FF9940');
                ctx.fillStyle = grad2;
                ctx.beginPath();
                ctx.roundRect(barX, bar2Y, barW * voicePct, barH, 6);
                ctx.fill();
            }

            // Bottom border accent
            ctx.fillStyle = '#FF6B00';
            ctx.fillRect(0, H - 5, W, 5);

            const buffer = canvas.toBuffer('image/png');
            const attachment = new AB(buffer, { name: 'rank.png' });
            // أضف الصورة لـ _actionResult بدل إرسال رسالة منفصلة
            if (msg._actionResult) {
                msg._actionResult.files.push(attachment);
            } else {
                await msg.channel.send({ files: [attachment] });
            }
            return '';
        },

        // ══════════════════════════════════════════════════════
        //  show_top_level — عرض قائمة أعلى المستويات
        //  params: page (اختياري — افتراضي 1)
        // ══════════════════════════════════════════════════════
        show_top_level: async (msg, p) => {
            const { getUserData } = require('./level-system');
            const { ActionRowBuilder: AR, ButtonBuilder: BB, ButtonStyle: BS } = require('discord.js');
            const PAGE_SIZE = 5;
            const page = Math.max(1, parseInt(p.page) || 1);

            const guildId = msg.guild.id;
            const { all } = getUserData(guildId, msg.author.id);
            const allUsers = all[guildId] || {};

            const sorted = Object.entries(allUsers)
                .map(([userId, d]) => ({ userId, textXp: d.textXp || 0, textLevel: d.textLevel || 0, voiceXp: d.voiceXp || 0, voiceLevel: d.voiceLevel || 0 }))
                .sort((a, b) => (b.textXp + b.voiceXp) - (a.textXp + a.voiceXp));

            const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
            const currentPage = Math.min(page, totalPages);
            const slice = sorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

            const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
            const lines = [];
            for (let i = 0; i < slice.length; i++) {
                const { userId, textLevel, voiceLevel, textXp, voiceXp } = slice[i];
                const globalRank = (currentPage - 1) * PAGE_SIZE + i + 1;
                const medal = medals[globalRank - 1] || `**${globalRank}.**`;
                let name = `<@${userId}>`;
                try {
                    const m = await msg.guild.members.fetch(userId).catch(() => null);
                    if (m) name = m.displayName || m.user.username;
                } catch {}
                lines.push(`${medal} **${name}** — 💬 LVL ${textLevel} (${textXp} XP) | 🎙️ LVL ${voiceLevel} (${voiceXp} XP)`);
            }

            const leaderContainer = new ContainerBuilder()
                .setAccentColor(0xFF6B00)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `## 🏆 أعلى المستويات في ${msg.guild.name}\n` +
                        (lines.length ? lines.join('\n') : 'لا يوجد بيانات بعد.') +
                        `\n-# 📄 صفحة ${currentPage} من ${totalPages} | إجمالي الأعضاء: ${sorted.length}`
                    )
                );

            const row = new AR().addComponents(
                new BB()
                    .setCustomId(`toplvl_prev_${guildId}_${currentPage}`)
                    .setLabel('◀ السابقة')
                    .setStyle(BS.Secondary)
                    .setDisabled(currentPage <= 1),
                new BB()
                    .setCustomId(`toplvl_next_${guildId}_${currentPage}`)
                    .setLabel('التالية ▶')
                    .setStyle(BS.Primary)
                    .setDisabled(currentPage >= totalPages)
            );

            // أضف Container والأزرار لـ _actionResult بدل إرسال رسالة منفصلة
            if (msg._actionResult) {
                msg._actionResult.components = [leaderContainer, row];
                msg._actionResult.flags = MessageFlags.IsComponentsV2;
            } else {
                await msg.channel.send({ components: [leaderContainer, row], flags: MessageFlags.IsComponentsV2 });
            }
            return '';
        },

        // ══════════════════════════════════════════════════════
        //  🏅 Staff Points Management — إدارة نقاط الإداريين
        // ══════════════════════════════════════════════════════

        set_staff_points: async (msg, p) => {
            if (!msg.member.permissions.has(PermissionFlagsBits.ManageGuild))
                return `⛔ هذا الإجراء متاح فقط لأعضاء الإدارة.`;
            const userId = p.userId || p.user;
            const pts    = parseInt(p.points);
            if (!userId || isNaN(pts)) return '❌ يجب تحديد userId وpoints.';

            const ticketPath = path.join(__dirname, 'ActionTools', 'ticket-store.json');
            let d = {};
            try { d = JSON.parse(fs.readFileSync(ticketPath, 'utf8')); } catch {}
            const guildId = msg.guild.id;
            if (!d[guildId]) d[guildId] = {};
            if (!d[guildId].staffPoints) d[guildId].staffPoints = {};
            const old = d[guildId].staffPoints[userId] || 0;
            d[guildId].staffPoints[userId] = pts;
            fs.writeFileSync(ticketPath, JSON.stringify(d, null, 2));

            let name = userId;
            try { const m = await msg.guild.members.fetch(userId); name = m.displayName || m.user.username; } catch {}
            return `✅ تم تعيين نقاط **${name}** من **${old}** إلى **${pts}** نقطة.`;
        },

        add_staff_points: async (msg, p) => {
            if (!msg.member.permissions.has(PermissionFlagsBits.ManageGuild))
                return `⛔ هذا الإجراء متاح فقط لأعضاء الإدارة.`;
            const userId = p.userId || p.user;
            const pts    = parseInt(p.points);
            if (!userId || isNaN(pts)) return '❌ يجب تحديد userId وpoints.';

            const ticketPath = path.join(__dirname, 'ActionTools', 'ticket-store.json');
            let d = {};
            try { d = JSON.parse(fs.readFileSync(ticketPath, 'utf8')); } catch {}
            const guildId = msg.guild.id;
            if (!d[guildId]) d[guildId] = {};
            if (!d[guildId].staffPoints) d[guildId].staffPoints = {};
            const old     = d[guildId].staffPoints[userId] || 0;
            const newPts  = Math.max(0, old + pts);
            d[guildId].staffPoints[userId] = newPts;
            fs.writeFileSync(ticketPath, JSON.stringify(d, null, 2));

            let name = userId;
            try { const m = await msg.guild.members.fetch(userId); name = m.displayName || m.user.username; } catch {}
            const arrow = pts >= 0 ? `+${pts}` : `${pts}`;
            return `✅ نقاط **${name}**: ${old} → **${newPts}** (${arrow})`;
        },

        reset_staff_points: async (msg, p) => {
            if (!msg.member.permissions.has(PermissionFlagsBits.ManageGuild))
                return `⛔ هذا الإجراء متاح فقط لأعضاء الإدارة.`;

            const ticketPath = path.join(__dirname, 'ActionTools', 'ticket-store.json');
            let d = {};
            try { d = JSON.parse(fs.readFileSync(ticketPath, 'utf8')); } catch {}
            const guildId = msg.guild.id;
            if (!d[guildId]) d[guildId] = {};
            if (!d[guildId].staffPoints) d[guildId].staffPoints = {};

            const targetAll = p.userId === 'all' || p.all === 'true' || p.all === true;
            if (targetAll) {
                d[guildId].staffPoints = {};
                fs.writeFileSync(ticketPath, JSON.stringify(d, null, 2));
                return `🔄 تم تصفير نقاط **جميع** الإداريين.`;
            }

            const userId = p.userId || p.user;
            if (!userId) return '❌ يجب تحديد userId أو استخدام userId=all.';
            const old = d[guildId].staffPoints[userId] || 0;
            d[guildId].staffPoints[userId] = 0;
            fs.writeFileSync(ticketPath, JSON.stringify(d, null, 2));

            let name = userId;
            try { const m = await msg.guild.members.fetch(userId); name = m.displayName || m.user.username; } catch {}
            return `🔄 تم تصفير نقاط **${name}** (كانت ${old}).`;
        },

        // ══════════════════════════════════════════════════════
        //  📊 Level Reset — إعادة تصفير المستويات
        // ══════════════════════════════════════════════════════

        reset_level: async (msg, p) => {
            if (!msg.member.permissions.has(PermissionFlagsBits.ManageGuild))
                return `⛔ هذا الإجراء متاح فقط لأعضاء الإدارة.`;

            const userId  = p.userId || p.user;
            const type    = (p.type || 'both').toLowerCase();
            if (!userId) return '❌ يجب تحديد userId.';

            const levelPath = path.join(__dirname, 'level.json');
            let data = {};
            try { data = JSON.parse(fs.readFileSync(levelPath, 'utf8')); } catch {}

            const guildId = msg.guild.id;
            const all = userId === 'all';

            if (all) {
                if (!data[guildId]) return `ℹ️ لا يوجد بيانات مستويات للسيرفر.`;
                for (const uid of Object.keys(data[guildId])) {
                    const u = data[guildId][uid];
                    if (type === 'text' || type === 'both') {
                        u.textXp = 0; u.textLevel = 0; u.lastTextMsg = 0;
                    }
                    if (type === 'voice' || type === 'both') {
                        u.voiceXp = 0; u.voiceLevel = 0;
                    }
                }
                fs.writeFileSync(levelPath, JSON.stringify(data, null, 2));
                const typeAr = type === 'text' ? 'الكتابي' : type === 'voice' ? 'الصوتي' : 'الكتابي والصوتي';
                return `🔄 تم تصفير مستويات **جميع الأعضاء** (${typeAr}).`;
            }

            if (!data[guildId]?.[userId]) return `❌ لا يوجد بيانات لهذا المستخدم.`;
            const u = data[guildId][userId];
            if (type === 'text' || type === 'both') {
                u.textXp = 0; u.textLevel = 0; u.lastTextMsg = 0;
            }
            if (type === 'voice' || type === 'both') {
                u.voiceXp = 0; u.voiceLevel = 0;
            }
            fs.writeFileSync(levelPath, JSON.stringify(data, null, 2));

            let name = userId;
            try { const m = await msg.guild.members.fetch(userId); name = m.displayName || m.user.username; } catch {}
            const typeAr = type === 'text' ? 'الكتابي' : type === 'voice' ? 'الصوتي' : 'الكتابي والصوتي';
            return `🔄 تم تصفير مستوى **${name}** (${typeAr}).`;
        },

        // ══════════════════════════════════════════════════════
        //  🖼️ Server Image Setters — تغيير صور السيرفر
        // ══════════════════════════════════════════════════════

        set_server_images: async (msg, p) => {
            if (!msg.member.permissions.has(PermissionFlagsBits.ManageGuild))
                return `⛔ هذا الإجراء متاح فقط لأعضاء الإدارة.`;

            const results = [];
            if (p.icon) {
                await msg.guild.setIcon(p.icon).catch(e => results.push(`❌ الأيقونة: ${e.message}`));
                if (!results.length) results.push('✅ أيقونة السيرفر');
            }
            if (p.banner) {
                await msg.guild.setBanner(p.banner).catch(e => results.push(`❌ البنر: ${e.message}`));
                if (results.every(r => r.startsWith('✅'))) results.push('✅ بنر السيرفر');
            }
            if (p.splash) {
                await msg.guild.setSplash(p.splash).catch(() => results.push(`⚠️ Splash: يتطلب سيرفر موثق`));
            }
            if (!results.length) return '❌ لم يتم تحديد أي صورة. استخدم icon= أو banner= أو splash=';
            return `🖼️ تم التحديث:\n${results.join('\n')}`;
        },

        set_welcome_image: async (msg, p) => {
            if (!msg.member.permissions.has(PermissionFlagsBits.ManageGuild))
                return `⛔ هذا الإجراء متاح فقط لأعضاء الإدارة.`;
            const url = p.url || p.image;
            if (!url) return '❌ يجب تحديد url= للصورة.';

            if (!welcomeConfigs.has(msg.guild.id)) welcomeConfigs.set(msg.guild.id, {});
            const config = welcomeConfigs.get(msg.guild.id);
            config.welcomeImage = url;

            return `✅ تم تعيين صورة الترحيب! ستظهر في رسائل الترحيب القادمة.`;
        },

        // ══════════════════════════════════════════════════════
        //  show_staff_points — عرض نقاط الإدارة (للإدارة فقط)
        // ══════════════════════════════════════════════════════
        show_staff_points: async (msg, p) => {
            // تحقق أن المستخدم إداري
            if (!msg.member.permissions.has(PermissionFlagsBits.Administrator) &&
                !msg.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
                return `⛔ هذه المعلومات متاحة للإدارة فقط.`;
            }

            const { createCanvas, loadImage } = require('canvas');
            const { AttachmentBuilder: AB } = require('discord.js');

            const guildId  = msg.guild.id;
            const ticketPath = path.join(__dirname, 'ActionTools', 'ticket-store.json');
            let ticketData = {};
            try { ticketData = JSON.parse(fs.readFileSync(ticketPath, 'utf8')); } catch {}

            const staffPoints = ticketData[guildId]?.staffPoints || {};
            const entries = Object.entries(staffPoints).sort(([, a], [, b]) => b - a);

            if (entries.length === 0) {
                return `ℹ️ لا يوجد نقاط إدارة مسجلة بعد.`;
            }

            // Fetch member names and avatars
            const staffList = [];
            for (const [userId, pts] of entries) {
                let name = `#${userId}`;
                let avatarUrl = null;
                try {
                    const m = await msg.guild.members.fetch(userId).catch(() => null);
                    if (m) {
                        name = m.displayName || m.user.username;
                        avatarUrl = m.user.displayAvatarURL({ extension: 'png', size: 64 });
                    }
                } catch {}
                staffList.push({ name, pts, avatarUrl });
            }

            // Canvas — rank-card style: white bg, orange glow, one row per staff
            const ITEM_H = 80;
            const W = 900;
            const HEADER_H = 70;
            const H = HEADER_H + staffList.length * ITEM_H + 10;
            const canvas = createCanvas(W, H);
            const ctx    = canvas.getContext('2d');

            // White background
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, W, H);

            // Orange glow on right
            const glow = ctx.createRadialGradient(W - 60, H / 2, 10, W - 80, H / 2, 400);
            glow.addColorStop(0,   'rgba(255,107,0,0.30)');
            glow.addColorStop(0.5, 'rgba(255,107,0,0.10)');
            glow.addColorStop(1,   'rgba(255,255,255,0)');
            ctx.fillStyle = glow;
            ctx.fillRect(0, 0, W, H);

            // Header title badge (top-right style like rank badge)
            ctx.fillStyle = '#111111';
            ctx.font      = 'bold 26px Arial';
            ctx.textAlign = 'left';
            ctx.fillText(`نقاط الإدارة`, 32, 44);

            ctx.fillStyle = '#888888';
            ctx.font      = '16px Arial';
            const guildName = msg.guild.name.length > 30 ? msg.guild.name.slice(0, 28) + '…' : msg.guild.name;
            ctx.fillText(guildName, 32, 64);

            // Rank badge top-right
            const bx = W - 115, by = 10, bw = 105, bh = 52;
            ctx.fillStyle = '#FF6B00';
            ctx.beginPath();
            ctx.moveTo(bx + 14, by);
            ctx.lineTo(bx + bw, by);
            ctx.lineTo(bx + bw, by + bh);
            ctx.lineTo(bx, by + bh);
            ctx.lineTo(bx, by + 14);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.font      = 'bold 18px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('TOP', bx + bw / 2 + 5, by + 22);
            ctx.font      = 'bold 22px Arial';
            ctx.fillText('STAFF', bx + bw / 2 + 5, by + 44);

            // Separator line
            ctx.fillStyle = '#EEEEEE';
            ctx.fillRect(0, HEADER_H, W, 2);

            const rankColors = ['#FF9900', '#AAAAAA', '#CD7F32'];

            for (let i = 0; i < staffList.length; i++) {
                const { name, pts, avatarUrl } = staffList[i];
                const rowY = HEADER_H + 2 + i * ITEM_H;

                // Row separator
                if (i > 0) {
                    ctx.fillStyle = '#F0F0F0';
                    ctx.fillRect(0, rowY, W, 1);
                }

                // Avatar circle
                const avSize = 52;
                const avX = 20, avY = rowY + (ITEM_H - avSize) / 2;
                ctx.save();
                ctx.beginPath();
                ctx.arc(avX + avSize / 2, avY + avSize / 2, avSize / 2, 0, Math.PI * 2);
                ctx.clip();
                if (avatarUrl) {
                    try {
                        const avImg = await loadImage(avatarUrl);
                        ctx.drawImage(avImg, avX, avY, avSize, avSize);
                    } catch {
                        ctx.fillStyle = '#FF6B00';
                        ctx.fillRect(avX, avY, avSize, avSize);
                    }
                } else {
                    ctx.fillStyle = '#FF6B00';
                    ctx.fillRect(avX, avY, avSize, avSize);
                }
                ctx.restore();

                // Ring around avatar
                ctx.strokeStyle = rankColors[i] || '#DDDDDD';
                ctx.lineWidth   = 3;
                ctx.beginPath();
                ctx.arc(avX + avSize / 2, avY + avSize / 2, avSize / 2 + 2, 0, Math.PI * 2);
                ctx.stroke();

                // Rank number badge
                const rankNum = `#${i + 1}`;
                const rankX = avX + avSize - 14, rankY = avY + avSize - 14;
                ctx.fillStyle = rankColors[i] || '#888888';
                ctx.beginPath();
                ctx.arc(rankX, rankY, 12, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#FFFFFF';
                ctx.font      = 'bold 11px Arial';
                ctx.textAlign = 'center';
                ctx.fillText(rankNum, rankX, rankY + 4);

                // Name
                const nameX = avX + avSize + 20;
                const nameY = rowY + 32;
                ctx.fillStyle = '#111111';
                ctx.font      = 'bold 18px Arial';
                ctx.textAlign = 'left';
                ctx.fillText(name.length > 22 ? name.slice(0, 20) + '…' : name, nameX, nameY);

                // Points label
                ctx.fillStyle = '#FF6B00';
                ctx.font      = 'bold 14px Arial';
                ctx.fillText(`${pts} نقطة`, nameX, nameY + 22);

                // XP-style bar
                const maxPts = staffList[0].pts || 1;
                const pct    = pts / maxPts;
                const barX = nameX, barY = nameY + 30, barW = W - nameX - 130, barH = 10;
                ctx.fillStyle = '#E0E0E0';
                ctx.beginPath();
                ctx.roundRect(barX, barY, barW, barH, 5);
                ctx.fill();
                if (pct > 0) {
                    const bGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
                    bGrad.addColorStop(0, '#FF6B00');
                    bGrad.addColorStop(1, '#FF9940');
                    ctx.fillStyle = bGrad;
                    ctx.beginPath();
                    ctx.roundRect(barX, barY, barW * pct, barH, 5);
                    ctx.fill();
                }

                // Pts on right
                ctx.fillStyle = '#555555';
                ctx.font      = 'bold 15px Arial';
                ctx.textAlign = 'right';
                ctx.fillText(`${Math.round(pct * 100)}%`, W - 20, nameY + 38);
            }

            // Bottom orange accent
            ctx.fillStyle = '#FF6B00';
            ctx.fillRect(0, H - 5, W, 5);

            const buffer = canvas.toBuffer('image/png');
            const attachment = new AB(buffer, { name: 'staff_points.png' });
            if (msg._actionResult) {
                msg._actionResult.files.push(attachment);
            } else {
                await msg.channel.send({ files: [attachment] });
            }
            return '';
        },

        // ══════════════════════════════════════════════════════
        //  droxy_generate — مصمم دروكسي 🖌
        //  params: serverName · colorScheme · packageType · botNames
        // ══════════════════════════════════════════════════════
        droxy_generate: async (msg, p) => {
            const droxy = require('./ActionTools/droxy');
            const serverName  = p.serverName  || msg.guild?.name || 'Server';
            const colorScheme = p.colorScheme || p.colors || 'purple';
            const packageType = p.packageType || p.type || 'full';
            const botNames    = p.botNames
                ? p.botNames.split('|').map(s => s.trim()).filter(Boolean)
                : [];
            // designStyle يُكتشف تلقائياً من channels السيرفر داخل droxy
            await droxy.generatePackage(msg, { serverName, colorScheme, packageType, botNames, guild: msg.guild });
            return '';
        },

        // ══════════════════════════════════════════════════════
        //  create_free_trial — فترة تجريبية مجانية 3 أيام
        //  params: guildId · ownerId
        //  متاح فقط لصاحب السيرفر · مرة واحدة لكل سيرفر
        // ══════════════════════════════════════════════════════
        create_free_trial: async (msg, p) => {
            const guildId = p.guildId || msg.guild?.id;
            const ownerId = p.ownerId || msg.author?.id;

            // تحقق أن الطالب هو صاحب السيرفر
            const guild = msg.guild;
            if (!guild) return `❌ لم أتمكن من تحديد السيرفر.`;
            if (guild.ownerId !== msg.author.id)
                return `⛔ هذه الميزة متاحة فقط لصاحب السيرفر.`;

            const freePath = path.join(__dirname, 'free.json');
            let freeStore = { trials: {} };
            try { freeStore = JSON.parse(fs.readFileSync(freePath, 'utf8')); } catch {}

            // تحقق أن السيرفر لم يستخدم فترة تجريبية من قبل
            if (freeStore.trials[guildId]) {
                const existing = freeStore.trials[guildId];
                return `⚠️ هذا السيرفر استخدم فترة تجريبية مجانية سابقاً.\nالكود المستخدم: \`${existing.code}\`\nالتاريخ: ${new Date(existing.usedAt).toLocaleDateString('ar')}`;
            }

            // توليد كود 3 أيام
            const codesPath = path.join(__dirname, 'codes.json');
            let codesStore = { codes: {} };
            try { codesStore = JSON.parse(fs.readFileSync(codesPath, 'utf8')); } catch {}

            const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
            const rand  = (n) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
            let code;
            do { code = `TRL-${rand(4)}-${rand(3)}`; } while (codesStore.codes[code]);

            const now = new Date().toISOString();

            // حفظ في codes.json
            codesStore.codes[code] = {
                plan:         '3days',
                durationDays: 3,
                price:        '$0.00',
                used:         false,
                usedBy:       null,
                usedAt:       null,
                createdBy:    'free_trial_system',
                createdAt:    now,
                isTrial:      true,
                trialGuildId: guildId,
            };
            fs.writeFileSync(codesPath, JSON.stringify(codesStore, null, 2), 'utf8');

            // حفظ في free.json
            freeStore.trials[guildId] = {
                code,
                guildId,
                guildName:    guild.name,
                ownerId:      guild.ownerId,
                ownerTag:     msg.author.tag || msg.author.username,
                usedAt:       now,
                activated:    false,
            };
            fs.writeFileSync(freePath, JSON.stringify(freeStore, null, 2), 'utf8');

            return `🎁 **فترة تجريبية مجانية — 3 أيام PRO**\n\nكودك الخاص:\n\`\`\`\n${code}\n\`\`\`\n> افتح لوحة التحكم واستخدم هذا الكود لتفعيل الاشتراك التجريبي لمدة **3 أيام** 🚀\n> ⚠️ هذا الكود لسيرفرك فقط ولا يمكن استخدامه مرة ثانية.`;
        },

        // ╔══════════════════════════════════════╗
        // ║     إجراءات سيرفر ألعاب كوميونيتي   ║
        // ╚══════════════════════════════════════╝

        create_community_gaming_server: async (msg, p) => {
            const guild = msg.guild;
            const name = p.name || guild.name;

            // ضبط السيرفر
            await guild.setName(name);
            await guild.setVerificationLevel(1);
            await guild.setExplicitContentFilter(1);

            // حذف القنوات الموجودة
            const channels = guild.channels.cache;
            for (const [, c] of channels) {
                await c.delete().catch(() => {});
            }

            // إنشاء الفئات والقنوات
            const cats = {};
            const structure = [
                { name: '📢 الإعلانات', type: 'category', children: [
                    { name: '📢 announcements', type: 'text' },
                    { name: '📜 القوانين', type: 'text' },
                    { name: '🏆 اﻹنجازات', type: 'text' },
                ]},
                { name: '💬 الدردشة', type: 'category', children: [
                    { name: '💬 العام', type: 'text' },
                    { name: '📸 الصور', type: 'text' },
                    { name: '🎮 الألعاب', type: 'text' },
                    { name: '🔊 الصوتي', type: 'voice' },
                ]},
                { name: '⚔️ Gaming', type: 'category', children: [
                    { name: '🎯 لعب', type: 'text' },
                    { name: '🤝 فريق', type: 'text' },
                    { name: '📊 الإحصائيات', type: 'text' },
                    { name: '🎙️ Gaming VC', type: 'voice' },
                    { name: '🎮 Gaming VC 2', type: 'voice' },
                ]},
                { name: '🛡️ الإدارة', type: 'category', children: [
                    { name: '📋 التذاكر', type: 'text' },
                    { name: '📁 السجلات', type: 'text' },
                    { name: '🔒 الإداري', type: 'text' },
                    { name: '🎤 الإدارة الصوتية', type: 'voice' },
                ]},
            ];

            for (const cat of structure) {
                const c = await guild.channels.create({
                    name: cat.name,
                    type: ChannelType.GuildCategory,
                });
                cats[cat.name] = c.id;
                for (const ch of cat.children) {
                    const chType = ch.type === 'voice' ? ChannelType.GuildVoice : ChannelType.GuildText;
                    await guild.channels.create({
                        name: ch.name,
                        type: chType,
                        parent: c.id,
                    });
                }
            }

            // إنشاء الرتب
            const roles = [
                { name: '👑 المالك', color: '#ff0000', hoist: true, permissions: [PermissionFlagsBits.Administrator] },
                { name: '⭐ المدير', color: '#ff6600', hoist: true, permissions: [PermissionFlagsBits.ManageGuild, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageRoles, PermissionFlagsBits.KickMembers, PermissionFlagsBits.BanMembers, PermissionFlagsBits.ManageMessages] },
                { name: '🛡️ مشرف', color: '#3498db', hoist: true, permissions: [PermissionFlagsBits.KickMembers, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.MuteMembers] },
                { name: '🎮 نائب مشرف', color: '#2ecc71', hoist: true, permissions: [PermissionFlagsBits.ManageMessages, PermissionFlagsBits.MuteMembers] },
                { name: '💎 VIP', color: '#9b59b6', hoist: true, permissions: [] },
                { name: '🎯 عضو نشيط', color: '#1abc9c', hoist: false, permissions: [] },
                { name: '👤 عضو', color: '#95a5a6', hoist: false, permissions: [] },
            ];

            for (const roleCfg of roles) {
                await guild.roles.create({
                    name: roleCfg.name,
                    color: roleCfg.color,
                    hoist: roleCfg.hoist,
                    permissions: roleCfg.permissions,
                }).catch(() => {});
            }

            return `✅ **تم إنشاء سيرفر ألعاب كوميونيتي كامل!** 🎮\n> 🏷️ الاسم: **${name}**\n> 📁 فئات: ${structure.length}\n> 📊 قنوات: ${structure.reduce((s, c) => s + c.children.length, 0)}\n> 🎭 رتب: ${roles.length}\n> 🚀 السيرفر جاهز للاستخدام!`;
        },

        setup_gaming_roles: async (msg, p) => {
            const games = (p.games || 'VALORANT|Fortnite|Minecraft|GTA V|Roblox|PUBG|Apex|COD|FIFA').split('|');
            let count = 0;
            for (const game of games) {
                const existing = msg.guild.roles.cache.find(r => r.name.toLowerCase() === game.toLowerCase() || r.name.includes(game));
                if (!existing) {
                    await msg.guild.roles.create({ name: game, color: '#5865F2', mentionable: true }).catch(() => {});
                    count++;
                }
            }
            return `🎮 **تم إضافة ${count} رتبة ألعاب!**\n> يمكن للأعضاء أخذ رتب الألعاب المفضلة لديهم.`;
        },

        create_voice_channel_with_perms: async (msg, p) => {
            const parent = p.categoryId ? ch(msg.guild, p.categoryId) : null;
            const c = await msg.guild.channels.create({
                name: p.name || 'صوت-خاص',
                type: ChannelType.GuildVoice,
                parent: parent?.id,
                userLimit: parseInt(p.limit) || 10,
                bitrate: parseInt(p.bitrate) || 96000,
            });
            if (p.roleId) {
                await c.permissionOverwrites.edit(p.roleId, { Connect: true, Speak: true });
                await c.permissionOverwrites.edit(msg.guild.roles.everyone, { Connect: false });
            }
            return `🔊 تم إنشاء قناة صوتية خاصة **${c.name}** بدقة 96kbps`;
        },

        setup_verification_system: async (msg, p) => {
            const rulesChannel = p.rulesChannelId ? ch(msg.guild, p.rulesChannelId) : null;
            const verifyRole = p.roleId ? resolveRole(msg, p.roleId) : null;

            if (!rulesChannel) return `⚠️ يجب تحديد قناة القوانين (rulesChannelId)`;

            const verifContainer = new ContainerBuilder()
                .setAccentColor(0x00ff88)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `## ✅ نظام التحقق\n` +
                        `> اضغط على الزر أدناه للتحقق ودخول السيرفر 🚀\n` +
                        `-# بعد التحقق ستحصل على صلاحية مشاهدة باقي القنوات`
                    )
                );

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('verify_me')
                    .setLabel('✅ تحقق')
                    .setStyle(ButtonStyle.Success)
            );

            await rulesChannel.send({ components: [verifContainer, row], flags: MessageFlags.IsComponentsV2 });
            return `✅ **تم إعداد نظام التحقق!**\n> القناة: ${rulesChannel}\n> الرتبة: ${verifyRole?.name || 'الكل'}`;
        },

        create_welcome_channel: async (msg, p) => {
            const c = await msg.guild.channels.create({
                name: '🎉-ترحيب',
                type: ChannelType.GuildText,
                topic: 'مرحباً بك في السيرفر! 🎉'
            });
            const welContainer = new ContainerBuilder()
                .setAccentColor(0xff6b00)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `## 🎉 مرحباً بك في ${msg.guild.name}!\n` +
                        `> نحن سعداء بانضمامك إلينا 🚀\n` +
                        `> اقرأ القوانين واستمتع بوقتك معنا ✨\n\n` +
                        `-# ${msg.guild.memberCount} أعضاء • سيرفر ألعاب كوميونيتي`
                    )
                );
            await c.send({ components: [welContainer], flags: MessageFlags.IsComponentsV2 });
            return `🎉 **تم إنشاء قناة الترحيب!**\n> القناة: ${c}`;
        },

        setup_boost_rewards: async (msg, p) => {
            const boostChannel = p.channelId ? ch(msg.guild, p.channelId) : null;
            const boostRole = p.roleId ? resolveRole(msg, p.roleId) : null;

            const boostContainer = new ContainerBuilder()
                .setAccentColor(0xff73fa)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `## 🚀 Boost Rewards ✨\n` +
                        `> **🎁 مكافآت البوست:**\n` +
                        `> • 🎨 رتبة حصرية ملونة\n` +
                        `> • 🔊 قناة صوتية خاصة\n` +
                        `> • 👑 شارة المميزين\n` +
                        `> • 📢 منشن في الإعلانات\n\n` +
                        `-# ادعم السيرفر ببريستيج وخذ مميزاتك 🏆`
                    )
                );

            const targetCh = boostChannel || msg.channel;
            await targetCh.send({ components: [boostContainer], flags: MessageFlags.IsComponentsV2 });
            return `🚀 **تم إعداد نظام مكافآت البوست!**\n> ${boostRole ? `الرتبة: ${boostRole.name}` : ''}`;
        },

        create_stats_channels: async (msg, p) => {
            const statsCat = await msg.guild.channels.create({
                name: '📊 الإحصائيات',
                type: ChannelType.GuildCategory,
            });
            const totalMembers = msg.guild.memberCount;
            const botCount = msg.guild.members.cache.filter(m => m.user.bot).length;

            const voiceChannels = [
                { name: `👥 الأعضاء: ${totalMembers}`, type: ChannelType.GuildVoice },
                { name: `🤖 البوتات: ${botCount}`, type: ChannelType.GuildVoice },
                { name: `🔊 الصوت: 0`, type: ChannelType.GuildVoice },
            ];

            for (const vc of voiceChannels) {
                await msg.guild.channels.create({
                    name: vc.name,
                    type: vc.type,
                    parent: statsCat.id,
                    permissionOverwrites: [
                        { id: msg.guild.roles.everyone.id, deny: [PermissionFlagsBits.Connect] }
                    ]
                }).catch(() => {});
            }

            return `📊 **تم إنشاء قنوات الإحصائيات!**\n> 👥 الأعضاء: ${totalMembers}\n> 🤖 البوتات: ${botCount}`;
        },

        create_announcement_channel: async (msg, p) => {
            const c = await msg.guild.channels.create({
                name: p.name || '📢-الإعلانات',
                type: ChannelType.GuildText,
            });
            await c.send({
                content: `📢 **قناة الإعلانات الرسمية**\n> هنا كل جديد السيرفر والعروض 🚀`
            });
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
            const c = await msg.guild.channels.create({
                name: '🎉-الهدايا',
                type: ChannelType.GuildText,
                topic: '🎊 هدايا وجوائز حصرية!'
            });
            return `🎉 **تم إنشاء قناة الهدايا!**\n> القناة: ${c}`;
        },

    };
}

module.exports = { buildActions, getMusicQueue, welcomeConfigs, autoRoleConfigs, initTimers, initGiveaways, handleGiveawayReaction };
