/**
 * Streak System — ActionTool (REAL engine, v2)
 * نظام السلسلة اليومية: يتتبع نشاط الأعضاء (رسائل / صوت / تفاعلات / حضور)،
 * يزيد السلسلة اليومية، يحرق تجميدات عند الغياب، يمنح النقاط وأدوار الإنجازات،
 * وينشر قائمة الصدارة + يسحب السحب الأسبوعي.
 *
 * يقرأ إعدادات الداشبورد من (jsonDocumentRepo namespace "streak_settings")
 * ويخزن بيانات الأعضاء في "streak_data" — كل شيء في قاعدة البيانات.
 *
 * v2 fixes:
 *  - CRITICAL: new-user records were silently dropped (|| fallback object was
 *    never written back into the data doc) → streaks could never start. Fixed
 *    with ensureUser() which writes into the doc first.
 *  - Engine now merges stored settings over defaults (mergeStreakSettings).
 *  - excludedChannels now applies to voice/reaction too (real channelId passed).
 *  - Notifications fall back to the guild system channel when none configured.
 *  - presence signal wired (presenceUpdate), edits wired (messageUpdate +
 *    antiFarm.ignoreEdits), lengthUnit "characters" honored.
 *  - decayProtection: a missed week decays the streak % instead of hard reset.
 *  - Milestone roles are removed again when the streak is lost.
 *  - Weekly active-days tracking (qualification badge) + raffle draw.
 *  - Full economy surface for the /streak command (freezes, gifting, recovery,
 *    spendables, vault, squads, shop).
 */

const { getRepos } = require('../services/db');
const { mergeStreakSettings } = require('../../shared/config/streak-defaults');

const SETTINGS_NS = 'streak_settings';
const DATA_NS = 'streak_data';

/** Discord blurple — consistent with the rest of the bot's embeds (no orange). */
const ACCENT = 0x5865F2;

/** The guild's chosen streak icon (unicode emoji or custom emoji tag). */
function brandEmoji(settings) {
    const e = settings?.branding?.emoji;
    return typeof e === 'string' && e.trim() ? e.trim() : '🔥';
}

/** Nicknames can't render custom Discord emojis — only unicode works there. */
function unicodeEmoji(settings) {
    const e = brandEmoji(settings);
    return e.startsWith('<') ? '🔥' : e;
}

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
function daysBetween(dayKey, fromKey) {
    return Math.round((Date.parse(fromKey + 'T00:00:00Z') - Date.parse(dayKey + 'T00:00:00Z')) / 86400000);
}
function isoWeek(d) {
    const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    const dayNum = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    return Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
}
function weekKey(d = new Date()) {
    return `${d.getUTCFullYear()}-W${isoWeek(d)}`;
}

async function loadSettings(guildId) {
    const cached = settingsCache.get(guildId);
    if (cached && Date.now() - cached.at < SETTINGS_TTL) return cached.settings;
    try {
        const repos = getRepos();
        const stored = await repos.jsonDocumentRepo.getOrDefault(SETTINGS_NS, guildId, {});
        const settings = mergeStreakSettings(stored || {});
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
        return true;
    } catch (e) {
        console.error('[Streak] saveData error:', e.message);
        return false;
    }
}

/**
 * CRITICAL FIX: create the user record INSIDE the doc, then return the
 * reference. The old `data[id] || {...}` pattern produced a standalone object
 * whose mutations were never written back — new users could never be created.
 */
function ensureUser(data, userId, settings) {
    if (!data[userId] || typeof data[userId] !== 'object' || Array.isArray(data[userId])) {
        data[userId] = {
            current: 0,
            best: 0,
            lastDay: null,
            freezes: settings?.freezes?.starting || 0,
            points: 0,
            milestonesHit: [],
            msgCount: 0,
            countedEvents: 0,
        };
    }
    const u = data[userId];
    // Backfill fields for any legacy records
    if (!Array.isArray(u.milestonesHit)) u.milestonesHit = [];
    if (typeof u.points !== 'number') u.points = 0;
    if (typeof u.freezes !== 'number') u.freezes = 0;
    if (typeof u.best !== 'number') u.best = 0;
    if (typeof u.current !== 'number') u.current = 0;
    if (typeof u.msgCount !== 'number') u.msgCount = 0;
    return u;
}

function isExcluded(settings, member, channelId) {
    if (!member) return true;
    if (channelId && !isRoomAllowed(settings, channelId)) return true;
    if (channelId && settings.qualification?.excludedChannels?.includes(channelId)) return true;
    const excludedRoles = settings.qualification?.excludedRoles || [];
    if (excludedRoles.length && member.roles?.cache?.some((r) => excludedRoles.includes(r.id))) return true;
    return false;
}

/**
 * Streak rooms gate — `qualification.channels` is an INCLUDE list: when set,
 * only those rooms count (Snapchat-style dedicated streak rooms). Empty list
 * = every room counts (old behaviour).
 */
