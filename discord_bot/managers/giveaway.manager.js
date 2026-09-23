const { getRepos } = require('../services/db');
const { mergeGiveawaySettings, normalizeEntryMode, resolveEffectiveRequirements } = require('../../shared/config/giveaways-defaults');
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
 * SINGLE SOURCE OF TRUTH for giveaway settings — the exact same shared
 * defaults + merge the dashboard uses (shared/config/giveaways-defaults).
 * Every renderer (dashboard REST, agent action, button re-render) now reads
 * the same template, colors, emoji and entry mode, so a giveaway created by
 * the AI agent looks identical to one created from the dashboard page.
 */
async function getMergedGiveawaySettings(guildId) {
    try {
        const stored = await getRepos().jsonDocumentRepo.getOrDefault('giveaways_settings', guildId, {});
        return mergeGiveawaySettings(stored);
    } catch {
        return mergeGiveawaySettings(null);
    }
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
 * Build active giveaway payload — unified with the dashboard renderer.
 * Reads the SAME giveaways_settings.messageTemplate + shared defaults the
 * dashboard's buildGiveawayMessage uses, so both creation paths (website and
 * AI agent) produce visually identical messages. Renders EITHER Reaction OR
 * Button — never both.
 */
async function buildActiveGiveawayPayload(g, guildIconUrl) {
    const settings = await getMergedGiveawaySettings(g.guildId);
    const tpl = settings.messageTemplate;
    const entryMode = normalizeEntryMode(g.entryMode || settings.defaults.entryMode, settings.defaults.entryMode || 'reaction');
    const endTs = Math.floor((g.endTime || (g.endsAt ? new Date(g.endsAt).getTime() : Date.now())) / 1000);
    const hostStr = g.hostTag || ((g.hostedBy || g.hostId) ? `<@${g.hostedBy || g.hostId}>` : 'الإدارة');
    const participantsCount = (g.participants || []).length;

    const reqsText = formatRequirementsMarkdown(g.requirements, g.requiredRoleId);

    // Same variable set the dashboard route feeds its renderer.
    const endsAtDiscord = `<t:${endTs}:R> (<t:${endTs}:f>)`;
    const vars = {
        prize: g.prize || 'جائزة',
        winners: String(g.winnersCount || g.winners || 1),
        winners_count: String(g.winnersCount || g.winners || 1),
        participants_count: String(participantsCount),
        ends_at_relative: `<t:${endTs}:R>`,
        ends_at_full: `<t:${endTs}:f>`,
        endsAt: endsAtDiscord,
        host: hostStr,
        channel: `<#${g.channelId}>`,
    };

    const ping = settings.features.pingEveryone ? '@everyone\n' : '';

    let isComponentsV2 = true;
    let container = null;
    let embed = null;
    let content;

    // Render the dashboard template through the shared components-v2-renderer
    // (same modes: v2 tree / text_only / image_only / classic embed).
    try {
        const { buildDiscordMessagePayload } = require('../ActionTools/components-v2-renderer');
        const tplData = {
            ...tpl,
            isComponentsV2: tpl.mode === 'v2',
            timestamp: g.endsAt, // mirror the dashboard's embed timestamp (endsAt)
        };
        // image_only mode: the dashboard composes title+description as the
        // message content beside the image embed — mirror that here.
        if (tpl.mode === 'image_only' && !tplData.content) {
            tplData.content = `🎉 **${tpl.title || ''}**\n${tpl.description || ''}`.trim();
        }
        if (reqsText && tplData.description) {
            tplData.description = `${tplData.description}${reqsText}`;
        } else if (reqsText) {
            tplData.description = reqsText;
        }
        const payload = buildDiscordMessagePayload(tplData, vars, `## 🎉 ${g.prize}`);
        if (payload.flags && (payload.components || []).length) {
            const foundContainer = payload.components.find((c) => c?.type === 17 || c?.toJSON?.().type === 17) || payload.components[0];
            if (foundContainer) {
                isComponentsV2 = true;
                container = foundContainer;
                // Mirror the dashboard: @everyone goes INSIDE the V2 container.
                if (settings.features.pingEveryone && container && Array.isArray(container.components)) {
                    container.components = [{ type: 10, content: '@everyone' }, ...container.components];
                }
            }
        } else if (payload.embeds?.length) {
            isComponentsV2 = false;
            embed = payload.embeds[0];
            content = payload.content;
        } else if (payload.content) {
            isComponentsV2 = false;
            content = payload.content;
        }
    } catch { /* fall through to the minimal fallback below */ }

    // Emergency fallback (renderer failure): minimal container with theme color.
    if (!container && !embed && !content) {
        const resolvedColor = hexToInt(settings.colors.active);
        container = new ContainerBuilder().setAccentColor(resolvedColor);
        const embedTitle = tpl.title ? `## ${tpl.title.replace(/^#+\s*/, '')}` : '## 🎉 GIVEAWAY';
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
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`🎁 **${g.prize || 'جائزة'}**\n🎟️ ${ctxParticipants(participantsCount)} · 🏅 ${g.winnersCount || g.winners || 1}\n⏰ <t:${endTs}:R>`));
    }

    // Entry buttons when entryMode is 'button' (legacy 'both' resolves to
    // 'button' via normalizeEntryMode; reaction mode seeds 🎉).
    const components = [];
    if (entryMode === 'button') {
        const btnStyleMap = { Primary: ButtonStyle.Primary, Secondary: ButtonStyle.Secondary, Success: ButtonStyle.Success, Danger: ButtonStyle.Danger };
        const btnStyle = btnStyleMap[settings.defaults.buttonColor] || ButtonStyle.Primary;
        const btnLabel = settings.defaults.buttonLabel || 'شارك في السحب';
        const joinBtn = new ButtonBuilder()
            .setCustomId('giveaway_entry')
            .setLabel(`${btnLabel} (${participantsCount})`)
            .setStyle(btnStyle);
        if (settings.defaults.emoji) {
            joinBtn.setEmoji(settings.defaults.emoji);
        }
        const participantsBtn = new ButtonBuilder()
            .setCustomId('giveaway_participants')
            .setLabel(`المشاركون (${participantsCount})`)
            .setStyle(ButtonStyle.Secondary);
        components.push(new ActionRowBuilder().addComponents(joinBtn, participantsBtn));
    }

    // content only applies to non-V2 payloads (V2 forbids message content).
    const outContent = isComponentsV2 ? undefined : [ping.trim(), content].filter(Boolean).join('\n') || undefined;

    return {
        isComponentsV2,
        container,
        embed,
        content: outContent,
        components,
        entryMode,
    };
}

