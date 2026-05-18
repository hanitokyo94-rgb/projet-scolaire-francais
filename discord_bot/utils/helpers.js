const fs   = require('fs');
const path = require('path');
const axios = require('axios');

const { PermissionFlagsBits, ChannelType } = require('discord.js');

// ─── Spotify ──────────────────────────────────────────────────
const SPOTIFY_CLIENT_ID     = process.env.SPOTIFY_CLIENT_ID || '';
const SPOTIFY_CLIENT_SECRET = process.env.SPOTIFY_CLIENT_SECRET || '';
let _spotifyToken  = null;
let _spotifyExpiry = 0;

async function getSpotifyToken() {
    if (_spotifyToken && Date.now() < _spotifyExpiry) return _spotifyToken;
    try {
        const res = await axios.post('https://accounts.spotify.com/api/token',
            'grant_type=client_credentials',
            {
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'Authorization': 'Basic ' + Buffer.from(SPOTIFY_CLIENT_ID + ':' + SPOTIFY_CLIENT_SECRET).toString('base64')
                }
            }
        );
        _spotifyToken = res.data.access_token;
        _spotifyExpiry = Date.now() + (res.data.expires_in - 60) * 1000;
        return _spotifyToken;
    } catch (e) {
        console.error('[Spotify] Token error:', e.message);
        return null;
    }
}

async function resolveSpotifyUrl(url) {
    const token = await getSpotifyToken();
    if (!token) return [];
    const headers = { Authorization: `Bearer ${token}` };

    try {
        if (url.includes('/track/')) {
            const id = url.split('/track/')[1]?.split('?')[0];
            if (!id) return [];
            const res = await axios.get(`https://api.spotify.com/v1/tracks/${id}`, { headers });
            return [{ title: `${res.data.name} ${res.data.artists.map(a => a.name).join(' ')}`, durationSec: Math.floor(res.data.duration_ms / 1000) }];
        } else if (url.includes('/album/')) {
            const id = url.split('/album/')[1]?.split('?')[0];
            if (!id) return [];
            const res = await axios.get(`https://api.spotify.com/v1/albums/${id}/tracks`, { headers });
            return (res.data.items || []).map(t => ({
                title: `${t.name} ${t.artists.map(a => a.name).join(' ')}`,
                durationSec: Math.floor((t.duration_ms || 0) / 1000)
            }));
        } else if (url.includes('/playlist/')) {
            const id = url.split('/playlist/')[1]?.split('?')[0];
            if (!id) return [];
            const res = await axios.get(`https://api.spotify.com/v1/playlists/${id}/tracks`, { headers });
            return (res.data.items || []).map(item => ({
                title: `${item.track.name} ${item.track.artists.map(a => a.name).join(' ')}`,
                durationSec: Math.floor((item.track.duration_ms || 0) / 1000)
            }));
        }
    } catch (e) { console.error('[Spotify] resolve error:', e.message); }
    return [];
}

// ─── YouTube Search ───────────────────────────────────────────
async function searchYoutube(title) {
    try {
        const playdl = require('play-dl');
        const results = await playdl.search(title, { limit: 1 });
        if (results && results.length > 0) {
            return { url: results[0].url, title: results[0].title, durationSec: results[0].durationInSec };
        }
    } catch {}
    try {
        const ytSearch = require('yt-search');
        const r = await ytSearch(title);
        const v = r.videos?.[0];
        if (v) return { url: v.url, title: v.title, durationSec: v.duration.seconds };
    } catch {}
    return null;
}

// ─── Music Queue (Legacy) ─────────────────────────────────────
const musicQueues = new Map();

function getMusicQueue(guildId) {
    if (!musicQueues.has(guildId)) {
        musicQueues.set(guildId, { tracks: [], current: null, loop: false, volume: 100, connection: null, isPlaying: false });
    }
    return musicQueues.get(guildId);
}

async function playNextTrack(guildId, channel) {
    const q = getMusicQueue(guildId);
    if (!q || !channel) return;

    if (q.tracks.length === 0) {
        if (q.connection) {
            try { q.connection.destroy(); } catch {}
        }
        q.isPlaying = false;
        q.current = null;
        return;
    }

    const track = q.tracks.shift();
    q.current = track;

    try {
        const { createAudioPlayer, createAudioResource, AudioPlayerStatus, StreamType, entersState } = require('@discordjs/voice');
        let resource;

        const ytdl = require('@distube/ytdl-core');
        const stream = ytdl(track.url, { filter: 'audioonly', quality: 'lowestaudio' });
        resource = createAudioResource(stream, { inputType: StreamType.Arbitrary });

        if (!q.player) {
            q.player = createAudioPlayer();
            q.connection.subscribe(q.player);
        }

        q.player.play(resource);
        q.isPlaying = true;

        q.player.once(AudioPlayerStatus.Idle, () => {
            playNextTrack(guildId, channel);
        });

        q.player.on('error', () => {
            playNextTrack(guildId, channel);
        });

        if (channel) {
            channel.send(`🎵 **جاري التشغيل:** ${track.title}`).catch(() => {});
        }
    } catch (e) {
        console.error('[Music] playNextTrack error:', e.message);
        playNextTrack(guildId, channel);
    }
}

// ─── Discord Resolvers ────────────────────────────────────────
const ch = (g, id) => g?.channels?.cache?.find(c => c.id === id || c.name === id);
const ro = (g, id) => g?.roles?.cache?.find(r => r.id === id || r.name === id);
const mem = async (g, id) => { try { return await g.members.fetch(id); } catch { return null; } };