function isRoomAllowed(settings, channelId) {
    const rooms = settings?.qualification?.channels;
    if (!Array.isArray(rooms) || rooms.length === 0) return true;
    return rooms.includes(String(channelId));
}

/** Does this message content qualify as an active-day signal per settings? */
function qualifiesContent(ad, content) {
    if (!ad?.message) return false;
    const text = (content || '').trim();
    if (!text) return false;
    if (ad.lengthUnit === 'characters' || ad.lengthUnit === 'chars') {
        return text.length >= ad.minLength;
    }
    return text.split(/\s+/).filter(Boolean).length >= ad.minLength;
}

/** Weekly active-days tracking for the qualification badge. */
function trackWeek(u, settings) {
    const wk = weekKey();
    if (!u.weekActive || u.weekActive.week !== wk || !Array.isArray(u.weekActive.days)) {
        u.weekActive = { week: wk, days: [] };
    }
    if (!u.weekActive.days.includes(todayKey())) u.weekActive.days.push(todayKey());
    return u.weekActive.days.length;
}

/** Nickname flair (🔥N) — visualIdentity.showInNickname or bought nicknameFlair. */
async function applyNicknameFlair(guild, member, u, settings, on) {
    try {
        const flairOn = on ?? (settings.visualIdentity?.showInNickname || u.nicknameFlair);
        const icon = unicodeEmoji(settings);
        const esc = icon.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const base = member.displayName.replace(new RegExp(`\\s*${esc}\\d+\\s*$`), '').replace(/\s*🔥\d+\s*$/, '').trim();
        const next = flairOn && u.current > 0 ? `${base} ${icon}${u.current}` : base;
        if (next !== member.displayName && guild.members?.me?.permissions?.has?.('ManageNicknames')) {
            await member.setNickname(next, 'Streak — شارة السلسلة').catch(() => {});
        }
    } catch { /* best effort */ }
}

/** Remove milestone roles that were granted during a streak run. */
async function removeMilestoneRoles(guild, member, settings) {
    try {
        const me = guild.members?.me;
        if (!me?.permissions?.has?.('ManageRoles')) return;
        const ids = (settings.milestoneRoles || []).map((m) => m.roleId).filter(Boolean);
        for (const roleId of ids) {
            if (member.roles.cache.has(roleId)) await member.roles.remove(roleId, 'Streak — انكسرت السلسلة').catch(() => {});
        }
    } catch { /* best effort */ }
}

async function resolveNotifyChannel(guild, settings) {
    const configured = settings.notifications?.channelId;
    if (configured) {
        const ch = guild.channels.cache.get(configured) || await guild.channels.fetch(configured).catch(() => null);
        if (ch?.isTextBased()) return ch;
    }
    // Fallback: system channel so milestones aren't silently swallowed
    const sys = guild.systemChannel || (guild.systemChannelId ? guild.channels.cache.get(guild.systemChannelId) : null);
    if (sys?.isTextBased() && sys.permissionsFor?.(guild.members?.me)?.has?.('SendMessages')) return sys;
    return null;
}

async function notify(guild, user, settings, text) {
    try {
        const channel = await resolveNotifyChannel(guild, settings);
        if (!channel) return;
        const embed = {
            color: ACCENT,
            description: `<@${user.id}> ${text}`,
        };
        await channel.send({ embeds: [embed] }).catch(() => {});
    } catch (e) {
        console.error('[Streak] notify error:', e.message);
    }
}

/** Points with multiplierToken + doubleWeekends support. Returns awarded pts. */
function awardPoints(u, settings) {
    const base = settings.points?.perActiveDay ?? 0;
    if (base <= 0) return 0;
    const isWeekend = [0, 6].includes(new Date().getUTCDay());
    let pts = base;
    if (isWeekend && settings.points?.doubleWeekends) pts *= 2;
    if (u.multiplierUntil && Date.now() < u.multiplierUntil) pts *= 2;
    u.points += pts;
    // monthly points window (for potential monthly views)
    const mk = todayKey().slice(0, 7);
    if (u.monthKey !== mk) { u.monthKey = mk; u.monthPoints = 0; }
    u.monthPoints = (u.monthPoints || 0) + pts;
    return pts;
}

