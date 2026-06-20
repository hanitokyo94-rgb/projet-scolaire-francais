const { PermissionFlagsBits, ButtonStyle } = require('discord.js');
const fs = require('fs');
const path = require('path');

const TICKET_FILE = path.join(global.BOT_ROOT || path.join(__dirname, '..', '..'), 'data', 'ticket-store.json');

function loadTickets() {
    if (!fs.existsSync(TICKET_FILE)) return {};
    try {
        return JSON.parse(fs.readFileSync(TICKET_FILE, 'utf8'));
    } catch (e) {
        return {};
    }
}

function saveTickets(data) {
    fs.writeFileSync(TICKET_FILE, JSON.stringify(data, null, 2));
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

function saveActiveTickets(tickets, guildId, activeTickets) {
    if (!tickets[guildId]) tickets[guildId] = {};
    tickets[guildId].activeTickets = activeTickets;
    saveTickets(tickets);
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
    const tickets = loadTickets();
    if (!tickets[guildId]) tickets[guildId] = {};
    if (!tickets[guildId].staffPoints) tickets[guildId].staffPoints = {};

    const prev = tickets[guildId].staffPoints[userId] || 0;
    const next = Math.max(0, prev + delta);
    tickets[guildId].staffPoints[userId] = next;
    saveTickets(tickets);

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
    resolveConfig,
    saveActiveTickets,
    formatDuration,
    resolveChannelName,
    hasClaimRole,
    adjustPoints,
    DISCORD_STYLE_MAP,
    resolveEmoji,
};
