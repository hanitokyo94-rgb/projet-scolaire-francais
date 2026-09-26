/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  FLYT — GLOBAL Level System (user levels, separate from server levels)
 * ═══════════════════════════════════════════════════════════════════════════
 *  A per-USER level that follows the account across ALL servers — completely
 *  independent from the per-guild level system (level/index.js + the
 *  dashboard's Serverlevel page), which keeps working untouched.
 *
 *    • Text XP   — monitored messages with strict anti-spam / anti-cheat:
 *                  - 60s cooldown between grants (spam gets nothing)
 *                  - minimum real content length (links/mentions/emoji-only
 *                    and very short messages are ignored)
 *                  - exact repeated content is ignored (copy-paste farming)
 *                  - bot messages, DMs and command invocations are ignored
 *    • Voice XP  — granted on a 60s tick while in a voice channel that has
 *                  at least 2 non-bot humans (no solo/AFK farming), and the
 *                  guild's AFK channel never grants XP
 *    • Cap       — MAX level 100; XP stops accumulating at the cap
 *    • Storage   — the SAME postgres `levels` table the guild system uses,
 *                  under the reserved pseudo-guild "__global__" — via the
 *                  shared levelRepo (CLOUD_ONLY → postgres). NO JSON files.
 *
 *  The /profile card reads this system for its LEVEL / RANK / XP figures.
 * ═══════════════════════════════════════════════════════════════════════════
 */
const { getRepos } = require('../services/db');

// Reserved pseudo-guild id that can never collide with a real Discord snowflake
const GLOBAL_GUILD_ID = '__global__';
const MAX_LEVEL = 100;

// ─── XP curve (same Mee6 shape as the guild system) ──────────────────────────
function xpForLevel(level) {
    return 5 * level * level + 50 * level + 100;
}
function totalXpForLevel(level) {
    let total = 0;
    for (let i = 0; i < level; i++) total += xpForLevel(i);
    return total;
}
/** Level from TOTAL accumulated XP — hard-capped at MAX_LEVEL. */
function getLevelFromXp(xp) {
    let level = 0;
    let rest = Number(xp) || 0;
    while (level < MAX_LEVEL && rest >= xpForLevel(level)) {
        rest -= xpForLevel(level);
        level++;
    }
    return level;
}

// ─── XP grant ranges per qualifying event ────────────────────────────────────
const TEXT_XP  = { min: 10, max: 25 };   // per qualifying message (60s cooldown)
const VOICE_XP = { min: 5,  max: 12 };   // per minute in voice
const TEXT_COOLDOWN_MS = 60_000;

// ─── User data (postgres via the shared levelRepo) ───────────────────────────
async function getUserData(userId) {
    const repos = getRepos();
    const row = await repos.levelRepo.getByUserId(GLOBAL_GUILD_ID, userId);
    const def = { xp: 0, textXp: 0, voiceXp: 0, lastTextMsg: 0 };
    const user = row ? { ...def, ...row } : { ...def };
    // keep the combined figure consistent for legacy/partial rows
    if (!user.xp) user.xp = (Number(user.textXp) || 0) + (Number(user.voiceXp) || 0);
    return { user };
}

async function saveUserData(userId, user) {
    const repos = getRepos();
    await repos.levelRepo.save(GLOBAL_GUILD_ID, userId, {
        xp: Number(user.xp) || 0,
        level: getLevelFromXp(user.xp), // the global level (0-100), stored authoritatively
        textXp: Number(user.textXp) || 0,
        voiceXp: Number(user.voiceXp) || 0,
        lastTextMsg: Number(user.lastTextMsg) || 0,
        lastMessageAt: new Date().toISOString(),
    });
}

/** Add XP of one kind — no-op once the user reached MAX_LEVEL (hard cap). */
function applyGain(user, kind, amount) {
    const before = getLevelFromXp(user.xp);
    if (before >= MAX_LEVEL) return { capped: true, levelUp: false, level: before };
    user.xp = (Number(user.xp) || 0) + amount;
    if (kind === 'text')  user.textXp  = (Number(user.textXp)  || 0) + amount;
    if (kind === 'voice') user.voiceXp = (Number(user.voiceXp) || 0) + amount;
    const after = getLevelFromXp(user.xp);
    return { capped: false, levelUp: after > before, level: after };
}

// ─── Global leaderboard / rank ───────────────────────────────────────────────
async function getGlobalLeaderboard() {
    const repos = getRepos();
    const all = (await repos.levelRepo.getByGuildId(GLOBAL_GUILD_ID)) || {};
    return Object.entries(all)
        .map(([uid, d]) => ({
            uid,
            xp: Number(d && (d.xp ?? ((d.textXp || 0) + (d.voiceXp || 0)))) || 0,
        }))
        .filter((u) => u.xp > 0)
        .sort((a, b) => b.xp - a.xp);
}

/** 1-based global rank of a user (null when they have no XP yet). */
async function getGlobalRank(userId) {
    const ranking = await getGlobalLeaderboard();
    const idx = ranking.findIndex((u) => u.uid === String(userId));
    return idx >= 0 ? idx + 1 : null;
}

// ─── Anti-spam state (memory-only; resets on restart harmlessly) ─────────────
// userId → { at, content } of the LAST XP-granting message
const lastGrant = new Map();

/** Strip links / mentions / emoji / punctuation → the "real" typed content. */
function normalizeContent(content) {
    return String(content || '')
        .replace(/https?:\/\/\S+/gi, ' ')
        .replace(/<@!?\d{15,21}>/g, ' ')
        .replace(/<#\d{15,21}>/g, ' ')
        .replace(/<@&\d{15,21}>/g, ' ')
        .replace(/<a?:\w+:\d+>/g, ' ')
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim()
        .replace(/\s+/g, ' ')
        .toLowerCase();
}

/** Command-looking messages (slash-style symbols or the guild prefix) never grant XP. */
async function looksLikeCommand(content, guildId) {
    const c = String(content || '').trim();
    if (/^[\/!.?\\]/.test(c)) return true;
    try {
        const commands = require('../commands');
        if (guildId && typeof commands.getGuildPrefix === 'function') {
            const prefix = await commands.getGuildPrefix(guildId);
            if (prefix && c.startsWith(prefix)) return true;
        }
    } catch { /* commands module not ready — the symbol check above is enough */ }
    return false;
}

// ─── Text XP ─────────────────────────────────────────────────────────────────
async function handleTextXp(message) {
    if (!message.guild || message.author?.bot) return;
    const userId = message.author.id;

    const { user } = await getUserData(userId);
    const now = Date.now();

    // 1) cooldown — the hard anti-spam wall
    if (now - (Number(user.lastTextMsg) || 0) < TEXT_COOLDOWN_MS) return;

    // 2) content quality gates
    const norm = normalizeContent(message.content);
    if (norm.length < 2) return;                                  // links/mentions/emoji-only spam
    if (norm.length > 1000) return;                               // copypasta walls
    const prev = lastGrant.get(userId);
    if (prev && prev.content === norm) return;                    // repeated content farming
    if (await looksLikeCommand(message.content, message.guild.id)) return;

    // commit the cooldown BEFORE granting (race-safe enough for XP)
    user.lastTextMsg = now;
    lastGrant.set(userId, { at: now, content: norm });
    if (lastGrant.size > 5000) lastGrant.clear();

    const gain = Math.floor(Math.random() * (TEXT_XP.max - TEXT_XP.min + 1)) + TEXT_XP.min;
    const res = applyGain(user, 'text', gain);
    await saveUserData(userId, user);
    // one compact line per grant — makes the system observable ("is it working?")
    console.log(`[GlobalLevel] +${gain} XP (text) -> ${userId} · LVL ${res.level} · total ${user.xp} XP`);
    // Level-ups are silent for the GLOBAL system (no per-guild announcement
    // exists for it) — the card, /rank-style surfaces and rank reflect it live.
}

// ─── Voice XP ────────────────────────────────────────────────────────────────
// userId → { guildId, channelId }
const voiceTracker = new Map();

function handleVoiceStateUpdate(oldState, newState) {
    const userId = newState.id;
    if (newState.member?.user?.bot) return;

    const joined   = newState.channelId && !oldState.channelId;
    const left     = !newState.channelId && oldState.channelId;
    const switched = newState.channelId && oldState.channelId && newState.channelId !== oldState.channelId;

    if (joined || switched) {
        voiceTracker.set(userId, { guildId: newState.guild.id, channelId: newState.channelId });
    }
    if ((left || switched) && !joined) voiceTracker.delete(userId);
}

async function tickVoiceXp(client) {
    if (!voiceTracker.size) return;
    for (const [userId, info] of voiceTracker.entries()) {
        try {
            const guild = client.guilds.cache.get(info.guildId);
            if (!guild) { voiceTracker.delete(userId); continue; }
            const channel = guild.channels.cache.get(info.channelId);
            if (!channel) { voiceTracker.delete(userId); continue; }

            // AFK channel never grants XP (anti-cheat)
            if (guild.afkChannelId && channel.id === guild.afkChannelId) continue;

            // need at least 2 non-bot humans in the channel (no solo farming)
            const humans = channel.members.filter((m) => !m.user?.bot);
            if (humans.size < 2) continue;
            if (!humans.has(userId)) { voiceTracker.delete(userId); continue; }

            const { user } = await getUserData(userId);
            if (getLevelFromXp(user.xp) >= MAX_LEVEL) continue;      // capped — skip the write entirely

            const gain = Math.floor(Math.random() * (VOICE_XP.max - VOICE_XP.min + 1)) + VOICE_XP.min;
            applyGain(user, 'voice', gain);
            await saveUserData(userId, user);
            console.log(`[GlobalLevel] +${gain} XP (voice) -> ${userId} · total ${user.xp} XP`);
        } catch (e) {
            // one user failing must never kill the tick
            console.error('[GlobalLevel] voice tick error:', e.message);
        }
    }
}

// ─── Voice tracker seeding ───────────────────────────────────────────────
// After a restart the tracker is empty, so users already sitting in voice
// channels earned NO voice XP until they hopped channels. Seed it from the
// current voice states at boot (same anti-cheat rules as the tick apply).
function seedVoiceTracker(client) {
    try {
        let seeded = 0;
        for (const guild of client.guilds.cache.values()) {
            for (const ch of guild.channels.cache.values()) {
                if (!ch || ch.type !== 2 /* GuildVoice */) continue;
                const humans = ch.members ? ch.members.filter((m) => !m.user?.bot) : null;
                if (!humans || humans.size < 2) continue;              // same solo-farming rule
                if (guild.afkChannelId && ch.id === guild.afkChannelId) continue;
                for (const m of humans.values()) {
                    voiceTracker.set(m.id, { guildId: guild.id, channelId: ch.id });
                    seeded++;
                }
            }
        }
        if (seeded) console.log(`[GlobalLevel] 🎙️ voice tracker seeded with ${seeded} user(s) already in voice`);
    } catch (e) { console.error('[GlobalLevel] seed error:', e.message); }
}

// ─── Init ────────────────────────────────────────────────────────────────────
function init(client) {
    client.on('messageCreate', (msg) => {
        handleTextXp(msg).catch((e) => console.error('[GlobalLevel] textXp error:', e.message));
    });

    client.on('voiceStateUpdate', (oldState, newState) => {
        try { handleVoiceStateUpdate(oldState, newState); } catch { /* never break the flow */ }
    });

    // seed users already in voice, then re-seed once caches settle
    setTimeout(() => seedVoiceTracker(client), 15_000);
    setTimeout(() => seedVoiceTracker(client), 60_000);

    setInterval(() => {
        tickVoiceXp(client).catch((e) => console.error('[GlobalLevel] voiceXp tick error:', e.message));
    }, 60_000);

    console.log('[GlobalLevel] ✅ Global level system initialized (max level ' + MAX_LEVEL + ')');
}

module.exports = {
    init,
    seedVoiceTracker,
    GLOBAL_GUILD_ID,
    MAX_LEVEL,
    xpForLevel,
    totalXpForLevel,
    getLevelFromXp,
    getUserData,
    saveUserData,
    applyGain,
    getGlobalLeaderboard,
    getGlobalRank,
    handleTextXp,
};