/** Record one activity event for the user. Returns { counted, advanced }. */
async function recordActivity(guild, user, kind, messageContent = null, channelId = null) {
    const settings = await loadSettings(guild.id);
    if (!settings?.enabled) return { counted: false, advanced: false };
    if (user?.bot && settings.antiFarm?.ignoreBots !== false) return { counted: false, advanced: false };

    let member = null;
    try { member = guild.members.cache.get(user.id) || await guild.members.fetch(user.id); } catch { return { counted: false, advanced: false }; }
    if (isExcluded(settings, member, channelId)) return { counted: false, advanced: false };

    // The activity kind must be enabled as a signal
    const ad = settings.activeDay || {};
    const kindEnabled = {
        message: ad.message, voice: ad.voice, reaction: ad.reaction, presence: ad.presence,
    }[kind];
    if (!kindEnabled) return { counted: false, advanced: false };
    if (kind === 'message' && !qualifiesContent(ad, messageContent)) return { counted: false, advanced: false };
    // Presence is not tied to a room — when streak rooms are restricted it can no
    // longer qualify, otherwise the room restriction would be a lie.
    if (kind === 'presence' && Array.isArray(settings.qualification?.channels) && settings.qualification.channels.length) {
        return { counted: false, advanced: false };
    }

    const data = await loadGuildData(guild.id);
    const u = ensureUser(data, user.id, settings); // ← writes into `data` (the fix)

    // Anti-farm: cap counted events per day
    const maxCounted = settings.antiFarm?.maxCountedPerDay ?? 20;
    const today = todayKey();
    if (u.lastDay === today && (u.countedEvents || 0) >= maxCounted) return { counted: false, advanced: false };
    u.countedEvents = (u.lastDay === today ? (u.countedEvents || 0) + 1 : 1);
    u.msgCount = (u.msgCount || 0) + 1;

    let streakAdvanced = false;

    if (u.lastDay !== today) {
        // First qualifying activity of the day → streak transition
        if (u.lastDay === yesterdayKey()) {
            u.current += 1;
        } else if (u.lastDay === null) {
            u.current = 1;
        } else {
            // Missed ≥ 1 day
            const gapDays = daysBetween(u.lastDay, today); // ≥ 2
            if (settings.decayProtection?.enabled && u.current >= 2) {
                // Decay model: lose decayPercentPerWeek instead of hard reset
                const pct = Math.max(0, Math.min(100, settings.decayProtection?.decayPercentPerWeek ?? 5));
                const weeks = Math.max(1, Math.floor(gapDays / 7));
                const decayed = Math.floor(u.current * Math.pow(1 - pct / 100, weeks));
                u.current = Math.max(0, decayed);
                if (u.current > 0) {
                    u.current += 1; // today re-activates the (decayed) streak
                } else {
                    const previousStreak = u.best > 0 ? u.best : 1;
                    u.current = 1;
                    u.milestonesHit = [];
                    u.lostStreak = previousStreak;
                    u.lostAtDay = today;
                }
            } else if ((u.freezes || 0) > 0) {
                u.freezes -= 1;
                u.current += 1; // freeze preserves the streak continuation
            } else {
                const previousStreak = u.current;
                u.current = 1;
                u.milestonesHit = []; // milestones can be re-earned on a fresh run
                u.lostStreak = previousStreak;
                u.lostAtDay = today;
                if (settings.notifications?.onLoss && previousStreak >= 2) {
                    notify(guild, user, settings, `💔 انكسرت سلسلتك — ابدأ من جديد! السلسلة السابقة: **${previousStreak}** يوم`).catch(() => {});
                }
                removeMilestoneRoles(guild, member, settings).catch(() => {});
                applyNicknameFlair(guild, member, u, settings, false).catch(() => {});
            }
        }
        u.lastDay = today;
        u.best = Math.max(u.best || 0, u.current);
        streakAdvanced = true;

        awardPoints(u, settings);
        trackWeek(u, settings);

        // Milestones → roles + bonus + notification + flair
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
                notify(guild, user, settings, `${brandEmoji(settings)} مبروك! وصلت لإنجاز **${u.current} يوم** سلسلة متواصلة!`).catch(() => {});
            }
            applyNicknameFlair(guild, member, u, settings).catch(() => {});
        } else if (u.current > 0) {
            applyNicknameFlair(guild, member, u, settings).catch(() => {});
        }

        await saveGuildData(guild.id, data);

        // Optional per-day advance announcement ("ستريك يتصدر روم الإشعارات")
        if (settings.notifications?.onAdvance) {
            const icon = brandEmoji(settings);
            const advanceText = u.current <= 1
                ? `${icon} بدأ سلسلة جديدة — اليوم 1!`
                : `${icon} كمّل سلسلته إلى **${u.current}** يوم متواصل!`;
            notify(guild, user, settings, advanceText).catch(() => {});
        }
        return { counted: true, advanced: true };
    }

    // Same-day repeat activity — only anti-farm counting changed; persist at most every 20 events
    if (u.countedEvents % 20 === 0) await saveGuildData(guild.id, data);
    return { counted: true, advanced: false };
}

// ─── Command-facing helpers (used by /streak and the AI actions) ─────────────

async function getStreakView(guildId, userId) {
    const [settings, data] = await Promise.all([loadSettings(guildId), loadGuildData(guildId)]);
    const u = data[userId] || null;
    const today = todayKey();
    const wk = weekKey();
    const weekDays = u?.weekActive?.week === wk ? (u.weekActive.days || []).length : 0;
    const qualified = settings.qualification ? weekDays >= settings.qualification.minActiveDaysPerWeek : false;
    const minLen = settings.activeDay?.minLength ?? 5;
    const unit = (settings.activeDay?.lengthUnit === 'characters' || settings.activeDay?.lengthUnit === 'chars') ? 'حرف' : 'كلمات';
    return {
        settings,
        user: u,
        weekDays,
        qualified,
        hint: `الرسائل تحتاج **${minLen} ${unit}** على الأقل لتحتسب • الحد اليومي ${settings.antiFarm?.maxCountedPerDay ?? 20} رسالة`,
        countedToday: u?.lastDay === today ? (u.countedEvents || 0) : 0,
    };
}

