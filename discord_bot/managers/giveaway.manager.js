const { getRepos } = require('../services/db');
const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ContainerBuilder,
    TextDisplayBuilder,
    SectionBuilder,
    ThumbnailBuilder,
    SeparatorBuilder,
    MessageFlags,
} = require('discord.js');

async function loadGiveaways() {
    return getRepos().jsonDocumentRepo.getOrDefault('giveaways', 'active', {});
}

async function saveGiveaways(data) {
    await getRepos().jsonDocumentRepo.save('giveaways', 'active', data);
}

async function loadEndedGiveaways() {
    return getRepos().jsonDocumentRepo.getOrDefault('giveaways', 'ended', {});
}

async function saveEndedGiveaways(data) {
    await getRepos().jsonDocumentRepo.save('giveaways', 'ended', data);
}

function gKey(guildId, messageId) {
    return `${guildId}_${messageId}`;
}

/**
 * Format requirements block into markdown.
 */
function formatRequirementsMarkdown(reqs, requiredRoleId) {
    if (!reqs && !requiredRoleId) return '';
    const r = reqs || {};
    const lines = [];
    if (r.minInvites > 0) {
        lines.push(`• ✉️ **الدعوات المطلوبة:** ${r.minInvites} دعوة أو أكثر`);
    }
    if (r.minAccountAgeDays > 0) {
        lines.push(`• ⏳ **عمر الحساب:** ${r.minAccountAgeDays} يوم على الأقل`);
    }
    if (r.minServerDays > 0) {
        lines.push(`• 🛡️ **التواجد في السيرفر:** ${r.minServerDays} يوم على الأقل`);
    }
    const role = r.requiredRoleId || requiredRoleId;
    if (role) {
        lines.push(`• 🎖️ **الرتبة المطلوبة:** <@&${role}>`);
    }
    if (lines.length === 0) return '';
    return `\n\n📋 **شروط المشاركة في السحب:**\n${lines.join('\n')}`;
}

/**
 * Build active giveaway payload (supports both Components V2 and Classic Embed).
 * Strictly renders EITHER Reaction OR Button — never both.
 */
