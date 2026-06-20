const fs   = require('fs');
const path = require('path');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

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
                await runTimerAction(null, guildId, id, entry).catch(() => {});
            } else {
                scheduleTimerAction(null, guildId, id, entry, remaining);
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
    const Discord = require('discord.js');
    const guild = client ? client.guilds.cache.get(guildId) : null;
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

module.exports = { initTimers, addTimer, removeTimer, loadTemp, saveTemp, parseDuration, formatDuration, scheduleTimerAction, runTimerAction };