async function getLeaderboardRows(guildId, mode = 'current', limit = 10) {
    const data = await loadGuildData(guildId);
    const today = todayKey();
    let rows = Object.entries(data)
        .filter(([id, u]) => !id.startsWith('__') && u && typeof u === 'object')
        .map(([id, u]) => ({
            id,
            current: u.current || 0,
            best: u.best || 0,
            points: u.points || 0,
            monthPoints: u.monthPoints || 0,
            badge: !!u.badge,
            activeToday: u.lastDay === today,
        }));
    if (mode === 'longest') rows.sort((a, b) => b.best - a.best || b.current - a.current);
    else if (mode === 'points') rows.sort((a, b) => b.points - a.points || b.current - a.current);
    else if (mode === 'month') rows.sort((a, b) => b.monthPoints - a.monthPoints || b.current - a.current);
    else if (mode === 'today') {
        rows = rows.filter((r) => r.activeToday);
        rows.sort((a, b) => b.current - a.current || b.points - a.points);
    } else rows.sort((a, b) => b.current - a.current || b.points - a.points);
    return rows.slice(0, limit);
}

/** Buy a streak freeze with points. */
async function buyFreeze(guild, member) {
    const settings = await loadSettings(guild.id);
    const f = settings?.freezes || {};
    if (!f.earnWithPoints) return { ok: false, error: 'شراء التجميدات معطّل من إعدادات السيرفر.' };
    const cost = f.pointsCostPerFreeze ?? 0;
    const data = await loadGuildData(guild.id);
    const u = ensureUser(data, member.id, settings);
    if ((u.freezes || 0) >= (f.maxHeld ?? 5)) return { ok: false, error: `وصلت الحد الأقصى من التجميدات (${f.maxHeld ?? 5}).` };
    if ((u.points || 0) < cost) return { ok: false, error: `نقاطك غير كافية — تحتاج **${cost}** نقطة ولديك **${u.points || 0}**.` };
    u.points -= cost;
    u.freezes += 1;
    const saved = await saveGuildData(guild.id, data);
    return saved ? { ok: true, text: `🧊 تم شراء تجميد! رصيدك: **${u.freezes}** تجميد • بقي **${u.points}** نقطة.` }
        : { ok: false, error: 'تعذر الحفظ، حاول مجدداً.' };
}

/** Gift points to another member. */
async function giftPoints(guild, giverId, targetId, amount) {
    const settings = await loadSettings(guild.id);
    if (!settings?.gifting?.enabled) return { ok: false, error: 'إهداء النقاط معطّل من إعدادات السيرفر.' };
    amount = Math.floor(Number(amount) || 0);
    if (!amount || amount <= 0) return { ok: false, error: 'اكتب مبلغاً صحيحاً أكبر من صفر.' };
    if (giverId === targetId) return { ok: false, error: 'لا يمكنك إهداء نفسك!' };
    const dailyMax = settings.gifting?.dailyMax ?? 0;
    if (dailyMax > 0 && amount > dailyMax) return { ok: false, error: `الحد اليومي للإهداء **${dailyMax}** نقطة.` };
    const data = await loadGuildData(guild.id);
    const giver = ensureUser(data, giverId, settings);
    const receiver = ensureUser(data, targetId, settings);
    // Daily cap accounting (cumulative per giver)
    const today = todayKey();
    if (giver.giftedDay !== today) { giver.giftedDay = today; giver.giftedToday = 0; }
    if (dailyMax > 0 && (giver.giftedToday || 0) + amount > dailyMax) {
        return { ok: false, error: `تجاوزت حد الإهداء اليومي (**${dailyMax}**) — أهدت اليوم **${giver.giftedToday || 0}**.` };
    }
    if ((giver.points || 0) < amount) return { ok: false, error: `نقاطك غير كافية — لديك **${giver.points || 0}**.` };
    giver.points -= amount;
    giver.giftedToday = (giver.giftedToday || 0) + amount;
    receiver.points = (receiver.points || 0) + amount;
    const saved = await saveGuildData(guild.id, data);
    return saved ? { ok: true, text: `🎁 تم إهداء **${amount}** نقطة إلى <@${targetId}>! رصيدك الآن **${giver.points}**.` }
        : { ok: false, error: 'تعذر الحفظ، حاول مجدداً.' };
}