async function buildActiveGiveawayPayload(g, guildIconUrl) {
    let customConfig = null;
    try {
        const { getCustomMessagesConfig } = require('../ActionTools/custom-messages-cache');
        customConfig = await getCustomMessagesConfig(g.guildId);
    } catch {
        customConfig = null;
    }
    const giveawayCfg = customConfig?.giveaway || {
        entryMode: 'reaction',
        embedColor: '#5865F2',
        embedTitle: '## 🎉  G I V E A W A Y  🎉',
        embedDescription: `> 🏆 **الجائزة:** {prize}\n> 🎟️ **المشاركون:** **{participants_count}** شخص\n> 🏅 **عدد الفائزين:** **{winners_count}**\n> ⏰ **ينتهي:** {ends_at_relative}\n> 👤 **بواسطة:** {host}`,
        buttonLabel: 'شارك',
        buttonColor: 'Primary',
        buttonEmoji: '🎉',
    };

    const entryMode = g.entryMode || giveawayCfg.entryMode || 'reaction';
    const endTs = Math.floor((g.endTime || (g.endsAt ? new Date(g.endsAt).getTime() : Date.now())) / 1000);
    const hostStr = g.hostedBy || g.hostId ? `<@${g.hostedBy || g.hostId}>` : (g.hostTag || 'الإدارة');
    const participantsCount = (g.participants || []).length;

    const reqsText = formatRequirementsMarkdown(g.requirements, g.requiredRoleId);

    const vars = {
        prize: g.prize || 'جائزة',
        winners: String(g.winnersCount || g.winners || 1),
        winners_count: String(g.winnersCount || g.winners || 1),
        participants_count: String(participantsCount),
        ends_at_relative: `<t:${endTs}:R>`,
        ends_at_full: `<t:${endTs}:f>`,
        endsAt: `<t:${endTs}:R>`,
        host: hostStr,
        channel: `<#${g.channelId}>`,
    };

    // 1. Dashboard-authored message template (giveaways_settings)
    let tpl = null;
    try {
        const repos = getRepos();
        const stored = await repos.jsonDocumentRepo.getOrDefault('giveaways_settings', g.guildId, {});
        tpl = stored && stored.messageTemplate && stored.messageTemplate.mode ? stored.messageTemplate : null;
    } catch { /* ignore */ }

    let isComponentsV2 = true;
    let container = null;
    let embed = null;

    const colorInt = giveawayCfg.embedColor ? parseInt(giveawayCfg.embedColor.replace('#', ''), 16) : 0x5865F2;
    const resolvedColor = isNaN(colorInt) ? 0x5865F2 : colorInt;

    if (tpl) {
        try {
            const { buildDiscordMessagePayload } = require('../ActionTools/components-v2-renderer');
            const renderedTpl = { ...tpl, isComponentsV2: tpl.mode === 'v2' };
            if (reqsText && renderedTpl.description) {
                renderedTpl.description += reqsText;
            }
            const payload = buildDiscordMessagePayload(renderedTpl, vars, `## 🎉 ${g.prize}`);
            if (payload.flags) {
                const foundContainer = (payload.components || []).find((c) => c?.type === 17) || payload.components?.[0];
                if (foundContainer) {
                    isComponentsV2 = true;
                    container = foundContainer;
                }
            } else if (payload.embeds?.length) {
                isComponentsV2 = false;
                embed = payload.embeds[0];
            } else if (payload.content) {
                isComponentsV2 = false;
                embed = { description: payload.content, color: resolvedColor };
            }
        } catch { /* fallback */ }
    }

    if (!container && !embed) {
        let desc = giveawayCfg.embedDescription || '';
        desc = desc
            .replace(/\{prize\}/gi, g.prize)
            .replace(/\{participants_count\}/gi, String(participantsCount))
            .replace(/\{winners_count\}/gi, String(g.winnersCount || g.winners || 1))
            .replace(/\{ends_at_relative\}/gi, `<t:${endTs}:R>`)
            .replace(/\{ends_at_full\}/gi, `<t:${endTs}:f>`)
            .replace(/\{host\}/gi, hostStr);

        if (reqsText) {
            desc += reqsText;
        }

        if (giveawayCfg.isComponentsV2 === false) {
            isComponentsV2 = false;
            embed = {
                title: (giveawayCfg.embedTitle || '🎉  G I V E A W A Y  🎉').replace(/## /g, ''),
                description: desc,
                color: resolvedColor,
            };
            if (guildIconUrl) embed.thumbnail = { url: guildIconUrl };
        } else {
            isComponentsV2 = true;
            container = new ContainerBuilder().setAccentColor(resolvedColor);
            const embedTitle = giveawayCfg.embedTitle || '## 🎉  G I V E A W A Y  🎉';
            if (guildIconUrl) {
                container.addSectionComponents(
                    new SectionBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(embedTitle))
                        .setThumbnailAccessory(new ThumbnailBuilder().setURL(guildIconUrl))
                );
            } else {
                container.addTextDisplayComponents(new TextDisplayBuilder().setContent(embedTitle));
            }
            container.addSeparatorComponents(s => s.setSpacing(1))
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(desc));
        }
    }

    // Components (Button ONLY if entryMode === 'button')
    const components = [];
    if (entryMode === 'button') {
        const btnStyleMap = { Primary: ButtonStyle.Primary, Secondary: ButtonStyle.Secondary, Success: ButtonStyle.Success, Danger: ButtonStyle.Danger };
        const btnStyle = btnStyleMap[giveawayCfg.buttonColor] || ButtonStyle.Primary;
        const button = new ButtonBuilder()
            .setCustomId('giveaway_entry')
            .setLabel(`${giveawayCfg.buttonLabel || 'شارك'} (${participantsCount})`)
            .setStyle(btnStyle);
        if (giveawayCfg.buttonEmoji) {
            button.setEmoji(giveawayCfg.buttonEmoji);
        }
        components.push(new ActionRowBuilder().addComponents(button));
    }

    return {
        isComponentsV2,
        container,
        embed,
        components,
        entryMode,
    };
}

