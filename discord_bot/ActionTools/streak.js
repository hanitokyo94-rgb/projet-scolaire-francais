/**
 * Streak System — ActionTool (REAL engine)
 * نظام السلسلة اليومية: يتتبع نشاط الأعضاء (رسائل / صوت / تفاعلات / حضور)،
 * يزيد السلسلة اليومية، يحرق تجميدات عند الغياب، يمنح النقاط وأدوار الإنجازات،
 * وينشر قائمة الصدارة. يقرأ إعدادات الداشبورد من نفس المصدر
 * (jsonDocumentRepo namespace "streak_settings") ويخزن بيانات الأعضاء في
 * "streak_data" — نفس سلوك ColorRoles/Suggestions.
 */

const { getRepos } = require('../services/db');

const SETTINGS_NS = 'streak_settings';
const DATA_NS = 'streak_data';

const settingsCache = new Map(); // guildId → { settings, at }
const SETTINGS_TTL = 60_000;

function todayKey(d = new Date()) {
    return d.toISOString().slice(0, 10);
}
function yesterdayKey() {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - 1);
    return todayKey(d);
}

async function loadSettings(guildId) {
    const cached = settingsCache.get(guildId);
    if (cached && Date.now() - cached.at < SETTINGS_TTL) return cached.settings;
    try {
        const repos = getRepos();
        const settings = await repos.jsonDocumentRepo.getOrDefault(SETTINGS_NS, guildId, {});
        settingsCache.set(guildId, { settings, at: Date.now() });
        return settings;
    } catch (e) {
        console.error('[Streak] loadSettings error:', e.message);
        return null;
    }
}

/** Dashboard just saved settings — drop the cache (IPC hook). */
function invalidate(guildId) {
    if (guildId) settingsCache.delete(guildId);
    else settingsCache.clear();
}

async function loadGuildData(guildId) {
    try {
        const repos = getRepos();
        return (await repos.jsonDocumentRepo.getOrDefault(DATA_NS, guildId, {})) || {};
    } catch (e) {
        console.error('[Streak] loadData error:', e.message);
        return {};
    }
}

async function saveGuildData(guildId, data) {
    try {
        const repos = getRepos();
        await repos.jsonDocumentRepo.save(DATA_NS, guildId, data);
    } catch (e) {
        console.error('[Streak] saveData error:', e.message);
    }
}

function isExcluded(settings, member, channelId) {
    if (!member) return true;
    if (settings.qualification?.excludedChannels?.includes(channelId)) return true;
    const excludedRoles = settings.qualification?.excludedRoles || [];
    if (excludedRoles.length && member.roles?.cache?.some((r) => excludedRoles.includes(r.id))) return true;
    return false;
}

/** Does this message content qualify as an active-day signal per settings? */
function qualifiesContent(ad, content) {
    if (!ad?.message) return false;
    const text = (content || '').trim();
    if (ad.lengthUnit === 'characters') {
        return text.length >= ad.minLength;
    }
    return text.split(/\s+/).filter(Boolean).length >= ad.minLength;
}

/** Record one activity event for the user. Returns true if it counted. */
async function recordActivity(guild, user, kind, messageContent = null) {
    const settings = await loadSettings(guild.id);
    if (!settings?.enabled) return false;
    if (user?.bot && settings.antiFarm?.ignoreBots !== false) return false;

    let member = null;
    try { member = guild.members.cache.get(user.id) || await guild.members.fetch(user.id); } catch { return false; }
    if (isExcluded(settings, member, '')) return false;

    // The activity kind must be enabled as a signal
    const ad = settings.activeDay || {};
    const kindEnabled = {
        message: ad.message, voice: ad.voice, reaction: ad.reaction, presence: ad.presence,
    }[kind];
    if (!kindEnabled) return false;
    if (kind === 'message' && !qualifiesContent(ad, messageContent)) return false;

    const data = await loadGuildData(guild.id);
    const u = data[user.id] || { current: 0, best: 0, lastDay: null, freezes: settings.freezes?.starting || 0, points: 0, milestonesHit: [], msgCount: 0 };

    // Anti-farm: cap counted events per day
    const maxCounted = settings.antiFarm?.maxCountedPerDay ?? 20;
    const today = todayKey();
    if (u.lastDay === today && (u.countedEvents || 0) >= maxCounted) return false;
    u.countedEvents = (u.lastDay === today ? (u.countedEvents || 0) + 1 : 1);
    u.msgCount = (u.msgCount || 0) + 1;

    if (u.lastDay !== today) {
        // First qualifying activity of the day → streak transition
        if (u.lastDay === yesterdayKey()) {
            u.current += 1;
        } else if (u.lastDay === null) {
            u.current = 1;
        } else {
            // Missed ≥ 1 day — consume a freeze if held, otherwise reset
            if ((u.freezes || 0) > 0) {
                u.freezes -= 1;
                u.current += 1; // freeze preserves the streak continuation
            } else {
                const previousStreak = u.current;
                u.current = 1;
                u.milestonesHit = []; // milestones can be re-earned on a fresh run
                if (settings.notifications?.onLoss && previousStreak >= 2) {
                    notify(guild, user, settings, `💔 انكسرت سلسلتك — ابدأ من جديد! السلسلة السابقة: **${previousStreak}** يوم`).catch(() => {});
                }
            }
        }
        u.lastDay = today;
        u.best = Math.max(u.best || 0, u.current);

        // Points for an active day
        const pts = settings.points?.perActiveDay ?? 0;
        if (pts > 0) {
            const isWeekend = [0, 6].includes(new Date().getUTCDay());
            u.points = (u.points || 0) + (isWeekend && settings.points?.doubleWeekends ? pts * 2 : pts);
        }

        // Milestones → roles + notification
        const milestoneDays = settings.milestoneDays || [];
        if (Array.isArray(milestoneDays) && milestoneDays.includes(u.current) && !u.milestonesHit?.includes(u.current)) {
            u.milestonesHit = [...(u.milestonesHit || []), u.current];
            const bonus = settings.points?.bonusPerMilestone || 0;
            if (bonus > 0) u.points = (u.points || 0) + bonus;
            const reward = (settings.milestoneRoles || []).find((m) => m.days === u.current);
            if (reward?.roleId && member) {
                await member.roles.add(reward.roleId, 'Streak — إنجاز جديد').catch(() => {});
            }
            if (settings.notifications?.onMilestone) {
                notify(guild, user, settings, `🏆 مبروك! وصلت لإنجاز **${u.current} يوم** سلسلة متواصلة!`).catch(() => {});
            }
        }
        await saveGuildData(guild.id, data);
        return true;
    }

    // Same-day repeat activity — only anti-farm counting changed; persist at most every 20 events
    if (u.countedEvents % 20 === 0) await saveGuildData(guild.id, data);
    return true;
}