/** Restore a recently-lost streak with points (spendable). */
async function recoverStreak(guild, member) {
    const settings = await loadSettings(guild.id);
    const sp = settings?.spendables?.streakRecovery;
    if (!sp?.enabled) return { ok: false, error: 'استعادة السلسلة معطّلة من إعدادات السيرفر.' };
    const data = await loadGuildData(guild.id);
    const u = ensureUser(data, member.id, settings);
    if ((u.current || 0) > 0) return { ok: false, error: 'سلسلتك نشطة — لا تحتاج استعادة!' };
    if (!u.lostStreak || !(u.lostStreak >= 2)) return { ok: false, error: 'لا توجد سلسلة مفقودة حديثاً لاستعادتها.' };
    if (u.lostAtDay && daysBetween(u.lostAtDay, todayKey()) > 7) {
        return { ok: false, error: 'انتهت مهلة الاستعادة (7 أيام من الانكسار).' };
    }
    if ((u.points || 0) < sp.cost) return { ok: false, error: `نقاطك غير كافية — تحتاج **${sp.cost}** ولديك **${u.points || 0}**.` };
    u.points -= sp.cost;
    u.current = u.lostStreak;
    u.best = Math.max(u.best || 0, u.current);
    u.lastDay = yesterdayKey(); // today's activity continues the restored streak
    u.lostStreak = null;
    u.lostAtDay = null;
    const saved = await saveGuildData(guild.id, data);
    return saved ? { ok: true, text: `⚡ تمت استعادة سلسلتك! عدت إلى **${u.current}** يوم (بقي **${u.points}** نقطة). أكمل نشاط اليوم كي تستمر!` }
        : { ok: false, error: 'تعذر الحفظ، حاول مجدداً.' };
}

const SPENDABLE_LABELS = {
    extraFreeze: '🧊 تجميد إضافي',
    multiplierToken: '✖️ مضاعف نقاط 24 ساعة',
    customBadge: '💎 شارة مخصصة',
    nicknameFlair: '🔥 شارة الاسم 🔥N',
};

/** Buy a spendable by key (extraFreeze/multiplierToken/customBadge/nicknameFlair). */
async function buySpendable(guild, member, kind) {
    const settings = await loadSettings(guild.id);
    const sp = settings?.spendables?.[kind];
    if (!sp?.enabled) return { ok: false, error: 'هذه السلعة غير متاحة في هذا السيرفر.' };
    const data = await loadGuildData(guild.id);
    const u = ensureUser(data, member.id, settings);
    if ((u.points || 0) < sp.cost) return { ok: false, error: `نقاطك غير كافية — تحتاج **${sp.cost}** ولديك **${u.points || 0}**.` };

    if (kind === 'extraFreeze') {
        const maxHeld = settings.freezes?.maxHeld ?? 5;
        if ((u.freezes || 0) >= maxHeld) return { ok: false, error: `وصلت الحد الأقصى من التجميدات (${maxHeld}).` };
        u.points -= sp.cost;
        u.freezes += 1;
    } else if (kind === 'multiplierToken') {
        u.points -= sp.cost;
        u.multiplierUntil = Date.now() + 24 * 3600_000;
    } else if (kind === 'customBadge') {
        u.points -= sp.cost;
        u.badge = true;
    } else if (kind === 'nicknameFlair') {
        u.points -= sp.cost;
        u.nicknameFlair = true;
        await applyNicknameFlair(guild, member, u, settings, true).catch(() => {});
    } else {
        return { ok: false, error: 'سلعة غير معروفة.' };
    }
    const saved = await saveGuildData(guild.id, data);
    return saved ? { ok: true, text: `✅ تم الشراء: ${SPENDABLE_LABELS[kind] || kind} — بقي **${u.points}** نقطة.` }
        : { ok: false, error: 'تعذر الحفظ، حاول مجدداً.' };
}

/** Buy a dashboard-defined shop item. */
async function buyShopItem(guild, member, query) {
    const settings = await loadSettings(guild.id);
    const shop = Array.isArray(settings?.shop) ? settings.shop : [];
    const item = shop.find((s) => s?.id === query || (s?.name || '').toLowerCase() === String(query || '').toLowerCase());
    if (!item) return { ok: false, error: 'السلعة غير موجودة في المتجر — استخدم `/streak shop` لعرض القائمة.' };
    const data = await loadGuildData(guild.id);
    const u = ensureUser(data, member.id, settings);
    if ((u.points || 0) < item.cost) return { ok: false, error: `نقاطك غير كافية — السعر **${item.cost}** ولديك **${u.points || 0}**.` };
    u.points -= item.cost;
    u.purchases = Array.isArray(u.purchases) ? u.purchases : [];
    u.purchases.push({ id: item.id, name: item.name, cost: item.cost, at: new Date().toISOString() });
    const saved = await saveGuildData(guild.id, data);
    if (!saved) return { ok: false, error: 'تعذر الحفظ، حاول مجدداً.' };
    // Manual fulfillment → tell the staff in the notifications channel
    if (item.action === 'manual') {
        notify(guild, { id: member.id }, settings, `🛒 اشترى <@${member.id}> سلعة **${item.name}** (${item.cost} نقطة) — بانتظار التسليم من الإدارة.`).catch(() => {});
        return { ok: true, text: `🛒 اشتريت **${item.name}** مقابل **${item.cost}** نقطة! طلبك أُرسل للإدارة للتسليم.` };
    }
    return { ok: true, text: `🛒 اشتريت **${item.name}** مقابل **${item.cost}** نقطة — بقي **${u.points}**.` };
}

