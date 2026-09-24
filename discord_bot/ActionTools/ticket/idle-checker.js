const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
} = require('discord.js');
const { loadTickets, saveGuildState, resolveConfig } = require('./utils');
const { sendCloseDM, sendLogToLogChannel } = require('./log-dm');

// ── Cloud DB Migration: BullMQ repeatable job support ────────────────────────
let cleanupQueue = null;
let withLock = null;
try {
    const queuesModule = require('../../../server/queues/setup.js');
    cleanupQueue = queuesModule.cleanupQueue;
} catch { /* not yet available */ }
try {
    withLock = require('../../../shared/redis/locks.js').withLock;
} catch { /* not yet available */ }

async function updateLastMessage(guildId, channelId, userId) {
    const tickets = await loadTickets();
    const guildData = tickets[guildId];
    if (!guildData?.activeTickets?.[channelId]) return;

    const ticketData = guildData.activeTickets[channelId];
    const now = Date.now();
    const isOwner = ticketData.userId === userId;

    ticketData.lastMessageAt = now;

    if (isOwner) {
        ticketData.ownerLastMessageAt = now;
    } else {
        ticketData.ownerNotifiedAt = null;
        ticketData.supportRespondedAt = now;
        ticketData.idleWarnSent = false;
    }

    guildData.activeTickets[channelId] = ticketData;
    tickets[guildId] = guildData;
    await saveGuildState(guildId, guildData);
}