/**
 * Backward-compatible helper that returns Container or Embed directly.
 */
async function buildActiveGiveawayContainer(g, guildIconUrl) {
    const payload = await buildActiveGiveawayPayload(g, guildIconUrl);
    return payload;
}

/**
 * Verify a member against all configured giveaway requirements.
 */
async function checkMemberEligibility(guild, userId, requirements) {
    if (!guild || !userId) return { eligible: false, reason: 'بيانات غير صالحة' };
    const member = await guild.members.fetch(userId).catch(() => null);
    if (!member) {
        return { eligible: false, reason: 'العضو لم يعد موجوداً في السيرفر' };
    }

    const reqs = requirements || {};

    // 1. Check account age in days
    if (reqs.minAccountAgeDays && reqs.minAccountAgeDays > 0) {
        const accountAgeDays = (Date.now() - member.user.createdTimestamp) / (1000 * 60 * 60 * 24);
        if (accountAgeDays < reqs.minAccountAgeDays) {
            return {
                eligible: false,
                reason: `عمر حساب الديسكورد (${Math.floor(accountAgeDays)} يوم) أقل من المطلوب (${reqs.minAccountAgeDays} يوم)`,
                details: { actual: Math.floor(accountAgeDays), required: reqs.minAccountAgeDays },
            };
        }
    }

    // 2. Check server membership duration in days
    if (reqs.minServerDays && reqs.minServerDays > 0) {
        const joinedDays = (Date.now() - (member.joinedTimestamp || Date.now())) / (1000 * 60 * 60 * 24);
        if (joinedDays < reqs.minServerDays) {
            return {
                eligible: false,
                reason: `مدة التواجد في السيرفر (${Math.floor(joinedDays)} يوم) أقل من المطلوب (${reqs.minServerDays} يوم)`,
                details: { actual: Math.floor(joinedDays), required: reqs.minServerDays },
            };
        }
    }

    // 3. Check required role
    const requiredRole = reqs.requiredRoleId;
    if (requiredRole) {
        if (!member.roles.cache.has(requiredRole)) {
            return {
                eligible: false,
                reason: `لا يملك الرتبة المطلوبة <@&${requiredRole}>`,
                details: { requiredRole },
            };
        }
    }

    // 4. Check invites
    if (reqs.minInvites && reqs.minInvites > 0) {
        let userInvites = 0;
        try {
            const guildInvites = await guild.invites.fetch().catch(() => null);
            if (guildInvites) {
                userInvites = guildInvites
                    .filter((inv) => inv.inviter && inv.inviter.id === userId)
                    .reduce((acc, cur) => acc + (cur.uses || 0), 0);
            }
        } catch (err) {
            console.warn('[Giveaway] Failed to fetch server invites:', err.message);
        }

        if (userInvites < reqs.minInvites) {
            return {
                eligible: false,
                reason: `عدد الدعوات (${userInvites}) أقل من المطلوب (${reqs.minInvites} دعوة)`,
                details: { actual: userInvites, required: reqs.minInvites },
            };
        }
    }

    return { eligible: true, member, user: member.user };
}

/**
 * Filter pool and pick winners adhering to auto-reroll option.
 */
async function pickEligibleWinners(guild, candidateIds, winnersCount, requirements, autoRerollIneligible = true) {
    const pool = [...new Set(candidateIds)].sort(() => Math.random() - 0.5);
    const winners = [];
    const disqualified = [];

    while (pool.length > 0 && winners.length < winnersCount) {
        const candidateId = pool.shift();
        const check = await checkMemberEligibility(guild, candidateId, requirements);

        if (check.eligible) {
            winners.push({
                id: candidateId,
                username: check.user.username,
                avatar: check.user.displayAvatarURL?.() || undefined,
            });
        } else {
            const memberObj = guild.members.cache.get(candidateId);
            disqualified.push({
                id: candidateId,
                username: memberObj?.user?.username || candidateId,
                reason: check.reason,
            });

            // If auto-reroll is disabled, do NOT pick an alternative candidate!
            if (!autoRerollIneligible) {
                break;
            }
        }
    }

    return { winners, disqualified };
}

