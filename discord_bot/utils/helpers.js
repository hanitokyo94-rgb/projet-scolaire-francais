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
// ─── Discord Resolvers ────────────────────────────────────────

// Normalize a channel/role name so decorated ("zakhrafa") names match plain
// queries. NFKD folds fancy unicode fonts (e.g. 𝓰𝓮𝓷𝓮𝓻𝓪𝓵 → general) and
// fullwidth chars; we then drop everything that isn't a letter or digit
// (separators like ・「」【】, emojis, dashes, spaces). Arabic letters are kept.
function normalizeName(str) {
    return String(str || '')
        .normalize('NFKD')
        .toLowerCase()
        .replace(/[̀-ͯ]/g, '')        // strip combining diacritics
        .replace(/[^\p{L}\p{N}]/gu, '');         // keep only letters/digits
}

// Resolve a channel by id, mention, exact name, or normalized (decoration-
// insensitive) name. Works for every channel type (text, voice, category…).
// Optional typeFilter narrows to a specific ChannelType.
function findChannel(g, id, typeFilter = null) {
    if (!g || !id) return undefined;
    let cache = g.channels?.cache;
    if (!cache) return undefined;
    if (typeFilter != null) cache = cache.filter(c => c.type === typeFilter);

    const raw = String(id).trim();
    // 1. exact id
    const byId = cache.get(raw);
    if (byId) return byId;
    // 2. mention <#id>
    const mentionId = raw.replace(/[<#>]/g, '');
    if (mentionId !== raw) {
        const m = cache.get(mentionId);
        if (m) return m;
    }
    // 3. exact name (with/without leading #)
    const plain = raw.replace(/^#/, '');
    const exact = cache.find(c => c.name === plain || c.name === raw);
    if (exact) return exact;
    // 4. normalized name — exact, then contains (decoration-insensitive)
    const norm = normalizeName(plain);
    if (!norm) return undefined;
    return cache.find(c => normalizeName(c.name) === norm)
        || cache.find(c => normalizeName(c.name).includes(norm));
}

const ch = (g, id, typeFilter = null) => findChannel(g, id, typeFilter);
const ro = (g, id) => g?.roles?.cache?.find(r => r.id === id || r.name === id);
const mem = async (g, id) => {
    if (!id || !g) return null;
    const raw = String(id).trim().replace(/^["'`]|["'`]$/g, '').trim();
    const cleanId = raw.replace(/[<@!>\s]/g, '');

    // 1. Direct ID fetch if it's a snowflake
    if (/^\d{17,20}$/.test(cleanId)) {
        try {
            const byId = await g.members.fetch(cleanId);
            if (byId) return byId;
        } catch {}
    }

    // 2. Search in current memory cache
    const searchStr = raw.replace(/^@/, '').toLowerCase().trim();
    const normSearch = normalizeName(searchStr);

    let found = g.members.cache.find(m => 
        m.user.id === cleanId ||
        m.user.username.toLowerCase() === searchStr ||
        m.user.tag?.toLowerCase() === searchStr ||
        m.displayName?.toLowerCase() === searchStr ||
        m.user.globalName?.toLowerCase() === searchStr
    );
    if (found) return found;

    if (normSearch) {
        found = g.members.cache.find(m =>
            normalizeName(m.displayName) === normSearch ||
            normalizeName(m.user.username) === normSearch ||
            normalizeName(m.user.globalName) === normSearch
        );
        if (found) return found;
    }

    // 3. Query Discord API for matching members
    try {
        const fetched = await g.members.fetch({ query: searchStr || raw, limit: 10 });
        if (fetched && fetched.size > 0) {
            const exact = fetched.find(m => 
                m.user.username.toLowerCase() === searchStr ||
                m.displayName?.toLowerCase() === searchStr ||
                m.user.globalName?.toLowerCase() === searchStr
            );
            if (exact) return exact;
            if (normSearch) {
                const normMatch = fetched.find(m =>
                    normalizeName(m.displayName) === normSearch ||
                    normalizeName(m.user.username) === normSearch
                );
                if (normMatch) return normMatch;
            }
            return fetched.first();
        }
    } catch {}

    return null;
};

function resolveChannel(msg, id) {
    if (!id) return msg.channel;
    return findChannel(msg.guild, id) || msg.channel;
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
    ch, ro, mem, findChannel, normalizeName,
    resolveChannel, resolveRole, isRoleManageable, isMemberManageable,
    canRequesterManage, canRequesterManageRole, PERMS, buildPermObj
};