/** Vault: banked points, unlocked at a milestone. */
async function vaultOp(guild, member, action, amount) {
    const settings = await loadSettings(guild.id);
    const v = settings?.vault;
    if (!v?.enabled) return { ok: false, error: 'الخزنة معطّلة من إعدادات السيرفر.' };
    const data = await loadGuildData(guild.id);
    const u = ensureUser(data, member.id, settings);
    const unlockedAt = v.unlockAtMilestone ?? 0;
    const best = Math.max(u.best || 0, u.current || 0);
    if (best < unlockedAt) {
        return { ok: false, error: `الخزنة تُفتح عند الوصول لسلسلة **${unlockedAt}** يوم — أفضل سلسلة لك **${best}**.` };
    }
    amount = Math.floor(Number(amount) || 0);
    if (action === 'deposit') {
        if (!amount || amount <= 0) return { ok: false, error: 'اكتب مبلغاً صحيحاً للإيداع.' };
        if ((u.points || 0) < amount) return { ok: false, error: `نقاطك غير كافية — لديك **${u.points || 0}**.` };
        u.points -= amount;
        u.vaultPoints = (u.vaultPoints || 0) + amount;
    } else if (action === 'withdraw') {
        if (!amount || amount <= 0) return { ok: false, error: 'اكتب مبلغاً صحيحاً للسحب.' };
        if ((u.vaultPoints || 0) < amount) return { ok: false, error: `رصيد الخزنة **${u.vaultPoints || 0}** فقط.` };
        u.vaultPoints -= amount;
        u.points = (u.points || 0) + amount;
    } else {
        return { ok: true, text: `🏦 خزنتك: **${u.vaultPoints || 0}** نقطة • محفظتك: **${u.points || 0}** نقطة.` };
    }
    const saved = await saveGuildData(guild.id, data);
    return saved ? { ok: true, text: `🏦 تم التنفيذ! الخزنة: **${u.vaultPoints || 0}** • المحفظة: **${u.points || 0}**.` }
        : { ok: false, error: 'تعذر الحفظ، حاول مجدداً.' };
}

/** Squads: teams competing by combined streak. */
async function squadOp(guild, member, action, name) {
    const settings = await loadSettings(guild.id);
    const sq = settings?.squads;
    if (!sq?.enabled) return { ok: false, error: 'الفرق معطّلة من إعدادات السيرفر.' };
    const data = await loadGuildData(guild.id);
    if (!data.__squads || typeof data.__squads !== 'object') data.__squads = {};
    const squads = data.__squads;
    const mySquad = Object.entries(squads).find(([, s]) => Array.isArray(s.members) && s.members.includes(member.id));
    const key = () => String(name || '').trim().toLowerCase();
    const maxSize = sq.maxSize ?? 6;

    if (action === 'create') {
        if (mySquad) return { ok: false, error: `أنت بالفعل في فريق **${mySquad[1].name}** — اتركه أولاً.` };
        const k = key();
        if (k.length < 2 || k.length > 24) return { ok: false, error: 'اسم الفريق من 2 إلى 24 حرفاً.' };
        if (squads[k]) return { ok: false, error: 'يوجد فريق بهذا الاسم بالفعل.' };
        squads[k] = { name: String(name).trim(), members: [member.id], createdAt: new Date().toISOString() };
        const saved = await saveGuildData(guild.id, data);
        return saved ? { ok: true, text: `⚔️ تم إنشاء الفريق **${squads[k].name}**! ادعُ أصدقاءك: \`/streak squad join ${squads[k].name}\`` }
            : { ok: false, error: 'تعذر الحفظ، حاول مجدداً.' };
    }
    if (action === 'join') {
        if (mySquad) return { ok: false, error: `أنت بالفعل في فريق **${mySquad[1].name}**.` };
        const s = squads[key()];
        if (!s) return { ok: false, error: 'لا يوجد فريق بهذا الاسم.' };
        if (s.members.length >= maxSize) return { ok: false, error: `الفريق مكتمل (${maxSize} أعضاء).` };
        s.members.push(member.id);
        const saved = await saveGuildData(guild.id, data);
        return saved ? { ok: true, text: `🤝 انضممت لفريق **${s.name}** (${s.members.length}/${maxSize})!` }
            : { ok: false, error: 'تعذر الحفظ، حاول مجدداً.' };
    }
    if (action === 'leave') {
        if (!mySquad) return { ok: false, error: 'لست في أي فريق.' };
        const [k, s] = mySquad;
        s.members = s.members.filter((m) => m !== member.id);
        let msg = `🚪 غادرت فريق **${s.name}**.`;
        if (!s.members.length) { delete squads[k]; msg += ' كان آخر عضو — تم حذف الفريق.'; }
        const saved = await saveGuildData(guild.id, data);
        return saved ? { ok: true, text: msg } : { ok: false, error: 'تعذر الحفظ، حاول مجدداً.' };
    }
    // info (default)
    if (mySquad) {
        const [, s] = mySquad;
        const total = s.members.reduce((sum, id) => sum + (data[id]?.current || 0), 0);
        const best = s.members.reduce((sum, id) => sum + (data[id]?.best || 0), 0);
        return { ok: true, text: `⚔️ فريق **${s.name}** (${s.members.length}/${maxSize}):\n${s.members.map((id) => `• <@${id}> — 🔥 ${data[id]?.current || 0}`).join('\n')}\n**مجموع السلسلة الحالية:** ${total} يوم • **الإجمالي التاريخي:** ${best}` };
    }
    const list = Object.values(squads).map((s) => {
        const total = (s.members || []).reduce((sum, id) => sum + (data[id]?.current || 0), 0);
        return `• **${s.name}** — ${s.members.length}/${maxSize} — مجموع 🔥 ${total}`;
    });
    return { ok: true, text: list.length ? `⚔️ الفرق في هذا السيرفر:\n${list.join('\n')}\nاستخدم \`/streak squad create\` أو \`join\`` : 'لا توجد فرق بعد! أنشئ فريقك بـ `/streak squad create <الاسم>`.' };
}