/**
 * End a giveaway and handle winner determination, requirements, and notifications.
 */
async function endGiveaway(client, key, options = {}) {
    const allActive = await loadGiveaways();
    const g = allActive[key];
    if (!g || g.ended) return;

    g.ended = true;
    await saveGiveaways(allActive);

    const guild = client.guilds.cache.get(g.guildId);
    if (!guild) return;

    const channel = guild.channels.cache.get(g.channelId);
    if (!channel) return;

    const messageId = g.messageId || key.split('_')[1];
    const message = messageId ? await channel.messages.fetch(messageId).catch(() => null) : null;

    // Collect all candidate user IDs
    let candidateIds = Array.isArray(g.participants) ? [...g.participants] : [];

    // If entryMode was reaction (or fallback), also check reactions on message
    if (message && message.reactions) {
        const reactionEmoji = g.emoji || '🎉';
        const reaction = message.reactions.cache.find(
            (r) => r.emoji.name === reactionEmoji || r.emoji.name === '🎉'
        );
        if (reaction) {
            try {
                const users = await reaction.users.fetch();
                const fetchedIds = users.filter((u) => !u.bot && u.id !== client.user.id).map((u) => u.id);
                candidateIds = [...new Set([...candidateIds, ...fetchedIds])];
            } catch (e) {
                console.warn('[Giveaway] Failed fetching reaction users:', e.message);
            }
        }
    }

    // Filter out bots
    candidateIds = candidateIds.filter((id) => id !== client.user.id);

    // Read settings & requirements
    const repos = getRepos();
    let settings = {};
    try {
        settings = await repos.jsonDocumentRepo.getOrDefault('giveaways_settings', g.guildId, {});
    } catch { /* ignore */ }

    let customConfig = null;
    try {
        const { getCustomMessagesConfig } = require('../ActionTools/custom-messages-cache');
        customConfig = await getCustomMessagesConfig(g.guildId);
    } catch { /* ignore */ }

    const giveawayCfg = customConfig?.giveaway || {};
    const embedColor = giveawayCfg.embedColor ? parseInt(giveawayCfg.embedColor.replace('#', ''), 16) : 0x5865F2;
    const resolvedColor = isNaN(embedColor) ? 0x5865F2 : embedColor;

    const autoReroll = options.autoRerollIneligible !== undefined
        ? options.autoRerollIneligible
        : (g.autoRerollIneligible !== undefined
            ? g.autoRerollIneligible
            : (settings.features?.autoRerollIneligible !== undefined ? settings.features.autoRerollIneligible : true));

    const targetWinnersCount = Math.max(1, g.winnersCount || g.winners || 1);

    const { winners, disqualified } = await pickEligibleWinners(
        guild,
        candidateIds,
        targetWinnersCount,
        g.requirements,
        autoReroll
    );

    const winnerMentions = winners.length > 0 ? winners.map((w) => `<@${w.id}>`).join(', ') : 'لا يوجد فائزون';

    // Build ended description
    let endedDesc = giveawayCfg.endedDescription || '> 🏆 **الجائزة:** {prize}\n> 🎊 **الفائزون:** {winners}\n> 🎟️ **المشاركون:** {participants_count} شخص\n> 👤 **بواسطة:** {host}';
    endedDesc = endedDesc
        .replace(/\{prize\}/gi, g.prize)
        .replace(/\{winners\}/gi, winnerMentions)
        .replace(/\{participants_count\}/gi, String(candidateIds.length))
        .replace(/\{host\}/gi, g.hostedBy ? `<@${g.hostedBy}>` : (g.hostTag || 'الإدارة'));

    // Append note about disqualified members if any
    if (disqualified.length > 0) {
        const disqSummary = disqualified.map((d) => `• <@${d.id}>: ${d.reason}`).join('\n');
        if (autoReroll) {
            endedDesc += `\n\n⚠️ **أعضاء تم استبعادهم لعدم استيفاء الشروط (تم اختيار بديل تلقائياً):**\n${disqSummary}`;
        } else {
            endedDesc += `\n\n⚠️ **تم استبعاد عضو لعدم استيفاء الشروط:**\n${disqSummary}\n-# 💡 يمكن للإدارة أو طلب دروكس إعادة السحب لاختيار فائز جديد.`;
        }
    }

    const endedTitle = giveawayCfg.endedTitle || '## 🎉 انتهت الهدية!';

    // Edit original message
    if (message && typeof message.edit === 'function') {
        try {
            if (giveawayCfg.isComponentsV2 === false) {
                const embed = {
                    title: endedTitle.replace(/## /g, ''),
                    description: `${endedDesc}\n\n🎉 انتهى السحب!`,
                    color: resolvedColor,
                    timestamp: new Date().toISOString(),
                };
                await message.edit({ embeds: [embed], components: [] });
            } else {
                const endedContainer = new ContainerBuilder()
                    .setAccentColor(resolvedColor)
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(endedTitle))
                    .addSeparatorComponents((s) => s.setSpacing(1))
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(endedDesc))
                    .addSeparatorComponents((s) => s.setSpacing(1))
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent('-# 🏁 انتهت الهدية رسمياً!'));
                await message.edit({ components: [endedContainer], flags: MessageFlags.IsComponentsV2 });
            }
        } catch (err) {
            console.warn('[Giveaway] Failed editing giveaway message to ended state:', err.message);
        }
    }

    // Public announcement in channel
    try {
        if (winners.length > 0) {
            await channel.send(`🎉 **ألف مبروك!** ${winnerMentions} فزتم بـ **${g.prize}**! 🎁`);
        } else if (disqualified.length > 0 && !autoReroll) {
            await channel.send(`⚠️ **انتهى السحب دون فائز مؤهل:** تم استبعاد المتسابق لعدم استيفاء الشروط. يمكن للمشرفين أو طلب دروكس إعادة السحب.`);
        } else {
            await channel.send(`😔 **انتهى السحب على ${g.prize}** دون مشاركين مؤهلين.`);
        }
    } catch (err) {
        console.warn('[Giveaway] Failed sending announcement:', err.message);
    }

    // DM winners if enabled
    if (settings.features?.dmWinners !== false && winners.length > 0) {
        for (const w of winners) {
            try {
                const m = await guild.members.fetch(w.id).catch(() => null);
                if (m) {
                    await m.send(`🎉 **تهانينا!** لقد فزت بـ **${g.prize}** في سيرفر **${guild.name}**! 🎁`).catch(() => {});
                }
            } catch { /* ignore */ }
        }
    }

    // Archive into ended document & remove from active
    delete allActive[key];
    await saveGiveaways(allActive);

    try {
        const allEnded = await loadEndedGiveaways();
        allEnded[key] = {
            ...g,
            ended: true,
            endedAt: new Date().toISOString(),
            winners,
            disqualified,
            participantsCount: candidateIds.length,
            status: 'ended',
        };
        await saveEndedGiveaways(allEnded);
    } catch (err) {
        console.error('[Giveaway] Failed archiving ended giveaway:', err.message);
    }

    return { winners, disqualified };
}

