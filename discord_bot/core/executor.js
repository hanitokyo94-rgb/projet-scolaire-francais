const { PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');

const STEP_EMOJIS = {
  role: '🎭', channel: '📡', member: '👤', server: '⚙️',
  message: '💬', music: '🎵', giveaway: '🎁', ticket: '🎫',
  moderation: '🛡️', level: '📊', utility: '🔧', ai: '🤖',
  welcome: '🎉', emoji: '😀', poll: '📋', owner: '👑',
  timed: '⏰', deployment: '📦', warn: '⚠️',
};

function getStepType(action) {
  const a = action.toLowerCase();
  if (/role/.test(a)) return 'role';
  if (/channel|category|stage/.test(a)) return 'channel';
  if (/kick|ban|mute|timeout|unban|untimeout|disconnect|deafen/.test(a)) return 'moderation';
  if (/member|user|nickname|avatar|boost/.test(a)) return 'member';
  if (/server|guild|edit_server|boost|prune/.test(a)) return 'server';
  if (/message|send|edit|pin|unpin|embed|announce|webhook|invite/.test(a)) return 'message';
  if (/play|music|skip|stop|pause|resume|volume|queue|loop|shuffle/.test(a)) return 'music';
  if (/giveaway/.test(a)) return 'giveaway';
  if (/ticket/.test(a)) return 'ticket';
  if (/warn/.test(a)) return 'warn';
  if (/level|xp|rank|leaderboard/.test(a)) return 'level';
  if (/welcome|leave/.test(a)) return 'welcome';
  if (/emoji/.test(a)) return 'emoji';
  if (/poll/.test(a)) return 'poll';
  if (/ai|generate|chat|image/.test(a)) return 'ai';
  if (/eval|exec|shutdown|restart|deploy|update|backup|broadcast|blacklist|maintenance/.test(a)) return 'owner';
  if (/timer|remind|schedule/.test(a)) return 'timed';
  if (/deploy|update_bot|restart_bot/.test(a)) return 'deployment';
  if (/ping|calc|random|choose|encode|decode|qr/.test(a)) return 'utility';
  if (/lockdown|purge|slowmode|nuke|clear/.test(a)) return 'moderation';
  if (/create_code|free_trial|droxy/.test(a)) return 'owner';
  if (/create_community|create_server/.test(a)) return 'server';
  return 'utility';
}

const DESTRUCTIVE_ACTIONS = new Set([
  'delete_channel', 'delete_category', 'delete_all_channels',
  'delete_role', 'delete_emoji', 'delete_webhooks', 'delete_all_invites',
  'ban_member', 'kick_member', 'clear_messages', 'clear_messages_old', 'clear_all_messages',
  'disable_welcome', 'disable_auto_role',
  'remove_role_from_all', 'nuke_channel', 'purge_all', 'lockdown', 'lockdown_all',
  'prune_members', 'shutdown', 'restart', 'restart_bot',
]);

const ACTION_ALIASES = {
  // القنوات — underscore variants
  channel_info: 'get_channel_list',
  move_channel: 'move_channel_to_category',
  slowmode: 'set_channel_slowmode',
  create_webhook: 'create_webhook',
  create_invite: 'create_invite',

  // الإدارة — underscore variants
  kick: 'kick_member',
  ban: 'ban_member',
  unban: 'unban_member',
  warn: 'warn_member',
  getwarns: 'get_warns',
  clearwarns: 'clear_warns',
  timeout: 'timeout_member',
  remove_timeout: 'remove_timeout',
  mute: 'mute_member',
  unmute: 'unmute_member',
  dm: 'dm_member',
  dmembed: 'dm_embed_member',
  moveuser: 'move_member',
  disconnectuser: 'disconnect_member',

  // الرتب — underscore variants
  createrole: 'create_role',
  deleterole: 'delete_role',
  renamerole: 'rename_role',
  rolecolor: 'set_role_color',
  roleperms: 'set_role_permissions',
  edit_role_perms: 'set_role_permissions',
  addroleperm: 'add_role_permission',
  clonerole: 'clone_role',
  rolelist: 'list_roles',
  role_info: 'role_info',
  assignrole: 'assign_role',
  removerole: 'remove_role',
  giverole: 'assign_role',
  revokerole: 'remove_role',
  togglerole: 'toggle_role',
  show_autoroles: 'list_roles',

  // السيرفر — underscore variants
  serverinfo: 'get_server_info',
  server_info: 'server_info',
  serverdata: 'get_server_info',
  get_server_data: 'get_server_info',
  editserver: 'edit_server_name',
  editname: 'edit_server_name',
  editdescription: 'edit_server_description',
  edittopic: 'edit_server_description',
  editicon: 'edit_server_icon',
  editbanner: 'edit_server_banner',
  announce: 'announce_to_all',
  userinfo: 'get_member_info',
  user_info: 'user_info',
  memberinfo: 'get_member_info',
  emoji: 'create_emoji',
  deleteemoji: 'delete_emoji',
  poll: 'create_poll',

  // الرسائل
  clear: 'clear_messages',
  pin: 'pin_message',
  unpin: 'unpin_message',
  embed: 'create_embed',
  nuke: 'nuke_channel',
  say: 'say',

  // الموسيقى
  play: 'play_music',
  skip: 'skip_music',
  stop: 'stop_music',
  pause: 'pause_music',
  resume: 'resume_music',
  volume: 'set_volume',
  queue: 'queue_list',
  show_queue: 'queue_list',
  loop: 'loop_queue',
  toggle_loop: 'loop_queue',
  shuffle: 'shuffle_queue',
  nowplaying: 'now_playing',
  removetrack: 'remove_track',
  join: 'join_voice',
  leave: 'leave_voice',
  disconnectall: 'disconnect_all_voice',

  // السحوبات — fix wrong mappings
  creategiveaway: 'start_giveaway',
  endgiveaway: 'end_giveaway',
  rerollgiveaway: 'reroll_giveaway',
  listgiveaways: 'list_giveaways',

  // التذاكر — underscore variants
  closeticket: 'close_ticket',
  adduser: 'add_user_to_ticket',
  add_user: 'add_user_to_ticket',
  add_user_to_ticket: 'add_user_to_ticket',
  removeuser: 'remove_user_from_ticket',
  remove_user: 'remove_user_from_ticket',
  remove_user_from_ticket: 'remove_user_from_ticket',
  rename_ticket: 'rename_ticket',

  // الإعدادات — no prefix aliases
  setup_autorole: 'set_auto_role',
  remove_autorole: 'disable_auto_role',
  set_welcome: 'set_welcome',
  disable_welcome: 'disable_welcome',

  // المستويات
  rank: 'rank',
  show_rank: 'rank',
  toplevel: 'leaderboard',
  show_top_level: 'leaderboard',
  leaderboard: 'leaderboard',
  show_staff_points: 'add_staff_points',
  staff_points: 'add_staff_points',
  show_invite_stats: 'list_invites',

  // أخرى
  generate_image: 'generate_image',
  image: 'generate_image',
  give_xp: 'give_xp',
  set_level: 'set_level',
  add_balance: 'add_balance',
  add_staff_points: 'add_staff_points',
  create_code: 'create_code',
  create_free_trial: 'create_free_trial',
  droxy_generate: 'droxy_generate',
  create_community_gaming_server: 'create_community_gaming_server',
  create_server_structure: 'create_server_structure',
  remind_me: 'remind_me',
  cancel_timer: 'cancel_timer',
  list_timers: 'list_timers',
  voice_ai_chat: 'voice_ai_chat',
  come: 'come',
  ping: 'ping',
  avatar: 'avatar',
  banner: 'banner',
  server_avatar: 'server_avatar',
  member_count: 'member_count',
  boosters_count: 'boosters_count',
  boosters_list: 'boosters_list',
  server_info: 'server_info',
  
  // deploy/update
  deploy: 'deploy_commands',
  update_bot: 'update_bot',
  restart_bot: 'restart_bot',
  eval: 'eval',
  exec: 'exec',

  // أسماء طويلة underscore
  add_role_permission: 'add_role_permission',
  assign_role_to_all: 'assign_role_to_all',
  assign_role_timed: 'assign_role_timed',
  remove_role_from_all: 'remove_role_from_all',
  lock_channel_timed: 'lock_channel_timed',
  set_channel_nsfw: 'set_channel_nsfw',
  set_channel_topic: 'set_channel_topic',
  set_channel_slowmode: 'set_channel_slowmode',
  set_role_color: 'set_role_color',
  set_role_permissions: 'set_role_permissions',
  show_channel_to_user: 'show_channel_to_user',
  sync_channel_perms: 'sync_channel_perms',
  toggle_antiraid: 'toggle_antiraid',
  ban_all_unverified: 'ban_all_unverified',
  enable_antiraid: 'enable_antiraid',
  clear_messages_old: 'clear_messages_old',
  clear_all_messages: 'clear_all_messages',
  disconnect_from_voice: 'disconnect_from_voice',
  slowmode_channel: 'slowmode_channel',
  create_embed_with_fields: 'create_embed_with_fields',
  create_reaction_role: 'create_reaction_role',
  create_welcome_channel: 'create_welcome_channel',
  create_stats_channels: 'create_stats_channels',
  create_announcement_channel: 'create_announcement_channel',
  create_giveaway_channel: 'create_giveaway_channel',
  set_member_count: 'set_member_count',
  set_auto_role: 'set_auto_role',
  disable_auto_role: 'disable_auto_role',
  hide_all_channels: 'hide_all_channels',
  unhide_all_channels: 'unhide_all_channels',
  hoist_role: 'hoist_role',
  unhoist_role: 'unhoist_role',
  edit_nickname: 'edit_nickname',
};

class InfrastructureExecutor {
    constructor(message, client) {
        this.message = message;
        this.client = client;
        this.guild = message.guild;
        this.results = [];
    }

    async execute(planData) {
        const { plan, mode } = planData;
        console.log(`[Executor] 🚀 Starting execution in ${mode} mode for guild ${this.guild.id}`);

        this.message._progressLines = [];
        const sortedSteps = this.resolveDependencies(plan);
        const report = {
            startTime: new Date().toISOString(),
            mode,
            steps: []
        };

        const FATAL_ERRORS = ['Unknown action tool', 'circular dependency'];
        const SOFT_ERRORS  = ['Missing Permissions', 'DiscordAPIError', '50013', 'Missing Access', 'Cannot send messages', 'Unknown Channel', 'Unknown Role', 'Unknown Member'];

        // ── Confirm destructive actions (skip for admins/owner) ──
        const isAdmin = this.message.member?.permissions?.has(PermissionFlagsBits.Administrator);
        const isOwner = this.message.author.id === this.guild?.ownerId;
        const destructiveSteps = sortedSteps.filter(s => DESTRUCTIVE_ACTIONS.has(s.action));
        if (destructiveSteps.length > 0 && !isAdmin && !isOwner) {
            const confirmed = await this._requestConfirmation(destructiveSteps);
            if (!confirmed) {
                report.steps.push({ id: 'confirmation', status: 'cancelled', error: 'المستخدم ألغى التأكيد' });
                report.endTime = new Date().toISOString();
                return report;
            }
        }

        // ── Sequential execution with progress ───────────────
        for (const step of sortedSteps) {
            try {
                await this._sendProgress(step, sortedSteps.indexOf(step), sortedSteps.length);
                console.log(`[Executor] ⚡ Executing: ${step.action} (${step.id})`);
                const result = await this.runAction(step.action, step.params);
                report.steps.push({ id: step.id, status: 'success', result });
            } catch (error) {
                const msg = error.message || '';
                const isSoft  = SOFT_ERRORS.some(e => msg.includes(e));
                const isFatal = FATAL_ERRORS.some(e => msg.includes(e));

                console.error(`[Executor] ❌ Failed: ${step.id} -> ${msg}`);
                report.steps.push({ id: step.id, status: 'failed', error: msg });

                if (isFatal) throw new Error(`Execution halted at ${step.id}: ${msg}`);
                if (isSoft) { console.log(`[Executor] ⚠️ Soft error at ${step.id}, skipping...`); continue; }
                console.log(`[Executor] ⚠️ Non-fatal error at ${step.id}, skipping...`);
            }
            await new Promise(r => setTimeout(r, 300)); // Small delay between steps
        }

        report.endTime = new Date().toISOString();
        console.log(`[Executor] ✅ Execution completed successfully.`);
        await this._sendDone(report);
        return report;
    }

    async _requestConfirmation(steps) {
        try {
            const stepList = steps.map(s => `• \`${s.action}\``).join('\n');
            const embed = new EmbedBuilder()
                .setColor(0xff4400)
                .setTitle('⚠️ تأكيد الإجراءات')
                .setDescription(`${stepList}\n\nهل تريد تنفيذ هذه الإجراءات؟`)
                .setFooter({ text: 'لديك 30 ثانية للتأكيد' });
            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('exec_confirm_yes').setLabel('تأكيد').setStyle(ButtonStyle.Danger),
                new ButtonBuilder().setCustomId('exec_confirm_no').setLabel('إلغاء').setStyle(ButtonStyle.Secondary),
            );
            const msg = await this.message.reply({ embeds: [embed], components: [row] });
            const filter = i => i.user.id === this.message.author.id;
            const interaction = await msg.awaitMessageComponent({ filter, time: 30000 });
            await msg.delete().catch(() => {});
            if (interaction.customId === 'exec_confirm_no') return false;
            return true;
        } catch {
            return true; // timeout = proceed
        }
    }

    async _sendProgress(step, index, total) {
        try {
            const actionLabel = step.action.replace(/_/g, ' ');
            const stepLine = `<a:loading:1479773012692828192> ${actionLabel}`;
            this.message._progressLines.push(stepLine);
            const base = this.message._progressBase || '';
            const progressText = this.message._progressLines.join('\n');
            const newContent = base + '\n' + progressText;
            if (this.message._progressMsg) {
                await this.message._progressMsg.edit(newContent).catch(() => {});
            }
        } catch {}
    }

    async _sendDone(report) {}

    async _sendProgress(step, index, total) {
        try {
            const emoji = STEP_EMOJIS[getStepType(step.action)] || '⚡';
            const actionLabel = step.action.replace(/_/g, ' ');
            const stepLine = `${emoji} **${index + 1}/${total}** ${actionLabel}`;
            this.message._progressLines.push(stepLine);
            const bar = this._progressBar(index + 1, total);
            const base = this.message._progressBase || '';
            const progressText = this.message._progressLines.join('\n');
            const newContent = base + (progressText ? `\n📊 \`${bar}\` **${index + 1}/${total}**` : '') + '\n' + progressText;
            if (this.message._progressMsg) {
                await this.message._progressMsg.edit(newContent).catch(() => {});
            }
        } catch {}
    }

    async _sendDone(report) {
        try {
            const successCount = report.steps.filter(s => s.status === 'success').length;
            const failCount = report.steps.filter(s => s.status === 'failed').length;
            let msg = `⚡ تم التنفيذ بنجاح! ✅ (${successCount} خطوة)`;
            if (failCount > 0) msg += ` ⚠️ فشل ${failCount} خطوة`;
            if (this.message._progressMsg) {
                await this.message._progressMsg.edit(msg).catch(() => {});
            }
        } catch {}
    }

    async runAction(action, params) {
        const ActionTools = require('../index').ActionTools;

        // Try exact match
        let tool = ActionTools[action];
        // Try alias match
        if (!tool) {
            const aliased = ACTION_ALIASES[action];
            if (aliased) tool = ActionTools[aliased];
        }
        // Try case-insensitive
        if (!tool) {
            const lowerAction = action.toLowerCase();
            const key = Object.keys(ActionTools).find(k => k.toLowerCase() === lowerAction);
            if (key) tool = ActionTools[key];
        }
        // Try alias + case-insensitive
        if (!tool) {
            const lowerAction = action.toLowerCase();
            const aliasKey = Object.keys(ACTION_ALIASES).find(k => k.toLowerCase() === lowerAction);
            if (aliasKey) {
                const resolved = ACTION_ALIASES[aliasKey];
                tool = ActionTools[resolved];
            }
        }

        if (!tool) {
            console.error(`[Executor] Tool not found: ${action}. Available:`, Object.keys(ActionTools).length);
            throw new Error(`Unknown action tool: ${action}`);
        }

        this.checkPermissions(action);

        const result = await tool(this.message, params);
        await new Promise(resolve => setTimeout(resolve, 500));
        return result;
    }

    resolveDependencies(plan) {
        const sorted = [];
        const visited = new Set();
        const visiting = new Set();

        const visit = (step) => {
            if (visiting.has(step.id)) throw new Error(`Circular dependency detected: ${step.id}`);
            if (visited.has(step.id)) return;

            visiting.add(step.id);
            if (step.depends_on) {
                for (const depId of step.depends_on) {
                    const depStep = plan.find(s => s.id === depId);
                    if (depStep) visit(depStep);
                }
            }
            visiting.delete(step.id);
            visited.add(step.id);
            sorted.push(step);
        };

        plan.forEach(step => visit(step));
        return sorted;
    }

    checkPermissions(action) {
        const botMember = this.guild.members.me;
        if (botMember.permissions.has(PermissionFlagsBits.Administrator)) return;

        const actionName = (ACTION_ALIASES[action] || action).toLowerCase();

        if ((actionName.includes('role') || actionName.startsWith('assign') || actionName.startsWith('remove_role')) && !botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
            throw new Error('Missing Manage Roles permission');
        }
        if ((actionName.includes('channel') || actionName.includes('category')) && !botMember.permissions.has(PermissionFlagsBits.ManageChannels)) {
            throw new Error('Missing Manage Channels permission');
        }
        if ((actionName.includes('ban') || actionName.includes('kick') || actionName.includes('mute') || actionName.includes('warn') || actionName.includes('timeout')) && !botMember.permissions.has(PermissionFlagsBits.ModerateMembers)) {
            throw new Error('Missing Moderate Members permission');
        }
    }
}

module.exports = InfrastructureExecutor;
