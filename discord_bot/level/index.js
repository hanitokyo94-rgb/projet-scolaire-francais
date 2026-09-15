/**
 * ═══════════════════════════════════════════════════════
 *  FLYT — Level System
 *  نظام XP والمستويات الكامل مع حماية ضد الغش
 * ═══════════════════════════════════════════════════════
 */
const { getRepos } = require('../services/db');

// ─── XP Formula (same as Mee6) ────────────────────────────────────────────────
function xpForLevel(level) {
    return 5 * level * level + 50 * level + 100;
}
function totalXpForLevel(level) {
    let total = 0;
    for (let i = 0; i < level; i++) total += xpForLevel(i);
    return total;
}
function getLevelFromXp(xp) {
    let level = 0;
    while (xp >= xpForLevel(level)) { xp -= xpForLevel(level); level++; }
    return level;
}

// ─── Setup loader ─────────────────────────────────────────────────────────────
async function getSetup(guildId) {
    const repos = getRepos();
    const settings = await repos.guildSettingsRepo.getByGuildId(guildId) || {};
    const lvlSetup = settings.levelSetup || {};
    const def = {
        enabled: false,
        xpText:     { min: 5,  max: 45, cooldown: 240 },
        xpVoice:    { min: 2,  max: 15, cooldown: 60  },
        xpReaction: { min: 1,  max: 5,  cooldown: 60  },
        notifications: {
            textChannel: '', textType: 'text',
            textMessage: 'مبروك [User]! وصلت للمستوى [Level]! 🎉',
            voiceChannel: '', voiceType: 'text',
            voiceMessage: '[User] وصل للمستوى الصوتي [Level]! 🎙️',
            reactionChannel: '', reactionType: 'text',
            reactionMessage: '[User] وصل للمستوى [Level] عن طريق التفاعلات! ❤️',
            dmEnabled: false,
            dmType: 'text',
            dmMessage: 'أهلاً [User]! وصلت للمستوى [Level] وحصلت على رتبة [Role]! 🏆',
        },
        rewardRoles: [],
        exclusions: { roles: [], channels: [], voiceChannels: [] },
        roleMultipliers: [],
        channelMultipliers: [],
    };
    return { ...def, ...lvlSetup };
}

// ─── User data ────────────────────────────────────────────────────────────────
async function getUserData(guildId, userId) {
    const repos = getRepos();
    const row = await repos.levelRepo.getByUserId(guildId, userId);
    const def = {
        textXp: 0, textLevel: 0,
        voiceXp: 0, voiceLevel: 0,
        reactionXp: 0, reactionLevel: 0,
        lastTextMsg: 0, lastReaction: 0,
    };
    const user = row ? { ...def, ...row } : def;
    return { user };
}
async function saveUserData(guildId, userId, user) {
    const repos = getRepos();
    await repos.levelRepo.save(guildId, userId, user);
}

// ─── Apply multipliers ────────────────────────────────────────────────────────
function applyMultipliers(baseXp, setup, member, channelId) {
    let mult = 1;
    const memberRoleIds = [...member.roles.cache.keys()];

    for (const rm of (setup.roleMultipliers || [])) {
        if (rm.roleId && memberRoleIds.includes(rm.roleId)) {
            mult = Math.max(mult, parseFloat(rm.multiplier) || 1);
        }
    }
    for (const cm of (setup.channelMultipliers || [])) {
        if (cm.channelId === channelId) {
            mult = Math.max(mult, parseFloat(cm.multiplier) || 1);
        }
    }
    return Math.round(baseXp * mult);
}

// ─── Format level-up message ──────────────────────────────────────────────────
function formatMsg(template, user, level, roleName = '') {
    return template
        .replace(/\[User\]/gi,   `<@${user.id}>`)
        .replace(/\[Level\]/gi,  String(level))
        .replace(/\[Role\]/gi,   roleName)
        .replace(/\[Server\]/gi, user.guild?.name || '');
}