function resolveChannel(msg, id) {
    if (!id) return msg.channel;
    const byId = msg.guild.channels.cache.get(id);
    if (byId) return byId;
    const byName = msg.guild.channels.cache.find(c => c.name === id);
    if (byName) return byName;
    const mention = id.replace(/[<#>\s]/g, '');
    return msg.guild.channels.cache.get(mention) || msg.channel;
}

function resolveRole(msg, id) {
    if (!id) return msg.guild.roles.everyone;
    const byId = msg.guild.roles.cache.get(id);
    if (byId) return byId;
    const byName = msg.guild.roles.cache.find(r => r.name === id);
    if (byName) return byName;
    const mention = id.replace(/[<@&\s]/g, '');
    return msg.guild.roles.cache.get(mention) || msg.guild.roles.everyone;
}

function isRoleManageable(guild, role) {
    return role && guild.members.me.roles.highest.position > role.position && !role.managed;
}

async function isMemberManageable(guild, member) {
    if (!member) return false;
    try {
        const guildOwner = await guild.fetchOwner();
        if (member.id === guildOwner.id) return false;
    } catch {}
    return guild.members.me.roles.highest.position > member.roles.highest.position;
}

function canRequesterManage(guild, requester, target) {
    if (!requester || !target) return false;
    if (requester.id === guild.ownerId) return true;
    return requester.roles.highest.position > target.roles.highest.position;
}

function canRequesterManageRole(guild, requester, role) {
    if (!requester || !role) return false;
    if (requester.id === guild.ownerId) return true;
    return requester.roles.highest.position > role.position;
}

// ─── Permissions ──────────────────────────────────────────────
const PERMS = {
    'ViewChannel':                 PermissionFlagsBits.ViewChannel,
    'SendMessages':                PermissionFlagsBits.SendMessages,
    'SendTTSMessages':             PermissionFlagsBits.SendTTSMessages,
    'ManageMessages':              PermissionFlagsBits.ManageMessages,
    'EmbedLinks':                  PermissionFlagsBits.EmbedLinks,
    'AttachFiles':                 PermissionFlagsBits.AttachFiles,
    'ReadMessageHistory':          PermissionFlagsBits.ReadMessageHistory,
    'MentionEveryone':             PermissionFlagsBits.MentionEveryone,
    'UseExternalEmojis':           PermissionFlagsBits.UseExternalEmojis,
    'AddReactions':                PermissionFlagsBits.AddReactions,
    'Connect':                     PermissionFlagsBits.Connect,
    'Speak':                       PermissionFlagsBits.Speak,
    'MuteMembers':                 PermissionFlagsBits.MuteMembers,
    'DeafenMembers':               PermissionFlagsBits.DeafenMembers,
    'MoveMembers':                 PermissionFlagsBits.MoveMembers,
    'UseVAD':                      PermissionFlagsBits.UseVAD,
    'PrioritySpeaker':             PermissionFlagsBits.PrioritySpeaker,
    'Stream':                      PermissionFlagsBits.Stream,
    'CreateInstantInvite':         PermissionFlagsBits.CreateInstantInvite,
    'ChangeNickname':              PermissionFlagsBits.ChangeNickname,
    'ManageNicknames':             PermissionFlagsBits.ManageNicknames,
    'KickMembers':                 PermissionFlagsBits.KickMembers,
    'BanMembers':                  PermissionFlagsBits.BanMembers,
    'Administrator':               PermissionFlagsBits.Administrator,
    'ManageChannels':              PermissionFlagsBits.ManageChannels,
    'ManageGuild':                 PermissionFlagsBits.ManageGuild,
    'ManageWebhooks':              PermissionFlagsBits.ManageWebhooks,
    'ManageEmojisAndStickers':     PermissionFlagsBits.ManageEmojisAndStickers,
    'ManageRoles':                 PermissionFlagsBits.ManageRoles,
    'ModerateMembers':             PermissionFlagsBits.ModerateMembers,
    'SendMessagesInThreads':       PermissionFlagsBits.SendMessagesInThreads,
    'CreatePublicThreads':         PermissionFlagsBits.CreatePublicThreads,
    'CreatePrivateThreads':        PermissionFlagsBits.CreatePrivateThreads,
    'ManageThreads':               PermissionFlagsBits.ManageThreads,
    'UseExternalStickers':         PermissionFlagsBits.UseExternalStickers,
    'UseApplicationCommands':      PermissionFlagsBits.UseApplicationCommands,
    'RequestToSpeak':              PermissionFlagsBits.RequestToSpeak,
    'UseEmbeddedActivities':       PermissionFlagsBits.UseEmbeddedActivities,
    'ViewGuildInsights':           PermissionFlagsBits.ViewGuildInsights,
};

function buildPermObj(str, val) {
    if (!str) return {};
    const perms = {};
    str.split('|').forEach(p => {
        const key = p.trim();
        if (PERMS[key] !== undefined) perms[PERMS[key]] = val;
    });
    return perms;
}

module.exports = {
    getSpotifyToken, resolveSpotifyUrl, searchYoutube,
    getMusicQueue, playNextTrack, ch, ro, mem,
    resolveChannel, resolveRole, isRoleManageable, isMemberManageable,
    canRequesterManage, canRequesterManageRole, PERMS, buildPermObj
};