/**
 * Reroll giveaway with requirements checking.
 */
async function rerollGiveaway(client, guildId, messageId, options = {}) {
    const key = gKey(guildId, messageId);
    const allEnded = await loadEndedGiveaways();
    let g = allEnded[key];

    if (!g) {
        const allActive = await loadGiveaways();
        g = allActive[key];
    }
    if (!g) {
        throw new Error('لم يتم العثور على سجل السحب');
    }

    const guild = client.guilds.cache.get(guildId);
    if (!guild) throw new Error('السيرفر غير متاح');

    const channel = guild.channels.cache.get(g.channelId);
    if (!channel) throw new Error('القناة غير موجودة');

    let candidateIds = Array.isArray(g.participants) ? [...g.participants] : [];
    const message = await channel.messages.fetch(messageId).catch(() => null);
    if (message && message.reactions) {
        const reactionEmoji = g.emoji || '🎉';
        const reaction = message.reactions.cache.find(
            (r) => r.emoji.name === reactionEmoji || r.emoji.name === '🎉'
        );
        if (reaction) {
            try {
                const users = await reaction.users.fetch();
                const fetchedIds = users.filter((u) => !u.bot && u.id !== client.user.id).map((u) => u.id);
                candidateIds = [...new Set([...candidateIds, ...fetchedIds])];
            } catch { /* ignore */ }
        }
    }

    candidateIds = candidateIds.filter((id) => id !== client.user.id);
    // Exclude current winners if any
    const prevWinnerIds = (g.winners || []).map((w) => w.id);
    const eligiblePool = candidateIds.filter((id) => !prevWinnerIds.includes(id));

    if (eligiblePool.length === 0) {
        throw new Error('لا يوجد متسابقون إضافيون لإعادة السحب');
    }

    const autoReroll = options.autoRerollIneligible !== undefined ? options.autoRerollIneligible : true;
    const { winners, disqualified } = await pickEligibleWinners(
        guild,
        eligiblePool,
        1,
        g.requirements,
        autoReroll
    );

    if (winners.length === 0) {
        if (disqualified.length > 0) {
            throw new Error(`تعذر اختيار فائز: لم يستوفِ المتسابق الشروط (${disqualified[0].reason})`);
        }
        throw new Error('لم يتم العثور على فائز مؤهل');
    }

    const newWinner = winners[0];
    await channel.send(`🎲 **إعادة السحب!** الفائز الجديد بـ **${g.prize}** هو <@${newWinner.id}>! 🎉`);

    // Update stored record
    if (allEnded[key]) {
        allEnded[key].winners = [newWinner];
        await saveEndedGiveaways(allEnded);
    }

    return { winner: newWinner, disqualified };
}