// ─── Send level-up notification ───────────────────────────────────────────────
async function sendLevelUp(client, guild, member, newLevel, type, setup, roleName = '') {
    const notif = setup.notifications || {};
    let channelId, msgTemplate, msgType;

    if (type === 'text') {
        channelId   = notif.textChannel;
        msgTemplate = notif.textMessage;
        msgType     = notif.textType;
    } else if (type === 'voice') {
        channelId   = notif.voiceChannel;
        msgTemplate = notif.voiceMessage;
        msgType     = notif.voiceType;
    } else {
        channelId   = notif.reactionChannel;
        msgTemplate = notif.reactionMessage;
        msgType     = notif.reactionType;
    }

    const text = formatMsg(msgTemplate || '', member.user, newLevel, roleName);

    // Send to channel
    if (channelId && channelId !== 'none') {
        const ch = guild.channels.cache.get(channelId);
        if (ch?.isTextBased()) {
            // Load custom messages config for level up
            let customLevelTitle = '## 🏆 Level Up!';
            let customLevelColor = 0xe8380d;
            let customLevelType  = msgType;
            try {
                const { getCustomMessagesConfig } = require('../ActionTools/custom-messages-cache');
                const customCfg = await getCustomMessagesConfig(guild.id);
                if (!customCfg.levelUp.enabled) return;
                customLevelType  = customCfg.levelUp.type === 'text' ? 'text' : (msgType || 'embed');
                customLevelTitle = customCfg.levelUp.embedTitle || customLevelTitle;
                const colorStr = (customCfg.levelUp.embedColor || '#E8380D').replace('#', '');
                customLevelColor = parseInt(colorStr, 16) || 0xe8380d;
                if (customCfg.levelUp.embedDescription) {
                    msgTemplate = customCfg.levelUp.embedDescription;
                }
            } catch {}

            const finalText = formatMsg(msgTemplate || '', member.user, newLevel, roleName);

            if (customLevelType === 'embed') {
                let sentV2 = false;
                // Dashboard-authored Components V2 tree takes precedence.
                if (customCfg.levelUp.componentsV2) {
                    try {
                        const { buildComponentsV2Payload } = require('../ActionTools/components-v2-renderer');
                        const payload = buildComponentsV2Payload(customCfg.levelUp.componentsV2, {
                            user: `<@${member.user.id}>`,
                            username: member.user.username,
                            server: guild.name,
                            level: String(newLevel ?? ''),
                            role: roleName || '',
                        });
                        ch.send(payload).catch(() => {});
                        sentV2 = true;
                    } catch {}
                }
                if (!sentV2) {
                    const { ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, MessageFlags } = require('discord.js');
                    const levelContainer = new ContainerBuilder()
                        .setAccentColor(customLevelColor)
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(customLevelTitle)
                        )
                        .addSeparatorComponents(s => s.setSpacing(1))
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(finalText)
                        );
                    ch.send({ components: [levelContainer], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
                }
            } else {
                ch.send(finalText).catch(() => {});
            }
        }
    }

    // DM — only if dmEnabled is explicitly true
    if (notif.dmEnabled && notif.dmMessage) {
        const dmText = formatMsg(notif.dmMessage, member.user, newLevel, roleName);
        member.send(dmText).catch(() => {});
    }
}

