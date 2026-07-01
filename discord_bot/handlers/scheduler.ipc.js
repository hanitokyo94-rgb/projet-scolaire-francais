'use strict';
/**
 * Handles RUN_SCHEDULED_TASK IPC messages from the server's BullMQ scheduler
 * worker. Each due task is dispatched here for execution inside the bot process
 * where all ActionTools + the NL agent loop live.
 */

const { ChannelType, PermissionFlagsBits } = require('discord.js');

/**
 * Build the same `serverContext` block message.handler.js feeds the agent, so a
 * scheduled agent task knows the owner id, channels, roles, and members. Without
 * it the model has no idea who "the owner" is or which channel ids exist, and it
 * replies with text instead of emitting tool calls.
 */
function buildServerContext(guild) {
    const channels = guild.channels.cache;
    const detailedChannels = channels.map(c => ({
        id: c.id, name: c.name,
        type: c.type === ChannelType.GuildCategory ? 'category' : (c.type === ChannelType.GuildText ? 'text' : 'voice'),
        parentId: c.parentId, position: c.position,
    }));
    const roles = guild.roles.cache.map(r => ({ id: r.id, name: r.name, color: r.hexColor }));
    let membersInfo = [];
    try {
        membersInfo = guild.members.cache
            .map(m => ({ id: m.id, username: m.user.username, displayName: m.displayName, tag: m.user.tag || m.user.username, bot: m.user.bot, roles: m.roles.cache.filter(r => r.id !== guild.id).map(r => r.name).slice(0, 5) }))
            .filter(m => !m.bot).slice(0, 50);
    } catch { /* members may not be cached */ }

    const systemChannel = guild.systemChannel
        || channels.find(c => c.type === ChannelType.GuildText && c.permissionsFor(guild.members.me)?.has(PermissionFlagsBits.SendMessages));

    return {
        name: guild.name, guildId: guild.id, guildOwnerId: guild.ownerId,
        memberCount: guild.memberCount,
        currentChannelId: systemChannel?.id || '',
        currentChannelName: systemChannel?.name || 'general',
        // The scheduler runs with full admin authority (acts as the server owner).
        currentUserId: guild.ownerId,
        currentUserName: 'Scheduler',
        currentUserDisplayName: 'Scheduler',
        botHasAdmin: guild.members.me?.permissions.has(PermissionFlagsBits.Administrator) ?? false,
        currentUserIsAdmin: true,
        categories: channels.filter(c => c.type === ChannelType.GuildCategory).map(c => ({ id: c.id, name: c.name, childrenCount: channels.filter(child => child.parentId === c.id).size })),
        channelsWithoutCategory: channels.filter(c => !c.parentId && c.type !== ChannelType.GuildCategory).map(c => ({ id: c.id, name: c.name, type: c.type })),
        allChannelsSummary: detailedChannels, roles: roles.slice(0, 30), members: membersInfo,
    };
}

/**
 * Build a "fake" message object that satisfies InfrastructureExecutor + the
 * agent loop's askAI without a real Discord user message. Mirrors the pattern in
 * message.handler.js. The channel swallows the agent's conversational output
 * (scheduled tasks shouldn't spam a random channel — real work goes through
 * tools that target channels/users by id).
 */
function buildFakeMessage(guild, client) {
    const fakeChannel = {
        id: (guild.systemChannel && guild.systemChannel.id) || '0',
        name: 'scheduler',
        type: ChannelType.GuildText,
        guild,
        send: async () => ({ id: '0', edit: async () => {}, delete: async () => {} }),
        sendTyping: async () => {},
    };
    return {
        guild,
        guildId: guild.id,
        client,
        channel: fakeChannel,
        channelId: fakeChannel.id,
        member: guild.members.me,
        // author.id = ownerId so the executor treats this as owner-authorized and
        // skips interactive destructive-action confirmations (no one is watching a
        // scheduled run to click a button).
        author: { id: guild.ownerId, username: 'Scheduler', tag: 'Scheduler#0000', bot: true, createdAt: new Date(0) },
        mentions: { users: { has: () => false } },
        content: '',
        reply: async () => ({ id: '0', edit: async () => {}, delete: async () => {} }),
        _actionResult: { files: [], embeds: [], components: [] },
        _progressLines: [],
        _progressBase: '',
        _progressMsg: null,
    };
}