/**
 * Handle reaction addition/removal on giveaway messages.
 */
async function handleGiveawayReaction(reaction, user, added) {
    if (user.bot) return;
    const guildId = reaction.message.guild?.id;
    const messageId = reaction.message.id;
    if (!guildId || !messageId) return;

    let customConfig = null;
    try {
        const { getCustomMessagesConfig } = require('../ActionTools/custom-messages-cache');
        customConfig = await getCustomMessagesConfig(guildId);
    } catch { /* ignore */ }

    const giveawayCfg = customConfig?.giveaway || {};
    const reactionEmoji = giveawayCfg.buttonEmoji || '🎉';
    if (reaction.emoji.name !== reactionEmoji && reaction.emoji.name !== '🎉') return;

    const data = await loadGiveaways();
    const key = Object.keys(data).find(
        (k) => k === gKey(guildId, messageId) || (data[k] && data[k].messageId === messageId)
    ) || gKey(guildId, messageId);

    const g = data[key];
    if (!g || g.ended) return;

    // If entryMode is button only, ignore reaction entries
    if (g.entryMode === 'button') return;

    if (!Array.isArray(g.participants)) g.participants = [];

    if (added) {
        if (!g.participants.includes(user.id)) g.participants.push(user.id);
    } else {
        g.participants = g.participants.filter((uid) => uid !== user.id);
    }
    await saveGiveaways(data);
}

/**
 * Initialize active giveaways on bot boot.
 */
async function initGiveaways(client) {
    const data = await loadGiveaways();
    let count = 0;
    for (const [key, g] of Object.entries(data)) {
        if (g.ended) continue;
        const remaining = Math.max((g.endTime || (g.endsAt ? new Date(g.endsAt).getTime() : Date.now())) - Date.now(), 0);
        setTimeout(() => endGiveaway(client, key).catch(() => {}), remaining);
        count++;
    }
    if (count > 0) {
        console.log(`[Giveaway] ✅ Restored ${count} active giveaway timer(s)`);
    }
}

module.exports = {
    loadGiveaways,
    saveGiveaways,
    loadEndedGiveaways,
    saveEndedGiveaways,
    gKey,
    formatRequirementsMarkdown,
    buildActiveGiveawayPayload,
    buildActiveGiveawayContainer,
    checkMemberEligibility,
    pickEligibleWinners,
    endGiveaway,
    rerollGiveaway,
    handleGiveawayReaction,
    initGiveaways,
};