// ─── Grant reward roles ───────────────────────────────────────────────────────
async function grantRewardRoles(client, guild, member, setup, userData) {
    const rewardRoles = setup.rewardRoles || [];
    if (!rewardRoles.length) return '';

    let earnedRoleName = '';
    const textLevel   = userData.textLevel;
    const voiceLevel  = userData.voiceLevel;

    // Sort by level asc
    const sorted = [...rewardRoles].sort((a, b) => (a.textLevel + a.voiceLevel) - (b.textLevel + b.voiceLevel));

    for (const rr of sorted) {
        if (!rr.roleId) continue;
        const role = guild.roles.cache.get(rr.roleId);
        if (!role) continue;

        const textOk  = !rr.textLevel  || textLevel  >= rr.textLevel;
        const voiceOk = !rr.voiceLevel || voiceLevel >= rr.voiceLevel;

        if (textOk && voiceOk) {
            if (!member.roles.cache.has(rr.roleId)) {
                try {
                    await member.roles.add(role);
                    earnedRoleName = role.name;

                    // Remove higher roles if configured
                    if (rr.removeHigher) {
                        for (const otherRr of rewardRoles) {
                            if (otherRr.id === rr.id || !otherRr.roleId) continue;
                            const otherTextOk  = !otherRr.textLevel  || textLevel  >= otherRr.textLevel;
                            const otherVoiceOk = !otherRr.voiceLevel || voiceLevel >= otherRr.voiceLevel;
                            if (!otherTextOk || !otherVoiceOk) {
                                const otherRole = guild.roles.cache.get(otherRr.roleId);
                                if (otherRole && member.roles.cache.has(otherRr.roleId)) {
                                    await member.roles.remove(otherRole).catch(() => {});
                                }
                            }
                        }
                    }
                } catch (e) {
                    console.warn('[Level] Failed to grant role:', e.message);
                }
            }
        }
    }
    return earnedRoleName;
}

// ─── Check exclusions ────────────────────────────────────────────────────────
function isExcluded(setup, member, channelId) {
    const ex = setup.exclusions || {};
    const memberRoleIds = [...member.roles.cache.keys()];
    if ((ex.roles  || []).some(r => memberRoleIds.includes(r))) return true;
    if ((ex.channels || []).includes(channelId))  return true;
    return false;
}
function isVoiceExcluded(setup, channelId) {
    return (setup.exclusions?.voiceChannels || []).includes(channelId);
}

// ─── Handle text message XP ───────────────────────────────────────────────────
async function handleTextXp(client, message) {
    if (!message.guild || message.author.bot) return;
    const guildId  = message.guild.id;
    const userId   = message.author.id;
    const setup    = await getSetup(guildId);

    if (!setup.enabled) return;

    const member = message.member;
    if (!member) return;
    if (isExcluded(setup, member, message.channel.id)) return;

    const { user } = await getUserData(guildId, userId);
    const now = Date.now();
    const cooldownMs = (setup.xpText.cooldown || 240) * 1000;

    if (now - (user.lastTextMsg || 0) < cooldownMs) return;
    user.lastTextMsg = now;

    const rawXp  = Math.floor(Math.random() * (setup.xpText.max - setup.xpText.min + 1)) + setup.xpText.min;
    const gainXp = applyMultipliers(rawXp, setup, member, message.channel.id);

    const oldLevel = user.textLevel;
    user.textXp   += gainXp;
    user.textLevel = getLevelFromXp(user.textXp);

    await saveUserData(guildId, userId, user);

    if (user.textLevel > oldLevel) {
        const roleName = await grantRewardRoles(client, message.guild, member, setup, user);
        await sendLevelUp(client, message.guild, member, user.textLevel, 'text', setup, roleName);
    }
}

// ─── Handle reaction XP ───────────────────────────────────────────────────────
async function handleReactionXp(client, reaction, user) {
    if (user.bot) return;
    const message = reaction.message;
    if (!message.guild) return;

    const guildId = message.guild.id;
    const userId  = user.id;
    const setup   = await getSetup(guildId);
    if (!setup.enabled) return;

    const member = await message.guild.members.fetch(userId).catch(() => null);
    if (!member) return;
    if (isExcluded(setup, member, message.channel.id)) return;

    const { user: u } = await getUserData(guildId, userId);
    const now = Date.now();
    const cooldownMs = (setup.xpReaction.cooldown || 60) * 1000;

    if (now - (u.lastReaction || 0) < cooldownMs) return;
    u.lastReaction = now;

    const rawXp  = Math.floor(Math.random() * (setup.xpReaction.max - setup.xpReaction.min + 1)) + setup.xpReaction.min;
    const gainXp = applyMultipliers(rawXp, setup, member, message.channel.id);

    const oldLevel = u.reactionLevel;
    u.reactionXp   += gainXp;
    u.reactionLevel = getLevelFromXp(u.reactionXp);

    await saveUserData(guildId, userId, u);

    if (u.reactionLevel > oldLevel) {
        const roleName = await grantRewardRoles(client, message.guild, member, setup, u);
        await sendLevelUp(client, message.guild, member, u.reactionLevel, 'reaction', setup, roleName);
    }
}