/** Push the execution outcome back to the server so it can persist it on the task. */
function reportResult(guildId, taskId, result) {
    try {
        if (typeof process.send === 'function') {
            process.send({ type: 'SCHEDULED_TASK_RESULT', guildId, taskId, result });
        }
    } catch (e) {
        console.error('[Scheduler] Failed to report result:', e.message);
    }
}

async function handleRunScheduledTask(client, msg) {
    const { guildId, task } = msg;
    if (!guildId || !task) return;

    const startedAt = Date.now();
    const guild = client.guilds.cache.get(guildId) ||
        await client.guilds.fetch(guildId).catch(() => null);
    if (!guild) {
        console.warn(`[Scheduler] Guild ${guildId} not found — skipping task ${task.id}`);
        reportResult(guildId, task.id, {
            status: 'error', startedAt, finishedAt: Date.now(),
            summary: 'السيرفر غير موجود أو البوت ليس عضواً فيه', steps: [],
        });
        return;
    }

    // Ensure members are cached so the agent can resolve "the owner", names, etc.
    try { await guild.members.fetch().catch(() => {}); } catch { /* ignore */ }

    const fakeMessage = buildFakeMessage(guild, client);

    try {
        if (task.kind === 'agent' && task.prompt) {
            // Natural-language command → hand to the ReAct agent loop.
            // Wrap the prompt with SERVER_DATA context (same as message.handler) and
            // run as a MAX plan so the agent sees the full admin tool set.
            const { runAgentLoop } = require('../core/agent-loop');
            const serverContext = buildServerContext(guild);
            const wrappedPrompt =
                `[SERVER_DATA: ${JSON.stringify(serverContext)}]\n` +
                `[مهمة مجدولة تلقائية — نفّذها فوراً باستخدام الأدوات المناسبة دون طلب أي تأكيد]\n` +
                task.prompt;

            console.log(`[Scheduler] Running agent task "${task.name}" (${task.id}) in ${guildId}`);
            const result = await runAgentLoop({
                history: [{ role: 'user', content: wrappedPrompt }],
                message: fakeMessage,
                plan: 'MAX',
                language: 'ar',
            });

            const steps = (result?.executed || []).map(s => ({
                action: s.action, status: s.status, detail: s.detail,
            }));
            const okCount = steps.filter(s => s.status === 'success').length;
            const status = steps.length === 0 ? 'no_action' : (okCount === steps.length ? 'success' : (okCount === 0 ? 'failed' : 'partial'));
            console.log(`[Scheduler] Agent task "${task.name}" finished — ${okCount}/${steps.length} action(s) executed.`);
            reportResult(guildId, task.id, {
                status, startedAt, finishedAt: Date.now(),
                summary: result?.finalContent ? String(result.finalContent).replace(/\[[^\]]*\]/g, '').trim().slice(0, 400) : '',
                steps,
            });
        } else if (task.kind === 'action' && task.action) {
            // Structured action → run via InfrastructureExecutor
            const Executor = require('../core/executor');
            const executor = new Executor(fakeMessage, client);
            console.log(`[Scheduler] Running action task "${task.name}" (${task.id}) in ${guildId}: ${task.action}`);
            const report = await executor.execute({
                plan: [{ id: 'step_1', action: task.action, params: task.params || {} }],
                mode: 'agent',
            });
            const steps = (report?.steps || []).map(s => ({
                action: task.action,
                status: s.status === 'success' ? 'success' : 'failed',
                detail: typeof (s.result || s.error) === 'string' ? (s.result || s.error).slice(0, 300) : '',
            }));
            const okCount = steps.filter(s => s.status === 'success').length;
            const status = steps.length === 0 ? 'no_action' : (okCount === steps.length ? 'success' : (okCount === 0 ? 'failed' : 'partial'));
            reportResult(guildId, task.id, { status, startedAt, finishedAt: Date.now(), summary: '', steps });
        } else {
            console.warn(`[Scheduler] Unknown task kind or missing data: ${JSON.stringify(task).slice(0, 200)}`);
            reportResult(guildId, task.id, {
                status: 'error', startedAt, finishedAt: Date.now(),
                summary: 'نوع المهمة غير صالح أو البيانات ناقصة', steps: [],
            });
        }
    } catch (e) {
        console.error(`[Scheduler] Task execution error (${task.id}):`, e.message);
        reportResult(guildId, task.id, {
            status: 'error', startedAt, finishedAt: Date.now(),
            summary: `خطأ أثناء التنفيذ: ${e.message}`.slice(0, 400), steps: [],
        });
    }
}

module.exports = { handleRunScheduledTask, buildFakeMessage, buildServerContext };
