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
const { getMusicQueue, musicQueues } = require('../managers/music-queue.manager');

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
//  NOTE (2026-09): ALL agent music actions run on the shared Lavalink
//  engine (discord_bot/lavalink) — the same engine /play uses. The old
//  @discordjs/voice + ytdl engine was removed: it crashed with
//  "ReferenceError: musicQueues is not defined" after the queue-manager
//  consolidation and fought with Lavalink over the voice connection.
// ══════════════════════════════════════════════════════════════

// Lavalink helper — resolves lazily so load order never matters.
function lavalink() {
    return require('../lavalink');
}

const KTAI_KEY = process.env.KTAI_API_KEY || process.env.OPENROUTER_API_KEY || '';
const KTAI_BASE = 'https://ktai.koyeb.app/v1';

// ══════════════════════════════════════════════════════════════
//  (Spotify resolution + YouTube search moved into the Lavalink
//   engine — discord_bot/lavalink/index.js — so /play and the
//   agent share one code path for everything.)
// ══════════════════════════════════════════════════════════════

// Legacy in-memory maps
const giveaways = new Map();
const welcomeConfigs = new Map();
const autoRoleConfigs = new Map();

// ══════════════════════════════════════════════════════════════
//  🎉 Giveaway System
// ══════════════════════════════════════════════════════════════

const giveawayManager = require('../managers/giveaway.manager');

const loadGiveaways = giveawayManager.loadGiveaways;
const saveGiveaways = giveawayManager.saveGiveaways;
const loadEndedGiveaways = giveawayManager.loadEndedGiveaways;
const saveEndedGiveaways = giveawayManager.saveEndedGiveaways;
const gKey = giveawayManager.gKey;
const buildActiveGiveawayPayload = giveawayManager.buildActiveGiveawayPayload;
const buildActiveGiveawayContainer = giveawayManager.buildActiveGiveawayContainer;
const checkMemberEligibility = giveawayManager.checkMemberEligibility;
const pickEligibleWinners = giveawayManager.pickEligibleWinners;
const endGiveaway = giveawayManager.endGiveaway;
const rerollGiveaway = giveawayManager.rerollGiveaway;
const handleGiveawayReaction = giveawayManager.handleGiveawayReaction;
const initGiveaways = giveawayManager.initGiveaways;

// ── Helpers ────────────────────────────────────────────────