// ─── Voice XP tracker ─────────────────────────────────────────────────────────
// Maps guildId → { userId → joinedAt }
const voiceTracker = new Map();

function handleVoiceStateUpdate(oldState, newState) {
    const userId  = newState.id;
    const guildId = (newState.guild || oldState.guild)?.id;
    if (!guildId) return;

    if (!voiceTracker.has(guildId)) voiceTracker.set(guildId, new Map());
    const guildTracker = voiceTracker.get(guildId);

    const joinedChannel = newState.channelId && !oldState.channelId;
    const leftChannel   = !newState.channelId && oldState.channelId;
    const switched      = newState.channelId && oldState.channelId && newState.channelId !== oldState.channelId;

    if (joinedChannel || switched) {
        guildTracker.set(userId, { channelId: newState.channelId, since: Date.now() });
    }
    if (leftChannel || switched) {
        guildTracker.delete(userId);
    }
}

// ─── Voice XP interval (every 60s) ───────────────────────────────────────────
async function tickVoiceXp(client) {
    for (const [guildId, guildTracker] of voiceTracker.entries()) {
        if (guildTracker.size === 0) continue;
        const setup = await getSetup(guildId);
        if (!setup.enabled) continue;

        const guild = client.guilds.cache.get(guildId);
        if (!guild) continue;

        for (const [userId, info] of guildTracker.entries()) {
            if (isVoiceExcluded(setup, info.channelId)) continue;

            const member = guild.members.cache.get(userId);
            if (!member || member.user.bot) continue;
            if (isExcluded(setup, member, info.channelId)) continue;

            // Must have at least one other non-bot user in channel
            const voiceChannel = guild.channels.cache.get(info.channelId);
            if (!voiceChannel) continue;
            const realMembers = voiceChannel.members.filter(m => !m.user.bot);
            if (realMembers.size < 1) continue;

            const { user } = await getUserData(guildId, userId);
            const rawXp  = Math.floor(Math.random() * (setup.xpVoice.max - setup.xpVoice.min + 1)) + setup.xpVoice.min;
            const gainXp = applyMultipliers(rawXp, setup, member, info.channelId);

            const oldLevel = user.voiceLevel;
            user.voiceXp   += gainXp;
            user.voiceLevel = getLevelFromXp(user.voiceXp);
            await saveUserData(guildId, userId, user);

            if (user.voiceLevel > oldLevel) {
                const roleName = await grantRewardRoles(client, guild, member, setup, user);
                await sendLevelUp(client, guild, member, user.voiceLevel, 'voice', setup, roleName);
            }

            // Update tracker time
            info.since = Date.now();
        }
    }
}

// ─── Init ─────────────────────────────────────────────────────────────────────
function init(client) {
    // Text XP
    client.on('messageCreate', msg => {
        handleTextXp(client, msg).catch(e => console.error('[Level] textXp error:', e.message));
    });

    // Reaction XP
    client.on('messageReactionAdd', (reaction, user) => {
        handleReactionXp(client, reaction, user).catch(e => console.error('[Level] reactionXp error:', e.message));
    });

    // Voice tracking
    client.on('voiceStateUpdate', (oldState, newState) => {
        handleVoiceStateUpdate(oldState, newState);
    });

    // Voice XP every 60 seconds
    setInterval(() => {
        tickVoiceXp(client).catch(e => console.error('[Level] voiceXp tick error:', e.message));
    }, 60_000);

    console.log('[Level] ✅ Level system initialized');
}

module.exports = { init, getLevelFromXp, xpForLevel, getUserData, getSetup, saveUserData };