/** Admin reset of a member's streak (keeps points). */
async function resetUserStreak(guild, userId) {
    const settings = await loadSettings(guild.id);
    const data = await loadGuildData(guild.id);
    const u = ensureUser(data, userId, settings);
    u.current = 0;
    u.milestonesHit = [];
    u.lostStreak = null;
    u.lostAtDay = null;
    const saved = await saveGuildData(guild.id, data);
    return saved ? { ok: true, text: `🔄 تم تصفير سلسلة <@${userId}>.` } : { ok: false, error: 'تعذر الحفظ.' };
}

/** Weekly leaderboard publish + raffle draw (checked hourly). */
let leaderboardTimer = null;
function startLeaderboard(client) {
    if (leaderboardTimer) return;
    leaderboardTimer = setInterval(async () => {
        try {
            const repos = getRepos();
            const all = await repos.jsonDocumentRepo.getByNamespace(SETTINGS_NS).catch(() => ({}));
            for (const [guildId, stored] of Object.entries(all || {})) {
                const settings = mergeStreakSettings(stored || {});
                if (!settings?.enabled) continue;
                const lb = settings.leaderboard || {};
                const week = weekKey();
                const data = await loadGuildData(guildId);
                const raffleDone = data.__raffleWeek === week;
                const lbDone = data.__lastLeaderboardWeek === week;
                if (lbDone && (!settings.raffle?.enabled || raffleDone)) continue;
                const guild = client.guilds.cache.get(guildId);
                if (!guild) continue;

                // Raffle: pick a random member active in the last 7 days
                let raffleLine = '';
                if (settings.raffle?.enabled && settings.raffle?.weeklyReward > 0 && !raffleDone) {
                    const candidates = Object.entries(data).filter(([id, u]) => {
                        if (id.startsWith('__') || !u?.lastDay) return false;
                        if (daysBetween(u.lastDay, todayKey()) > 7) return false;
                        const m = guild.members.cache.get(id);
                        return m && !m.user?.bot;
                    });
                    if (candidates.length) {
                        const winner = candidates[Math.floor(Math.random() * candidates.length)];
                        const wu = ensureUser(data, winner[0], settings);
                        wu.points = (wu.points || 0) + settings.raffle.weeklyReward;
                        raffleLine = `\n🎰 **سحب الأسبوع:** مبروك <@${winner[0]}> — فاز بـ **${settings.raffle.weeklyReward}** نقطة!`;
                    }
                    data.__raffleWeek = week;
                }

                if (lbDone || !lb.channelId) {
                    if (raffleLine || data.__raffleWeek === week) await saveGuildData(guildId, data);
                    continue;
                }
                const channel = guild.channels.cache.get(lb.channelId) || await guild.channels.fetch(lb.channelId).catch(() => null);
                if (!channel?.isTextBased()) { await saveGuildData(guildId, data); continue; }

                const rows = Object.entries(data)
                    .filter(([id, u]) => !id.startsWith('__') && u?.current > 0)
                    .sort(([, a], [, b]) => (b.current || 0) - (a.current || 0))
                    .slice(0, 10);
                if (!rows.length && !raffleLine) continue;

                const minDays = settings.qualification?.minActiveDaysPerWeek || 0;
                const icon = brandEmoji(settings);
                const lines = rows.map(([id, u], i) => {
                    const parts = [`**${i + 1}.** <@${id}>${u.badge ? ' 💎' : ''}`];
                    if (lb.showStreak !== false) parts.push(`${icon} ${u.current} يوم`);
                    if (lb.showPoints) parts.push(`⭐ ${u.points || 0}`);
                    if (minDays > 0 && (u.weekActive?.week === week ? (u.weekActive.days || []).length : 0) >= minDays) parts.push('✅ مؤهل');
                    return parts.join(' — ');
                }).join('\n');

                const embed = {
                    color: ACCENT,
                    title: `${brandEmoji(settings)} صدارة السلسلة الأسبوعية`,
                    description: (lines || '_لا توجد سلاسل نشطة بعد_') + raffleLine,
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

/** Wire the Discord events. Called once from index.js. */
function setup(client) {
    client.on('messageCreate', async (message) => {
        try {
            if (!message.guild || message.author?.bot) return;
            const settings = await loadSettings(message.guild.id);
            if (!settings?.enabled) return;
            if (!isRoomAllowed(settings, message.channelId)) return;
            if (settings.qualification?.excludedChannels?.includes(message.channelId)) return;
            const res = await recordActivity(message.guild, message.author, 'message', message.content || '', message.channelId);
            // Snapchat-style instant feedback: react to the message that advanced the day
            // with the guild's chosen streak icon (unicode emoji or custom emoji tag).
            if (res?.counted && res?.advanced && settings.feedback?.reactFire !== false) {
                message.react(brandEmoji(settings)).catch(() => {});
            }
        } catch (e) { console.error('[Streak] message error:', e.message); }
    });

    // Edited messages count only when the admins allow it (antiFarm.ignoreEdits)
    client.on('messageUpdate', async (oldMsg, newMsg) => {
        try {
            if (!newMsg.guild || newMsg.author?.bot) return;
            if (oldMsg.content === newMsg.content) return;
            const settings = await loadSettings(newMsg.guild.id);
            if (!settings?.enabled || settings.antiFarm?.ignoreEdits !== false) return;
            if (!isRoomAllowed(settings, newMsg.channelId)) return;
            if (settings.qualification?.excludedChannels?.includes(newMsg.channelId)) return;
            await recordActivity(newMsg.guild, newMsg.author, 'message', newMsg.content || '', newMsg.channelId);
        } catch (e) { console.error('[Streak] edit error:', e.message); }
    });

    client.on('voiceStateUpdate', async (oldState, newState) => {
        try {
            if (newState.member?.user?.bot) return;
            // Joining a voice channel (not just switching) counts once
            if (!oldState.channelId && newState.channelId && newState.guild) {
                const settings = await loadSettings(newState.guild.id);
                if (!settings?.enabled || !settings.activeDay?.voice) return;
                if (!isRoomAllowed(settings, newState.channelId)) return;
                if (settings.qualification?.excludedChannels?.includes(newState.channelId)) return;
                // Voice counts only for meaningful sessions (≥ 10 min) — schedule check
                setTimeout(async () => {
                    const fresh = await client.guilds.fetch(newState.guild.id).catch(() => null);
                    const member = await fresh?.members.fetch(newState.id).catch(() => null);
                    if (member?.voice?.channelId === newState.channelId) {
                        await recordActivity(newState.guild, member.user, 'voice', null, newState.channelId).catch(() => {});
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
            if (!isRoomAllowed(settings, reaction.message.channelId)) return;
            if (settings.qualification?.excludedChannels?.includes(reaction.message.channelId)) return;
            await recordActivity(reaction.message.guild, user, 'reaction', null, reaction.message.channelId).catch(() => {});
        } catch (e) { console.error('[Streak] reaction error:', e.message); }
    });

    // Coming online counts as a presence signal (if enabled)
    client.on('presenceUpdate', async (oldPresence, newPresence) => {
        try {
            const member = newPresence?.member;
            if (!member?.guild || member.user?.bot) return;
            const wasOffline = oldPresence ? oldPresence.status === 'offline' : true;
            const nowOnline = ['online', 'idle', 'dnd'].includes(newPresence.status || '');
            if (!wasOffline || !nowOnline) return;
            const settings = await loadSettings(member.guild.id);
            if (!settings?.enabled || !settings.activeDay?.presence) return;
            await recordActivity(member.guild, member.user, 'presence').catch(() => {});
        } catch (e) { console.error('[Streak] presence error:', e.message); }
    });
}

/** Avoid counting the bot's own command-trigger messages as streak activity. */
async function handleMessageCommandSafe(message) {
    try {
        const commands = require('../commands/index.js');
        const bridge = require('../commands/message-bridge.js');
        const prefix = await commands.getGuildPrefix(message.guild.id);
        const content = (message.content || '').trim();
        if (prefix && content.startsWith(prefix) && content.length > prefix.length) return true;
        if (bridge.extractTrigger(message)) return true;
        return false;
    } catch {
        return false;
    }
}

module.exports = {
    setup,
    startLeaderboard,
    invalidate,
    recordActivity,
    ensureUser,
    isRoomAllowed,
    brandEmoji,
    unicodeEmoji,
    // command-facing helpers
    getStreakView,
    getLeaderboardRows,
    buyFreeze,
    giftPoints,
    recoverStreak,
    buySpendable,
    buyShopItem,
    vaultOp,
    squadOp,
    resetUserStreak,
    loadSettings,
    loadGuildData,
    saveGuildData,
};