const { findChannel } = require('../utils/helpers');
// Resolve by id, mention, exact name, or decoration-insensitive ("zakhrafa")
// name — across every channel type (text, voice, category…).
const ch  = (g, id) => findChannel(g, id);
const ro  = (g, id) => g.roles.cache.get(id)    || g.roles.cache.find(r => r.name === id);
const mem = async (g, id) => {
    if (!id || !g) return null;
    const raw = String(id).trim().replace(/^["'`]|["'`]$/g, '').trim();
    const cleanId = raw.replace(/[<@!>\s]/g, '');

    if (/^\d{17,20}$/.test(cleanId)) {
        try {
            const byId = await g.members.fetch(cleanId);
            if (byId) return byId;
        } catch {}
    }

    const searchStr = raw.replace(/^@/, '').toLowerCase().trim();
    let found = g.members.cache.find(m => 
        m.user.id === cleanId ||
        m.user.username.toLowerCase() === searchStr ||
        m.user.tag?.toLowerCase() === searchStr ||
        m.displayName?.toLowerCase() === searchStr ||
        m.user.globalName?.toLowerCase() === searchStr
    );
    if (found) return found;

    try {
        const fetched = await g.members.fetch({ query: searchStr || raw, limit: 10 });
        if (fetched && fetched.size > 0) {
            const exact = fetched.find(m => 
                m.user.username.toLowerCase() === searchStr ||
                m.displayName?.toLowerCase() === searchStr ||
                m.user.globalName?.toLowerCase() === searchStr
            );
            return exact || fetched.first();
        }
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
            await msg.guild.bans.remove(user.id, p.reason || '');
            return `🔓 تم فك الحظر عن **${user.tag}**`;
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
            const target = p.channelId ? ch(msg.guild, p.channelId) : (p.channel ? ch(msg.guild, p.channel) : msg.channel);
            if (!target) throw new Error('لم يتم العثور على القناة');
            const durationMs = parseDuration(p.duration || p.time || '1h');
            const winners = parseInt(p.winners || p.winnersCount || '1') || 1;
            const prize = p.prize || 'جائزة';

            const minInvites = parseInt(p.minInvites || p.invites || p.reqInvites || '0') || 0;
            const minAccountAgeDays = parseInt(p.minAccountAgeDays || p.minAge || p.accountAge || p.minAgeDays || '0') || 0;
            const minServerDays = parseInt(p.minServerDays || p.serverDays || p.joinDays || '0') || 0;
            const requiredRoleId = p.roleId || p.requiredRole || p.role || null;

            const autoRerollIneligible = p.autoReroll !== undefined
                ? (p.autoReroll === true || p.autoReroll === 'true' || p.autoReroll === 1 || p.autoReroll === '1')
                : true;

            const requirements = {};
            if (minInvites > 0) requirements.minInvites = minInvites;
            if (minAccountAgeDays > 0) requirements.minAccountAgeDays = minAccountAgeDays;
            if (minServerDays > 0) requirements.minServerDays = minServerDays;
            if (requiredRoleId) requirements.requiredRoleId = requiredRoleId;

            // Entry mode is WIRED TO THE DASHBOARD: the guild's Giveaways
            // SetupTab setting is the single source of truth (reaction|button
            // — "both" was removed). The AI model used to pass
            // entryMode=reaction out of habit, silently overriding the
            // user's "Button only" choice, so agent params are NOT honored.
            let entryMode = 'reaction';
            try {
                const { getRepos } = require('../services/db');
                const { mergeGiveawaySettings, normalizeEntryMode } = require('../../shared/config/giveaways-defaults');
                const storedSettings = await getRepos().jsonDocumentRepo.getOrDefault('giveaways_settings', msg.guildId, {});
                const merged = mergeGiveawaySettings(storedSettings);
                entryMode = normalizeEntryMode(merged.defaults.entryMode, 'reaction');
            } catch { /* fallback to reaction */ }

            const endsAtTime = Date.now() + durationMs;
            const g = {
                // Dashboard-compatible identity (id/status/hostTag) so agent
                // giveaways are first-class citizens on the Giveaways page.
                id: null,
                guildId: msg.guildId,
                channelId: target.id,
                messageId: null,
                prize,
                winnersCount: winners,
                participants: [],
                hostedBy: msg.author.id,
                hostId: msg.author.id,
                hostTag: msg.author?.username || msg.author?.tag || undefined,
                endTime: endsAtTime,
                endsAt: new Date(endsAtTime).toISOString(),
                createdAt: new Date().toISOString(),
                ended: false,
                status: 'active',
                entryMode,
                requirements: Object.keys(requirements).length > 0 ? requirements : undefined,
                requiredRoleId: requiredRoleId || null,
                autoRerollIneligible,
            };

            const iconUrl = msg.guild.iconURL({ dynamic: true, size: 128 }) || undefined;
            const result = await buildActiveGiveawayPayload(g, iconUrl);

            let gMsg;
            if (result.isComponentsV2) {
                gMsg = await target.send({ components: [result.container, ...result.components], flags: MessageFlags.IsComponentsV2 });
            } else if (result.embed) {
                gMsg = await target.send({ content: result.content, embeds: [result.embed], components: result.components.length ? result.components : undefined });
            } else {
                gMsg = await target.send({ content: result.content, components: result.components.length ? result.components : undefined });
            }
            g.messageId = gMsg.id;
            g.id = gMsg.id;

            // Strictly Reaction ONLY or Button ONLY — never both!
            if (entryMode === 'reaction') {
                const gvSettings = await giveawayManager.getMergedGiveawaySettings(msg.guildId);
                const emoji = gvSettings.defaults.emoji || '🎉';
                await gMsg.react(emoji).catch((e) => console.error(`[Giveaway] failed to seed ${emoji} reaction:`, e.message));
            }

            const key = gKey(msg.guildId, gMsg.id);
            const data = await loadGiveaways();
            data[key] = g;
            await saveGiveaways(data);
            setTimeout(() => endGiveaway(msg.client, key), durationMs);

            let resp = `🎉 **تم إنشاء هدية!** 🎉\n> 🏆 الجائزة: **${prize}**\n> 🏅 الفائزون: ${winners}\n> ⏰ المدة: ${formatDuration(durationMs)}\n> 📍 القناة: ${target}\n> 🎯 طريقة الدخول: ${entryMode === 'button' ? '🔘 زر فقط' : '🎉 تفاعل فقط'}`;
            if (Object.keys(requirements).length > 0) {
                const reqParts = [];
                if (minInvites) reqParts.push(`${minInvites} دعوة`);
                if (minAccountAgeDays) reqParts.push(`${minAccountAgeDays} يوم عمر حساب`);
                if (minServerDays) reqParts.push(`${minServerDays} يوم بالسيرفر`);
                if (requiredRoleId) reqParts.push(`رتبة <@&${requiredRoleId}>`);
                resp += `\n> 📋 **الشروط:** ${reqParts.join(' • ')}`;
            }
            resp += `\n> 🎲 **إعادة السحب التلقائي في حال عدم استيفاء الشروط:** ${autoRerollIneligible ? 'مفعل ✅' : 'معطل (اختياري للإدارة) ⚙️'}`;
            return resp;
        },

        reroll_giveaway: async (msg, p) => {
            const messageId = p.messageId || p.id;
            if (!messageId) throw new Error('يرجى تقديم ID رسالة السحب');
            const autoReroll = p.autoReroll !== undefined ? (p.autoReroll === true || p.autoReroll === 'true') : true;
            const res = await rerollGiveaway(msg.client, msg.guildId, messageId, { autoRerollIneligible: autoReroll });
            return `🎲 **تمت إعادة السحب بنجاح!** الفائز الجديد: <@${res.winner.id}>`;
        },

        // End a giveaway early by message ID (advertised to the agent as
        // [end_giveaway] — was missing, which made the action fail).
        end_giveaway: async (msg, p) => {
            const messageId = p.messageId || p.id;
            if (!messageId) throw new Error('يرجى تقديم ID رسالة السحب');
            const data = await loadGiveaways();
            const key = Object.keys(data).find(
                (k) => k === gKey(msg.guildId, messageId) || (data[k] && data[k].messageId === messageId)
            );
            if (!key || !data[key]) throw new Error('لم يتم العثور على سحب نشط بهذا المعرف');
            if (data[key].ended) return '⚠️ هذا السحب منتهي بالفعل.';
            const record = data[key]; // endGiveaway removes the record from the active doc
            const res = await endGiveaway(msg.client, key);
            const winnerMentions = (res?.winners || []).map((w) => `<@${w.id}>`).join(', ');
            return `🏁 **تم إنهاء السحب مبكراً!**
> 🏆 الجائزة: **${record.prize}**
> 🎊 الفائزون: ${winnerMentions || 'لا يوجد فائزون مؤهلون'}`;
        },

        // List active giveaways for this guild (advertised as [list_giveaways]).
        list_giveaways: async (msg) => {
            const data = await loadGiveaways();
            const rows = Object.entries(data).filter(([, v]) => v && v.guildId === msg.guildId && !v.ended);
            if (rows.length === 0) return '📭 لا توجد سحوبات نشطة حالياً في هذا السيرفر.';
            let out = `🎁 **السحوبات النشطة (${rows.length}):**`;
            for (const [key, v] of rows) {
                const endTs = Math.floor((v.endTime || (v.endsAt ? new Date(v.endsAt).getTime() : Date.now())) / 1000);
                out += `\n> 🏆 **${v.prize}** — 🎟️ ${(v.participants || []).length} مشارك — 🏅 ${v.winnersCount || v.winners || 1} فائز — ⏰ ينتهي <t:${endTs}:R> — 📍 <#${v.channelId}> — \`${key}\``;
            }
            return out;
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

        // ── Music / Voice — كلها على محرك Lavalink المشترك (نفس /play) ──

        join_voice: async (msg, p) => {
            const result = await lavalink().joinVoice(msg, p.channelId || p.channel, p.userId || msg.author?.id);
            if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
            return result;
        },

        leave_voice: async (msg, p) => {
            return await lavalink().leaveVoice(msg.guildId);
        },

        disconnect_all_voice: async (msg, p) => {
            const members = msg.guild.members.cache.filter(m => m.voice.channel);
            for (const [, m] of members) await m.voice.disconnect().catch(() => {});
            return `🔇 تم فصل ${members.size} عضو من الرومات الصوتية`;
        },

        play_music: async (msg, p) => {
            const query = p.query || p.song || p.message || p.url;
            if (!query) throw new Error('يرجى كتابة اسم أو رابط أغنية');
            // userId = صاحب الطلب — يستخدم لتحديد القناة الصوتية لو العضو غير موجود بالـ cache
            const result = await lavalink().playMusic(msg, query, p.userId || msg.author?.id);
            if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
            return result;
        },

        play: async (msg, p) => {
            const query = p.query || p.song || p.message || p.url;
            if (!query) throw new Error('يرجى كتابة اسم أو رابط أغنية');
            const result = await lavalink().playMusic(msg, query, p.userId || msg.author?.id);
            if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
            return result;
        },

        skip_music: async (msg, p) => {
            const result = await lavalink().skipTrack(msg.guildId);
            if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
            return result;
        },

        skip: async (msg, p) => {
            const result = await lavalink().skipTrack(msg.guildId);
            if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
            return result;
        },

        stop_music: async (msg, p) => {
            return await lavalink().stopMusic(msg.guildId);
        },

        stop: async (msg, p) => {
            return await lavalink().stopMusic(msg.guildId);
        },

        pause_music: async (msg, p) => {
            const result = await lavalink().pauseMusic(msg.guildId);
            if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
            return result;
        },

        pause: async (msg, p) => {
            const result = await lavalink().pauseMusic(msg.guildId);
            if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
            return result;
        },

        resume_music: async (msg, p) => {
            const result = await lavalink().resumeMusic(msg.guildId);
            if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
            return result;
        },

        resume: async (msg, p) => {
            const result = await lavalink().resumeMusic(msg.guildId);
            if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
            return result;
        },

        set_volume: async (msg, p) => {
            const raw = p.volume || p.level || '100';
            const result = await lavalink().setVolume(msg.guildId, raw);
            if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
            return result;
        },

        volume: async (msg, p) => {
            const raw = p.volume || p.level || '100';
            const result = await lavalink().setVolume(msg.guildId, raw);
            if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
            return result;
        },

        now_playing: async (msg, p) => {
            const q = lavalink().getQueue(msg.guildId);
            const t = q?.current;
            if (!t) throw new Error('لا توجد موسيقى تُشغَّل حالياً');
            return `🎵 **يُشغَّل الآن:** ${t.title}\n> 👤 بواسطة: ${t.requester || 'مجهول'}\n> ⏱️ المدة: ${t.durationStr || '?'}`;
        },

        queue_list: async (msg, p) => {
            const text = lavalink().showQueue(msg.guildId);
            if (text.startsWith('📋 القائمة فارغة')) throw new Error('قائمة التشغيل فارغة');
            return text;
        },

        shuffle_queue: async (msg, p) => {
            const q = lavalink().getQueue(msg.guildId);
            if (!q?.tracks?.length) throw new Error('قائمة التشغيل فارغة');
            for (let i = q.tracks.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [q.tracks[i], q.tracks[j]] = [q.tracks[j], q.tracks[i]];
            }
            return `🔀 تم خلط ${q.tracks.length} أغنية في القائمة`;
        },

        loop_queue: async (msg, p) => {
            return lavalink().toggleLoop(msg.guildId);
        },

        remove_track: async (msg, p) => {
            const q = lavalink().getQueue(msg.guildId);
            if (!q?.tracks?.length) throw new Error('قائمة التشغيل فارغة');
            const idx = parseInt(p.index || p.position || '1') - 1;
            if (!Number.isFinite(idx) || idx < 0 || idx >= q.tracks.length) throw new Error('رقم غير صحيح');
            const removed = q.tracks.splice(idx, 1)[0];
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
            const result = await lavalink().joinVoice(msg, null, msg.author?.id);
            if (typeof result === 'string' && result.startsWith('❌')) throw new Error(result);
            return result;
        },

        toggle_antiraid: async (msg, p) => {
            return `🛡️ تم تبديل وضع الحماية`;
        },

        // ── Invite Tracker & Welcome Messages Actions ──

        get_invite_config: async (msg) => {
            const { getRepos } = require('../services/db');
            const repos = getRepos();
            const s = await repos.invitesRepo.getSettings(msg.guildId);
            const status = s.enabled ? '🟢 مفعل' : '🔴 معطل';
            const welcomeStatus = s.welcomeEnabled ? `🟢 مفعل (${s.welcomeChannelId ? `<#${s.welcomeChannelId}>` : 'بدون روم'})` : '🔴 معطل';
            const reward = s.rewardRoleId ? `<@&${s.rewardRoleId}> عند ${s.rewardThreshold} دعوات` : 'لا يوجد';
            return `📊 **إعدادات نظام متتبع الدعوات (Invite Tracker):**\n` +
                   `> • الحالة: **${status}**\n` +
                   `> • حماية الوهمي (Anti-Fake): **عمر حساب ${s.minAccountAgeDays} أيام على الأقل**\n` +
                   `> • احتساب الخروج (Leaves): **${s.countLeaves ? 'نعم' : 'لا'}**\n` +
                   `> • رتبة المكافأة: **${reward}**\n` +
                   `> • رسالة الترحيب بالدعوة: **${welcomeStatus}** (نوع: \`${s.welcomeMessageType}\`)`;
        },

        set_invite_config: async (msg, p) => {
            if (msg.member && !msg.member.permissions.has(PermissionFlagsBits.ManageGuild) && !msg.member.permissions.has(PermissionFlagsBits.Administrator)) {
                throw new Error('❌ تحتاج صلاحية إدارة السيرفر (Manage Server) لتعديل إعدادات الدعوات.');
            }
            const { getRepos } = require('../services/db');
            const repos = getRepos();
            const patch = {};
            if (p.enabled !== undefined) patch.enabled = p.enabled === true || p.enabled === 'true';
            if (p.minAccountAgeDays !== undefined) patch.minAccountAgeDays = Number(p.minAccountAgeDays) || 0;
            if (p.countLeaves !== undefined) patch.countLeaves = p.countLeaves === true || p.countLeaves === 'true';
            if (p.rewardRoleId !== undefined) {
                const role = ro(msg.guild, p.rewardRoleId);
                patch.rewardRoleId = role ? role.id : null;
            }
            if (p.rewardThreshold !== undefined) patch.rewardThreshold = Number(p.rewardThreshold) || 0;

            const updated = await repos.invitesRepo.saveSettings(msg.guildId, patch);
            const inviteTracker = require('../ActionTools/invite-tracker');
            const state = require('../state');
            await inviteTracker.refreshGuildInvites(msg.guild, state.inviteCache);

            return `✅ **تم تحديث إعدادات متتبع الدعوات بنجاح!**\n` +
                   `> • الحالة: **${updated.enabled ? 'مفعل' : 'معطل'}**\n` +
                   `> • الحد الأدنى لعمر الحساب: **${updated.minAccountAgeDays} أيام**\n` +
                   `> • احتساب الخروج: **${updated.countLeaves ? 'مفعل' : 'معطل'}**`;
        },

        set_invite_welcome_msg: async (msg, p) => {
            if (msg.member && !msg.member.permissions.has(PermissionFlagsBits.ManageGuild) && !msg.member.permissions.has(PermissionFlagsBits.Administrator)) {
                throw new Error('❌ تحتاج صلاحية إدارة السيرفر (Manage Server) لتعديل رسالة الترحيب.');
            }
            const { getRepos } = require('../services/db');
            const repos = getRepos();
            const patch = {};
            if (p.enabled !== undefined) patch.welcomeEnabled = p.enabled === true || p.enabled === 'true';
            if (p.channelId) {
                const target = ch(msg.guild, p.channelId);
                if (target) patch.welcomeChannelId = target.id;
            }
            if (p.messageType) patch.welcomeMessageType = p.messageType;
            if (p.content) {
                try {
                    patch.welcomeContentJson = typeof p.content === 'object' ? p.content : JSON.parse(p.content);
                } catch {
                    patch.welcomeContentJson = { content: String(p.content) };
                }
            }

            const updated = await repos.invitesRepo.saveSettings(msg.guildId, patch);
            return `✅ **تم تحديث رسالة ترحيب الدعوات بنجاح!**\n` +
                   `> • القناة: ${updated.welcomeChannelId ? `<#${updated.welcomeChannelId}>` : 'غير محددة'}\n` +
                   `> • النوع: \`${updated.welcomeMessageType}\`\n` +
                   `> • الحالة: **${updated.welcomeEnabled ? 'مفعلة' : 'معطلة'}**`;
        },

        get_member_invites: async (msg, p) => {
            const targetMember = p.user ? (await mem(msg.guild, p.user)) : msg.member;
            if (!targetMember) throw new Error('❌ لم يتم العثور على العضو المحدد.');
            const { getRepos } = require('../services/db');
            const repos = getRepos();
            const stats = await repos.invitesRepo.getPoints(msg.guildId, targetMember.id);
            return `📊 **إحصائيات دعوات ${targetMember.user.tag}:**\n` +
                   `> 🟢 **صافي الدعوات (Net):** **${stats.net}**\n` +
                   `> 📥 حقيقي (Regular): **${stats.regular}**\n` +
                   `> 🎁 إضافي (Bonus): **${stats.bonus}**\n` +
                   `> 🚪 مغادرون (Leaves): **${stats.leaves}**\n` +
                   `> ⚠️ وهمي (Fake): **${stats.fake}**\n` +
                   `> 📈 الإجمالي: **${stats.total}**`;
        },

        add_bonus_invites: async (msg, p) => {
            if (msg.member && !msg.member.permissions.has(PermissionFlagsBits.ManageGuild) && !msg.member.permissions.has(PermissionFlagsBits.Administrator)) {
                throw new Error('❌ تحتاج صلاحية إدارة السيرفر لإضافة نقاط دعوات إضافية.');
            }
            const targetMember = await mem(msg.guild, p.user);
            if (!targetMember) throw new Error('❌ يرجى تحديد العضو المطلوب (منشن أو ID أو اسم).');
            const bonus = parseInt(p.bonus ?? p.amount ?? 0, 10);
            if (isNaN(bonus) || bonus === 0) throw new Error('❌ يرجى تحديد عدد الدعوات الإضافية (مثال: bonus=5 أو bonus=-2).');

            const { getRepos } = require('../services/db');
            const repos = getRepos();
            const updated = await repos.invitesRepo.adjustPoints(msg.guildId, targetMember.id, { bonus });
            return `🎁 **تم تعديل دعوات ${targetMember.user.tag} بنجاح!**\n` +
                   `> • التغيير: **${bonus > 0 ? `+${bonus}` : bonus}**\n` +
                   `> • الرصيد الإضافي الحالي: **${updated.bonus}**\n` +
                   `> • الصافي النهائي: **${updated.net}**`;
        },

        reset_member_invites: async (msg, p) => {
            if (msg.member && !msg.member.permissions.has(PermissionFlagsBits.ManageGuild) && !msg.member.permissions.has(PermissionFlagsBits.Administrator)) {
                throw new Error('❌ تحتاج صلاحية إدارة السيرفر لإعادة ضبط دعوات الأعضاء.');
            }
            const targetMember = await mem(msg.guild, p.user);
            if (!targetMember) throw new Error('❌ يرجى تحديد العضو المطلوب لإعادة ضبط دعواته.');

            const { getRepos } = require('../services/db');
            const repos = getRepos();
            await repos.invitesRepo.resetPoints(msg.guildId, targetMember.id);
            return `🔄 **تمت إعادة ضبط دعوات ${targetMember.user.tag} إلى الصفر بنجاح.**`;
        },

        invite_leaderboard: async (msg, p) => {
            const limit = Math.min(Math.max(parseInt(p.limit || 10, 10), 1), 25);
            const { getRepos } = require('../services/db');
            const repos = getRepos();
            const list = await repos.invitesRepo.getLeaderboard(msg.guildId, limit);

            if (!list || list.length === 0) {
                return `🏆 **لوحة متصدري الدعوات (Leaderboard):**\nلا توجد أي بيانات دعوات مسجلة في السيرفر حالياً.`;
            }

            const badges = ['🥇', '🥈', '🥉'];
            const lines = list.map((item, index) => {
                const rank = badges[index] || `**#${index + 1}**`;
                return `${rank} <@${item.userId}> — **${item.net}** دعوة (📥 ${item.regular} • 🎁 ${item.bonus} • 🚪 ${item.leaves})`;
            });

            return `🏆 **أفضل الداعين في سيرفر ${msg.guild.name} (Top ${list.length}):**\n\n${lines.join('\n')}`;
        },

        // ══════════════════════════════════════════════════════
        //  AFK System Actions
        // ══════════════════════════════════════════════════════

        set_afk: async (msg, p) => {
            // Set AFK status for a member (defaults to command author)
            const { getRepos } = require('../services/db');
            const repos = getRepos();
            const targetId = p.user_id || msg.author?.id;
            if (!targetId) return '❌ يجب تحديد المستخدم.';
            const reason = (p.reason || 'AFK').trim().slice(0, 100);

            let originalNick = null;
            try {
                const targetMember = msg.guild?.members.cache.get(targetId)
                    || await msg.guild?.members.fetch(targetId).catch(() => null);
                if (targetMember) {
                    originalNick = targetMember.nickname ?? null;
                    const afkNick = ('[AFK] ' + reason).slice(0, 32);
                    await targetMember.setNickname(afkNick).catch(() => {});
                }
            } catch (_) {}

            await repos.afkRepo.setAfk(msg.guildId, targetId, reason, originalNick);
            return `✅ تم تفعيل وضع الغياب لـ <@${targetId}> — **${reason}**`;
        },

        remove_afk: async (msg, p) => {
            // Manually remove AFK status (admin or agent initiated)
            const { getRepos } = require('../services/db');
            const repos = getRepos();
            const targetId = p.user_id || msg.author?.id;
            if (!targetId) return '❌ يجب تحديد المستخدم.';

            const removed = await repos.afkRepo.removeAfk(msg.guildId, targetId);
            if (!removed) return `ℹ️ <@${targetId}> ليس في وضع الغياب.`;

            try {
                const targetMember = msg.guild?.members.cache.get(targetId)
                    || await msg.guild?.members.fetch(targetId).catch(() => null);
                if (targetMember) {
                    await targetMember.setNickname(removed.originalNickname ?? null).catch(() => {});
                }
            } catch (_) {}

            return `✅ تم إلغاء وضع الغياب لـ <@${targetId}>`;
        },

        get_afk_status: async (msg, p) => {
            const { getRepos } = require('../services/db');
            const repos = getRepos();
            const targetId = p.user_id || msg.author?.id;
            if (!targetId) return '❌ يجب تحديد المستخدم.';

            const afk = await repos.afkRepo.getAfk(msg.guildId, targetId);
            if (!afk) return `ℹ️ <@${targetId}> ليس في وضع الغياب حالياً.`;

            const since = Math.floor((Date.now() - new Date(afk.startedAt).getTime()) / 1000 / 60);
            const mentions = await repos.afkRepo.countMentions(msg.guildId, targetId);
            return `😴 <@${targetId}> في وضع الغياب منذ **${since}** دقيقة — السبب: **${afk.reason}** — ذكر فاته: **${mentions}**`;
        },

        // ══════════════════════════════════════════════════════
        //  End of all actions
        // ══════════════════════════════════════════════════════

    };
}

module.exports = {
    buildActions,
    getMusicQueue,
    welcomeConfigs,
    autoRoleConfigs,
    initTimers,
    initGiveaways,
    handleGiveawayReaction,
    buildActiveGiveawayContainer,
    buildActiveGiveawayPayload,
    endGiveaway,
    rerollGiveaway,
    checkMemberEligibility,
};
