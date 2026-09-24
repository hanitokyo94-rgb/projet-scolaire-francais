const { PermissionFlagsBits, ButtonStyle } = require('discord.js');
const path = require('path');
const { getRepos } = require('../../services/db');

const TICKET_FILE = path.join(global.BOT_ROOT || path.join(__dirname, '..', '..'), 'data', 'ticket-store.json');

// Ticket state is stored in the cloud DB via the shared repo registry
// (cloud_json_documents, namespace "tickets"), keyed by guildId — the same
// single source of truth the dashboard writes to. The on-disk ticket-store.json
// is no longer read/written; TICKET_FILE is kept only for legacy backfill refs.
//
// A short read cache mirrors the old JsonStore's 5s TTL: loadTickets() is on the
// per-message hot path, so a full namespace scan per message would regress. The
// cache is invalidated on every write so read-modify-write stays correct.
const READ_CACHE_TTL = 5000;
let _cache = null;
let _cacheAt = 0;

async function loadTickets() {
    if (_cache && Date.now() - _cacheAt < READ_CACHE_TTL) return _cache;
    try {
        _cache = await getRepos().ticketRepo.getAll();
        _cacheAt = Date.now();
        return _cache;
    } catch (e) {
        console.error('[Tickets] loadTickets failed:', e.message);
        return _cache || {};
    }
}

async function saveTickets(data) {
    const repo = getRepos().ticketRepo;
    const next = data || {};

    // Upsert-only: every key present in the snapshot is persisted. The old
    // delete-diff ("drop DB rows missing from the snapshot") is GONE — with a
    // 5s read cache and multi-second Discord awaits between load and save, a
    // stale snapshot used to DELETE rows written in the meantime (state rows
    // holding staffPoints, panels saved from the dashboard). Nothing in this
    // namespace should ever be deleted just because one snapshot lacks it.
    // Guild-scoped callers use saveGuildState() instead — single-key upsert.
    const upsertAll = () => Promise.all(Object.entries(next).map(([guildId, guildData]) =>
        repo.save(guildId, guildData)
    ));

    // One retry absorbs transient DB hiccups (quota reset, brief network loss);
    // a persistent failure still throws so callers can surface an error to the
    // user instead of silently losing the write.
    try {
        await upsertAll();
    } catch (e) {
        await new Promise((r) => setTimeout(r, 400));
        await upsertAll();
    }

    // Invalidate so the next read reflects this write.
    _cache = null;
    _cacheAt = 0;
}

// Guild-scoped persistence — the SAFE way for the bot to write ticket state.
// The bot is the ONLY writer of the guild-state row (dashboard writes panel
// rows keyed by panel id), so a single-key upsert can never clobber or delete
// another guild's data. This replaces the old whole-map saveTickets() on every
// bot path: the whole-map variant upserted EVERY key from a possibly 5s-stale
// in-memory snapshot AND deleted any DB row missing from it — concurrent flows
// (idle sweep, panel IPC updates, message hooks) were routinely deleting the
// guild-state row that holds staffPoints, which is why claim points silently
// vanished from the Overview page.
async function saveGuildState(guildId, guildData) {
    if (!guildId || !guildData || typeof guildData !== 'object') return;
    guildData.guildId = guildId; // keep the data-level guildId in sync (PgTicketRepo.getByGuildId filters on it)
    const repo = getRepos().ticketRepo;
    try {
        await repo.save(guildId, guildData);
    } catch (e) {
        // One retry absorbs transient DB hiccups, same contract as saveTickets.
        await new Promise((r) => setTimeout(r, 400));
        await repo.save(guildId, guildData);
    }
    // Invalidate so the next read reflects this write.
    _cache = null;
    _cacheAt = 0;
}

function resolveConfig(guildData, panelId = null) {
    if (guildData.configs && Array.isArray(guildData.configs) && guildData.configs.length > 0) {
        const panel = panelId
            ? guildData.configs.find(p => p.id === panelId) || guildData.configs[0]
            : guildData.configs[0];
        return { config: panel?.config || null, panel };
    }
    const config = guildData.config || null;
    return { config, panel: null };
}

async function saveActiveTickets(tickets, guildId, activeTickets) {
    if (!tickets[guildId]) tickets[guildId] = {};
    tickets[guildId].activeTickets = activeTickets;
    // Guild-scoped write — never touches other rows (panels, other guilds).
    await saveGuildState(guildId, tickets[guildId]);
}

function formatDuration(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (hours > 0) return `${hours}س ${minutes}د`;
    if (minutes > 0) return `${minutes}د ${seconds}ث`;
    return `${seconds}ث`;
}