function hexToInt(hex, fallback = 0x5865F2) {
    const n = parseInt(String(hex || '').replace('#', ''), 16);
    return Number.isFinite(n) ? n : fallback;
}

function ctxParticipants(n) {
    return `**${n}** مشارك`;
}

/**
 * Emojis that count as a giveaway entry reaction — unified across the
 * dashboard (defaults.emoji) and the bot (custom buttonEmoji) so joining by
 * reaction works no matter which system created the giveaway.
 */
async function acceptedReactionEmojis(guildId, g = null) {
    const accepted = new Set(['🎉']);
    try {
        const settings = await getMergedGiveawaySettings(guildId);
        if (settings.defaults.emoji) accepted.add(settings.defaults.emoji);
    } catch { /* ignore */ }
    try {
        const { getCustomMessagesConfig } = require('../ActionTools/custom-messages-cache');
        const cfg = (await getCustomMessagesConfig(guildId))?.giveaway;
        if (cfg?.buttonEmoji) accepted.add(cfg.buttonEmoji);
        if (cfg?.reactionEmoji) accepted.add(cfg.reactionEmoji);
    } catch { /* ignore */ }
    if (g && typeof g.emoji === 'string' && g.emoji) accepted.add(g.emoji);
    return accepted;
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

    // Collect all candidate user IDs (button participants are always counted;
    // reaction users are added later ONLY if the entry mode accepts reactions).
    let candidateIds = Array.isArray(g.participants) ? [...g.participants] : [];

    // Filter out bots
    candidateIds = candidateIds.filter((id) => id !== client.user.id);

    // Read settings & requirements
    const repos = getRepos();
    let settings = {};
    try {
        settings = await repos.jsonDocumentRepo.getOrDefault('giveaways_settings', g.guildId, {});
    } catch { /* ignore */ }

    const mergedSettings = await getMergedGiveawaySettings(g.guildId);
    let customConfig = null;
    try {
        const { getCustomMessagesConfig } = require('../ActionTools/custom-messages-cache');
        customConfig = await getCustomMessagesConfig(g.guildId);
    } catch { /* ignore */ }
    const giveawayCfg = customConfig?.giveaway || {};
    const resolvedColor = hexToInt(mergedSettings.colors.ended, 0x71717A);

    // EFFECTIVE entry mode — button-only giveaways must NOT count stray
    // reaction entries (that was the "joined via reaction instead of the
    // button" bug the user reported).
    const effectiveMode = normalizeEntryMode(g.entryMode || mergedSettings.defaults.entryMode, mergedSettings.defaults.entryMode || 'reaction');
    if (message && message.reactions && effectiveMode !== 'button') {
        const accepted = await acceptedReactionEmojis(g.guildId, g);
        const reaction = message.reactions.cache.find((r) => accepted.has(r.emoji.name));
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
        // Effective requirements: per-giveaway wins, else guild-wide
        // protections (min age / server days / invites) + required entry role.
        resolveEffectiveRequirements(g, mergedSettings),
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

    // Edit original message — match the message's ACTUAL format: a legacy
    // embed message edited with a V2 container (or vice versa) throws
    // MESSAGE_CANNOT_USE_LEGACY_FIELDS_WITH_COMPONENTS_V2 (seen in logs).
    if (message && typeof message.edit === 'function') {
        try {
            const isV2Message = !!(message.flags && typeof message.flags.has === 'function' && message.flags.has(MessageFlags.IsComponentsV2));
            if (isV2Message) {
                const endedContainer = new ContainerBuilder()
                    .setAccentColor(resolvedColor)
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(endedTitle))
                    .addSeparatorComponents((s) => s.setSpacing(1))
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(endedDesc))
                    .addSeparatorComponents((s) => s.setSpacing(1))
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent('-# 🏁 انتهت الهدية رسمياً!'));
                await message.edit({ content: null, embeds: [], components: [endedContainer], flags: MessageFlags.IsComponentsV2 });
            } else {
                const embed = {
                    title: endedTitle.replace(/## /g, ''),
                    description: `${endedDesc}\n\n🎉 انتهى السحب!`,
                    color: resolvedColor,
                    timestamp: new Date().toISOString(),
                };
                await message.edit({ content: message.content || undefined, embeds: [embed], components: [] });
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

    // Post to the configured logs channel (same behavior as the dashboard end route)
    try {
        const logsChannelId = mergedSettings.channels?.logs;
        if (logsChannelId && logsChannelId !== g.channelId) {
            const logsChannel = guild.channels.cache.get(logsChannelId);
            if (logsChannel && typeof logsChannel.send === 'function') {
                await logsChannel.send({
                    embeds: [{
                        title: `🏆 نتائج السحب: ${g.prize}`,
                        description: `**القناة:** <#${g.channelId}>\n**الفائزون:** ${winnerMentions}\n**المشاركون:** ${candidateIds.length}`,
                        color: resolvedColor,
                        timestamp: new Date().toISOString(),
                    }],
                });
            }
        }
    } catch (err) {
        console.warn('[Giveaway] Failed posting to logs channel:', err.message);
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
    // Respect the effective entry mode: button-only giveaways never count
    // reaction entries (same rule as endGiveaway).
    let rerollMode = 'reaction';
    try {
        const gvSettings = await getMergedGiveawaySettings(guildId);
        rerollMode = normalizeEntryMode(g.entryMode || gvSettings.defaults.entryMode, gvSettings.defaults.entryMode || 'reaction');
    } catch { /* keep reaction default */ }
    if (message && message.reactions && rerollMode !== 'button') {
        const accepted = await acceptedReactionEmojis(guildId, g);
        const reaction = message.reactions.cache.find((r) => accepted.has(r.emoji.name));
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

    // Accept the SAME emoji set regardless of who created the giveaway
    // (dashboard defaults.emoji, bot custom buttonEmoji, or the classic 🎉).
    const accepted = await acceptedReactionEmojis(guildId);
    if (!accepted.has(reaction.emoji.name)) return;

    const data = await loadGiveaways();
    const key = Object.keys(data).find(
        (k) => k === gKey(guildId, messageId) || (data[k] && data[k].messageId === messageId)
    ) || gKey(guildId, messageId);

    const g = data[key];
    if (!g || g.ended) return;

    // Resolve the EFFECTIVE entry mode: record value wins, else guild settings.
    const settings = await getMergedGiveawaySettings(guildId);
    const entryMode = normalizeEntryMode(g.entryMode || settings.defaults.entryMode, settings.defaults.entryMode || 'reaction');
    // Button-only giveaways never accept reaction entries.
    if (entryMode === 'button') return;

    if (!Array.isArray(g.participants)) g.participants = [];

    if (added) {
        if (g.participants.includes(user.id)) return;

        // Entry-time eligibility pre-check (per-giveaway requirements +
        // guild-wide protections + required entry role).
        const effReqs = resolveEffectiveRequirements(g, settings);
        if (effReqs && reaction.message.guild) {
            const check = await checkMemberEligibility(reaction.message.guild, user.id, effReqs);
            if (!check.eligible) {
                // Reject: remove the reaction and DM the reason (best-effort).
                await reaction.users.remove(user.id).catch(() => {});
                await user.send(`❌ لم يتم قبول مشاركتك في سحب **${g.prize}** في سيرفر **${reaction.message.guild.name}**:\n> ${check.reason}`).catch(() => {});
                return;
            }
        }

        g.participants.push(user.id);
    } else {
        g.participants = g.participants.filter((uid) => uid !== user.id);
    }
    await saveGiveaways(data);
}

/**
 * Initialize active giveaways on bot boot. Also HEALS drifted records: the
 * dashboard's end route marks `ended: true` inside the active document —
 * those are moved to the ended archive so both pages agree.
 */
async function initGiveaways(client) {
    const data = await loadGiveaways();
    let count = 0;
    let healed = 0;
    let endedDoc = null;
    for (const [key, g] of Object.entries(data)) {
        if (g.ended) {
            // Drifted: bot ended in place but the record stayed in the active doc.
            if (!endedDoc) endedDoc = await loadEndedGiveaways();
            endedDoc[key] = {
                ...g,
                status: 'ended',
                endedAt: g.endedAt || new Date().toISOString(),
            };
            delete data[key];
            healed++;
            continue;
        }
        const remaining = Math.max((g.endTime || (g.endsAt ? new Date(g.endsAt).getTime() : Date.now())) - Date.now(), 0);
        setTimeout(() => endGiveaway(client, key).catch(() => {}), remaining);
        count++;
    }
    if (healed > 0) {
        await saveEndedGiveaways(endedDoc);
        await saveGiveaways(data);
        console.log(`[Giveaway] 🧹 Healed ${healed} drifted ended record(s) into the ended archive`);
    }
    if (count > 0) {
        console.log(`[Giveaway] ✅ Restored ${count} active giveaway timer(s)`);
    }
}

/**
 * Schedule the end timer for ONE giveaway — used by the dashboard start
 * route (IPC GIVEAWAY_TIMER) so website-created giveaways end on time even
 * without a bot restart.
 */
async function scheduleGiveawayEnd(client, guildId, messageId, endTime) {
    if (!guildId || !messageId) return false;
    const key = gKey(guildId, messageId);
    const remaining = Math.max(Number(endTime || 0) - Date.now(), 0);
    setTimeout(() => endGiveaway(client, key).catch(() => {}), remaining);
    return true;
}

module.exports = {
    loadGiveaways,
    saveGiveaways,
    loadEndedGiveaways,
    saveEndedGiveaways,
    gKey,
    getMergedGiveawaySettings,
    acceptedReactionEmojis,
    formatRequirementsMarkdown,
    buildActiveGiveawayPayload,
    buildActiveGiveawayContainer,
    checkMemberEligibility,
    pickEligibleWinners,
    endGiveaway,
    rerollGiveaway,
    handleGiveawayReaction,
    initGiveaways,
    scheduleGiveawayEnd,
};