async function processGuildIdleTickets(client, guildId) {
    const run = async () => {
        const tickets = await loadTickets();
        const now = Date.now();
        const guildData = tickets[guildId];
        if (!guildData) return;

        const activeTickets = guildData.activeTickets || {};
        const guild = client.guilds.cache.get(guildId);
        if (!guild) return;

        const idleConfig = guildData.idleConfig;
        const idleEnabled = !idleConfig || idleConfig.enabled !== false;
        const IDLE_TIMEOUT = idleConfig?.timeoutMs || (2 * 60 * 60 * 1000);
        const OWNER_WAIT_NOTIFY = 30 * 60 * 1000;

        for (const [channelId, ticketData] of Object.entries(activeTickets)) {
            try {
                const channel = guild.channels.cache.get(channelId);
                if (!channel) {
                    delete activeTickets[channelId];
                    continue;
                }

                // The "auto_close" (إغلاق تلقائي) feature toggle now gates the
                // idle auto-close AND the owner-wait auto-close for its panel.
                // Panels saved before toggles existed (no features array)
                // keep the old always-on behavior.
                const { config: panelCfg } = resolveConfig(guildData, ticketData.panelId);
                const panelFeats = Array.isArray(panelCfg?.features) ? panelCfg.features : null;
                if (panelFeats && !panelFeats.includes('auto_close')) continue;

                const lastMsg = ticketData.lastMessageAt || ticketData.openedAt;
                const idleTime = now - lastMsg;

                if (idleEnabled && idleTime >= IDLE_TIMEOUT && !ticketData.closingDueToIdle) {
                    ticketData.closingDueToIdle = true;
                    activeTickets[channelId] = ticketData;
                    guildData.activeTickets = activeTickets;
                    tickets[guildId] = guildData;
                    await saveGuildState(guildId, guildData);

                    try {
                        await channel.send({ content: `⏰ **إغلاق تلقائي** — لم يكن هناك نشاط خلال **2 ساعة**. سيتم إغلاقها تلقائياً خلال **5 دقائق**.` });
                    } catch {}

                    setTimeout(async () => {
                        const fresh = await loadTickets();
                        const td = fresh[guildId]?.activeTickets?.[channelId];
                        if (!td) return;
                        const lastCheck = td.lastMessageAt || td.openedAt;
                        if (Date.now() - lastCheck < IDLE_TIMEOUT) return;
                        try {
                            await sendCloseDM(client, td, channel.name, guild.name);
                            await sendLogToLogChannel(client, guild, fresh[guildId], td, channel);
                            await channel.delete();
                        } catch {}
                        if (fresh[guildId]?.activeTickets) {
                            delete fresh[guildId].activeTickets[channelId];
                            await saveGuildState(guildId, fresh[guildId]);
                        }
                    }, 5 * 60 * 1000);
                    continue;
                }

                const ownerLastMsg = ticketData.ownerLastMessageAt;
                const supportResponded = ticketData.supportRespondedAt;
                const ownerNotifiedAt = ticketData.ownerNotifiedAt;

                if (ownerLastMsg && (!supportResponded || ownerLastMsg > supportResponded) &&
                    (now - ownerLastMsg) >= OWNER_WAIT_NOTIFY && !ownerNotifiedAt) {
                    try {
                        const owner = await client.users.fetch(ticketData.userId).catch(() => null);
                        if (owner) {
                            const channelLink = `https://discord.com/channels/${guildId}/${channelId}`;
                            const linkBtn = new ButtonBuilder().setLabel('🔗 الذهاب للتذكرة').setStyle(ButtonStyle.Link).setURL(channelLink);
                            const linkRow = new ActionRowBuilder().addComponents(linkBtn);
                            const idleContainer = new ContainerBuilder()
                                .setAccentColor(0xFEE75C)
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(
                                        `## ⏳ تذكير بتذكرتك\n` +
                                        `لقد مضى **30 دقيقة** منذ رسالتك الأخيرة.\n` +
                                        `إذا لم يتم الرد عليك خلال **30 دقيقة** إضافية، سيتم إغلاق التذكرة تلقائياً.`
                                    )
                                )
                                .addActionRowComponents(linkRow);
                            await owner.send({ components: [idleContainer], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
                        }
                    } catch {}

                    ticketData.ownerNotifiedAt = now;
                    activeTickets[channelId] = ticketData;
                    guildData.activeTickets = activeTickets;
                    tickets[guildId] = guildData;
                    await saveGuildState(guildId, guildData);

                    setTimeout(async () => {
                        const fresh = await loadTickets();
                        const td = fresh[guildId]?.activeTickets?.[channelId];
                        if (!td) return;
                        const freshSupport = td.supportRespondedAt;
                        const freshOwner = td.ownerLastMessageAt;
                        if (freshSupport && freshSupport > (freshOwner || 0)) return;
                        if (freshSupport && freshSupport > now) return;
                        try {
                            const ch = guild.channels.cache.get(channelId);
                            if (ch) {
                                await ch.send({ content: '🔒 **إغلاق تلقائي** — انتهت مهلة الرد. يتم إغلاق التذكرة...' }).catch(() => {});
                                await sendCloseDM(client, td, ch.name, guild.name);
                                await sendLogToLogChannel(client, guild, fresh[guildId], td, ch);
                                await ch.delete().catch(() => {});
                            }
                        } catch {}
                        if (fresh[guildId]?.activeTickets) {
                            delete fresh[guildId].activeTickets[channelId];
                            await saveGuildState(guildId, fresh[guildId]);
                        }
                    }, OWNER_WAIT_NOTIFY);
                }
            } catch (e) {
                console.error(`[IdleChecker] Error for channel ${channelId}:`, e.message);
            }
        }

        guildData.activeTickets = activeTickets;
        tickets[guildId] = guildData;
        // Guild-scoped write — the old whole-map saveTickets(tickets) here
        // re-persisted a potentially stale snapshot of EVERY row every sweep,
        // clobbering/deleting concurrent writes from other flows and guilds.
        await saveGuildState(guildId, guildData);
    };

    // Use distributed lock if available, else run directly
    if (withLock) {
        try {
            await withLock(`ticket-idle:${guildId}`, 30000, run);
        } catch {
            // Lock busy — another instance handling this guild
        }
    } else {
        await run();
    }
}

function startIdleChecker(client) {
    const CHECK_INTERVAL = 5 * 60 * 1000;

    // Register BullMQ repeatable job if queue is available
    if (cleanupQueue) {
        // Enqueue one repeatable job per guild dynamically when needed
        console.log('[Ticket] Idle checker using BullMQ cleanup queue');
    }

    // Fallback: local interval (single-instance only)
    setInterval(async () => {
        const tickets = await loadTickets();
        // Only real guild-state rows (keyed by guildId) — panel config rows
        // share this namespace and must never be treated as guilds.
        const guildIds = Object.keys(tickets).filter((k) => {
            const g = tickets[k];
            return g && typeof g === 'object' &&
                (g.activeTickets || g.staffPoints || g.lastClosedTickets || g.configs || g.config || g.idleConfig);
        });
        for (const guildId of guildIds) {
            try {
                await processGuildIdleTickets(client, guildId);
            } catch (e) {
                console.error(`[IdleChecker] guild ${guildId}:`, e.message);
            }
        }
    }, CHECK_INTERVAL);

    console.log('[Ticket] Idle checker started (5min interval, lock-per-guild)');
}

/** Register a BullMQ repeatable job for a specific guild's idle check. */
async function scheduleGuildIdleJob(guildId) {
    if (!cleanupQueue) return;
    const jobId = `ticket-idle:${guildId}`;
    await cleanupQueue.add(
        'ticket-idle',
        { guildId },
        {
            jobId,
            repeat: { every: 5 * 60 * 1000 },
            removeOnComplete: { count: 10 },
        }
    );
}

/**
 * Immediate cleanup when a ticket channel disappears (manual delete, category
 * purge, failed-flow rollback). Without this the stale activeTickets entry
 * keeps blocking the owner from opening a new ticket ("لديك تذكرة مفتوحة
 * بالفعل") until the next 5-minute idle sweep.
 */
function registerChannelDeleteGuard(client) {
    client.on('channelDelete', async (channel) => {
        try {
            const guildId = channel?.guild?.id;
            if (!guildId) return;
            const channelId = channel.id;

            const tickets = await loadTickets();
            const active = tickets[guildId]?.activeTickets;
            if (!active || !active[channelId]) return;

            delete active[channelId];
            await saveGuildState(guildId, tickets[guildId]);
            console.log(`[Ticket] Pruned deleted channel ${channelId} from active tickets`);
        } catch (e) {
            console.error('[Ticket] channelDelete guard:', e.message);
        }
    });
}

module.exports = {
    updateLastMessage,
    startIdleChecker,
    scheduleGuildIdleJob,
    processGuildIdleTickets,
    registerChannelDeleteGuard,
};