function resolveChannelName(format, user, selectedOption) {
    const username = (user.username || 'user').toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 20) || 'user';
    const label = (selectedOption.label || 'ticket').toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 20) || 'ticket';
    return (format || 'ticket-{user}')
        .toLowerCase()
        .replace(/\{user\}/g, username)
        .replace(/\{username\}/g, username)
        .replace(/\{label\}/g, label)
        .replace(/[^a-z0-9-]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 90) || 'ticket';
}

// Support-hours gate shared by the panel flow and the /open command.
// Returns { ok: true } when the current time is inside the configured window,
// or { ok: false, message } with the exact panel wording.
function isWithinSupportHours(config) {
    const sh = config?.supportHours;
    if (!sh?.enabled) return { ok: true };
    const tz = sh.timezone || 'Asia/Riyadh';
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
    }).formatToParts(new Date());
    const weekdayRaw = parts.find(p => p.type === 'weekday')?.value || '';
    const hourRaw    = parts.find(p => p.type === 'hour')?.value   || '0';
    const minuteRaw  = parts.find(p => p.type === 'minute')?.value || '0';
    const DAY_KEYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dayKey = DAY_KEYS.find(k => weekdayRaw.toLowerCase().startsWith(k.toLowerCase()));
    const dayConfig = dayKey ? sh.days?.[dayKey] : null;
    if (!dayConfig || !dayConfig.active) {
        return { ok: false, message: '⏰ الدعم غير متاح اليوم. يرجى المراجعة خلال أيام العمل.' };
    }
    const currentMinutes = parseInt(hourRaw) * 60 + parseInt(minuteRaw);
    const [startH, startM] = (dayConfig.start || '09:00').split(':').map(Number);
    const [endH,   endM]   = (dayConfig.end   || '22:00').split(':').map(Number);
    if (currentMinutes < startH * 60 + startM || currentMinutes >= endH * 60 + endM) {
        return { ok: false, message: `⏰ ساعات الدعم من **${dayConfig.start}** إلى **${dayConfig.end}** (${tz}).` };
    }
    return { ok: true };
}

function hasClaimRole(member, claimRoles, supportRoleId) {
    if (claimRoles && claimRoles.length > 0) {
        return claimRoles.some(r => member.roles.cache.has(r));
    }
    if (supportRoleId) {
        return member.roles.cache.has(supportRoleId) || member.permissions.has(PermissionFlagsBits.Administrator);
    }
    return member.permissions.has(PermissionFlagsBits.Administrator);
}

async function adjustPoints(guild, guildId, userId, delta, config) {
    if (!config?.pointsSystem?.enabled) return;
    const tickets = await loadTickets();
    if (!tickets[guildId]) tickets[guildId] = {};
    if (!tickets[guildId].staffPoints) tickets[guildId].staffPoints = {};

    const prev = tickets[guildId].staffPoints[userId] || 0;
    const next = Math.max(0, prev + delta);
    tickets[guildId].staffPoints[userId] = next;
    // Guild-scoped write — the old whole-map save here let a stale snapshot
    // wipe other guilds' rows (and vice versa), losing claim points.
    await saveGuildState(guildId, tickets[guildId]);

    const rewards = config.pointsSystem.rewards || [];
    for (const reward of rewards) {
        if (!reward.roleId) continue;
        if (next >= reward.points && prev < reward.points) {
            try {
                const member = await guild.members.fetch(userId).catch(() => null);
                if (member && !member.roles.cache.has(reward.roleId)) {
                    await member.roles.add(reward.roleId);
                }
            } catch (e) {
                console.error('[Points Reward Error]', e.message);
            }
        }
        if (next < reward.points && prev >= reward.points) {
            try {
                const member = await guild.members.fetch(userId).catch(() => null);
                if (member && member.roles.cache.has(reward.roleId)) {
                    await member.roles.remove(reward.roleId);
                }
            } catch (e) {}
        }
    }
}

const DISCORD_STYLE_MAP = {
    'Primary':   ButtonStyle.Primary,
    'Secondary': ButtonStyle.Secondary,
    'Success':   ButtonStyle.Success,
    'Danger':    ButtonStyle.Danger
};

function resolveEmoji(emojiStr) {
    if (!emojiStr) return null;
    const customMatch = emojiStr.match(/^<(a?):([^:]+):(\d+)>$/);
    if (customMatch) {
        return { animated: customMatch[1] === 'a', name: customMatch[2], id: customMatch[3] };
    }
    return emojiStr;
}

module.exports = {
    TICKET_FILE,
    loadTickets,
    saveTickets,
    saveGuildState,
    resolveConfig,
    saveActiveTickets,
    formatDuration,
    resolveChannelName,
    isWithinSupportHours,
    hasClaimRole,
    adjustPoints,
    DISCORD_STYLE_MAP,
    resolveEmoji,
};