async function notify(guild, user, settings, text) {
    const channelId = settings.notifications?.channelId;
    if (!channelId) return;
    const channel = guild.channels.cache.get(channelId) || await guild.channels.fetch(channelId).catch(() => null);
    if (!channel?.isTextBased()) return;
    const embed = {
        color: 0xF0B232,
        description: `<@${user.id}> ${text}`,
    };
    await channel.send({ embeds: [embed] }).catch(() => {});
}

/** Weekly leaderboard publish (checked hourly; posts when a new week starts). */
let leaderboardTimer = null;
function startLeaderboard(client) {
    if (leaderboardTimer) return;
    leaderboardTimer = setInterval(async () => {
        try {
            const repos = getRepos();
            const all = await repos.jsonDocumentRepo.getByNamespace(SETTINGS_NS).catch(() => ({}));
            for (const [guildId, stored] of Object.entries(all || {})) {
                const settings = stored?.config || stored;
                if (!settings?.enabled) continue;
                const lb = settings.leaderboard || {};
                if (!lb.channelId) continue;
                // Post once per ISO-week (keyed marker in data doc)
                const week = `${new Date().getUTCFullYear()}-W${isoWeek(new Date())}`;
                const data = await loadGuildData(guildId);
                if (data.__lastLeaderboardWeek === week) continue;
                const guild = client.guilds.cache.get(guildId);
                if (!guild) continue;
                const channel = guild.channels.cache.get(lb.channelId) || await guild.channels.fetch(lb.channelId).catch(() => null);
                if (!channel?.isTextBased()) continue;

                const rows = Object.entries(data)
                    .filter(([id, u]) => !id.startsWith('__') && u?.current > 0)
                    .sort(([, a], [, b]) => (b.current || 0) - (a.current || 0))
                    .slice(0, 10);
                if (!rows.length) continue;

                const lines = rows.map(([id, u], i) => {
                    const parts = [`**${i + 1}.** <@${id}>`];
                    if (lb.showStreak !== false) parts.push(`🔥 ${u.current} يوم`);
                    if (lb.showPoints) parts.push(`⭐ ${u.points || 0}`);
                    return parts.join(' — ');
                }).join('\n');

                const embed = {
                    color: 0xF0B232,
                    title: '🏆 صدارة السلسلة الأسبوعية',
                    description: lines,
                };
                await channel.send({ embeds: [embed] }).catch(() => {});
                data.__lastLeaderboardWeek = week;
                await saveGuildData(guildId, data);
            }
        } catch (e) {
            console.error('[Streak] leaderboard error:', e.message);
        }
    }, 60 * 60_000); // hourly check
    leaderboardTimer.unref?.();
}

function isoWeek(d) {
    const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    const dayNum = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    return Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
}

/** Wire the Discord events. Called once from index.js. */
function setup(client) {
    client.on('messageCreate', async (message) => {
        try {
            if (!message.guild) return;
            const settings = await loadSettings(message.guild.id);
            if (!settings?.enabled) return;
            if (settings.qualification?.excludedChannels?.includes(message.channelId)) return;
            await recordActivity(message.guild, message.author, 'message', message.content || '');
        } catch (e) { console.error('[Streak] message error:', e.message); }
    });

    client.on('voiceStateUpdate', async (oldState, newState) => {
        try {
            if (newState.member?.user?.bot) return;
            // Joining a voice channel (not just switching) counts once
            if (!oldState.channelId && newState.channelId && newState.guild) {
                const settings = await loadSettings(newState.guild.id);
                if (!settings?.enabled || !settings.activeDay?.voice) return;
                // Voice counts only for meaningful sessions (≥ 10 min) — schedule check
                setTimeout(async () => {
                    const fresh = await client.guilds.fetch(newState.guild.id).catch(() => null);
                    const member = await fresh?.members.fetch(newState.id).catch(() => null);
                    if (member?.voice?.channelId === newState.channelId) {
                        await recordActivity(newState.guild, member.user, 'voice').catch(() => {});
                    }
                }, 10 * 60_000).unref?.();
            }
        } catch (e) { console.error('[Streak] voice error:', e.message); }
    });

    client.on('messageReactionAdd', async (reaction, user) => {
        try {
            if (reaction.partial) await reaction.fetch().catch(() => {});
            if (!reaction.message?.guild) return;
            const settings = await loadSettings(reaction.message.guild.id);
            if (!settings?.enabled || !settings.activeDay?.reaction) return;
            await recordActivity(reaction.message.guild, user, 'reaction').catch(() => {});
        } catch (e) { console.error('[Streak] reaction error:', e.message); }
    });
}

module.exports = { setup, startLeaderboard, invalidate, recordActivity };
