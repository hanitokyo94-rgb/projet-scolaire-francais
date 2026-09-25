'use strict';
// ─── Commands · definitions/utility.js ───────────────────────────────────────
// Utility slash commands: info cards, polls, reminders, embed builder,
// bot messaging, help. All read the same dashboard-managed config.
//
// Every reply that used to be an embed is now a Components V2 container
// (see ../v2.js). The `embed` command is the one exception on purpose — its
// whole point is SENDING a classic embed, and `say` sends plain text.

const { PermissionFlagsBits, ChannelType } = require('discord.js');
const { parseHexColor, tsDiscord } = require('../helpers');
const { v2, droxContainer } = require('../v2');

const OPT = { STRING: 3, INTEGER: 4, USER: 6, CHANNEL: 7 };

const NUMBER_EMOJIS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];

module.exports = [
  // ── server ─────────────────────────────────────────────────────────────────
  {
    id: 'server',
    name: 'server',
    category: 'utility',
    defaultPermission: null,
    registration: () => ({
      name: 'server',
      description: 'Show server information',
      description_localizations: { ar: 'عرض معلومات السيرفر' },
      dm_permission: false,
    }),
    execute: async (interaction, ctx) => {
      const g = interaction.guild;
      const owner = await g.fetchOwner().catch(() => null);
      const channels = g.channels.cache;
      const row = (label, value) => `**${label}:** ${value}`;
      const info = [
        row(ctx.bi(['Owner', 'المالك']), owner ? `<@${owner.id}>` : '—'),
        row(ctx.bi(['Members', 'الأعضاء']), `**${g.memberCount}**`),
        row(ctx.bi(['Created', 'أنشئ في']), tsDiscord(g.createdTimestamp)),
        row(ctx.bi(['Text / Voice channels', 'قنوات نصية / صوتية']), `**${channels.filter((c) => c.type === ChannelType.GuildText).size}** / **${channels.filter((c) => c.type === ChannelType.GuildVoice).size}**`),
        row(ctx.bi(['Roles', 'الرتب']), `**${g.roles.cache.size}**`),
        row(ctx.bi(['Boosts', 'البوستات']), `**${g.premiumSubscriptionCount || 0}** (L${g.premiumTier})`),
      ].join('\n');
      return v2(droxContainer({
        title: `🏛️ ${g.name}`,
        description: `${g.description ? `${g.description}\n` : ''}${ctx.bi(['Server overview', 'نظرة عامة على السيرفر'])}\n\n${info}`,
        thumbnailUrl: g.iconURL({ size: 256 }) || undefined,
      }));
    },
  },

  // ── user ───────────────────────────────────────────────────────────────────
  {
    id: 'user',
    name: 'user',
    category: 'utility',
    defaultPermission: null,
    registration: () => ({
      name: 'user',
      description: 'Show member information',
      description_localizations: { ar: 'عرض معلومات العضو' },
      dm_permission: false,
      options: [{ type: OPT.USER, name: 'member', description: 'Target member (default: you)', description_localizations: { ar: 'العضو (افتراضي: أنت)' }, required: false }],
    }),
    execute: async (interaction, ctx) => {
      const member = (await interaction.options.getMember('member')) || interaction.member;
      const roles = member.roles.cache.filter((r) => r.id !== interaction.guild.id).sort((a, b) => b.position - a.position);
      const lines = [
        `**${ctx.bi(['Joined server', 'دخل السيرفر'])}:** ${tsDiscord(member.joinedTimestamp)}`,
        `**${ctx.bi(['Account created', 'إنشاء الحساب'])}:** ${tsDiscord(member.user.createdTimestamp)}`,
        `**${ctx.bi(['Roles', 'الرتب'])}:** ${roles.size ? roles.map((r) => `<@&${r.id}>`).slice(0, 15).join(' ') : '—'}`,
      ];
      if (member.isCommunicationDisabled()) {
        lines.push(`**${ctx.bi(['Muted until', 'مكتوم حتى'])}:** ${tsDiscord(member.communicationDisabledUntilTimestamp)}`);
      }
      return v2(droxContainer({
        title: `👤 ${member.displayName}`,
        description: member.user.bot ? '🤖 Bot' : ctx.bi(['Member overview', 'بطاقة العضو']),
        thumbnailUrl: member.user.displayAvatarURL({ size: 256 }) || undefined,
        lines: [lines.join('\n')],
      }));
    },
  },

  // ── avatar ─────────────────────────────────────────────────────────────────
  {
    id: 'avatar',
    name: 'avatar',
    category: 'utility',
    defaultPermission: null,
    registration: () => ({
      name: 'avatar',
      description: "Show a member's avatar",
      description_localizations: { ar: 'عرض صورة العضو' },
      dm_permission: false,
      options: [{ type: OPT.USER, name: 'member', description: 'Target member (default: you)', description_localizations: { ar: 'العضو (افتراضي: أنت)' }, required: false }],
    }),
    execute: async (interaction, ctx) => {
      const member = (await interaction.options.getMember('member')) || interaction.member;
      const url = member.user.displayAvatarURL({ size: 1024 });
      return v2(droxContainer({
        title: `🖼️ ${member.displayName}`,
        description: `[${ctx.bi(['Open full size', 'افتح الحجم الكامل'])}](${url})`,
        imageUrl: url,
      }));
    },
  },

  // ── poll ───────────────────────────────────────────────────────────────────
  {
    id: 'poll',
    name: 'poll',
    category: 'utility',
    defaultPermission: null,
    registration: () => ({
      name: 'poll',
      description: 'Create a reaction poll',
      description_localizations: { ar: 'إنشاء تصويت بالتفاعلات' },
      dm_permission: false,
      options: [
        { type: OPT.STRING, name: 'question', description: 'Poll question', description_localizations: { ar: 'سؤال التصويت' }, required: true, max_length: 200 },
        { type: OPT.STRING, name: 'options', description: 'Comma-separated options (2-10, empty = 👍/👎)', description_localizations: { ar: 'الخيارات مفصولة بفاصلة (٢-١٠، فارغ = 👍/👎)' }, required: false, max_length: 500 },
      ],
    }),
    execute: async (interaction, ctx) => {
      const question = interaction.options.getString('question');
      const raw = interaction.options.getString('options');
      let options = [];
      if (raw && raw.trim()) {
        options = raw.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 10);
        if (options.length < 2) return { content: ctx.bi(['Provide at least 2 options (comma-separated).', 'اكتب خيارين على الأقل مفصولين بفاصلة.']), ephemeral: true };
      }
      const description = options.length
        ? options.map((o, i) => `${NUMBER_EMOJIS[i]} ${o}`).join('\n')
        : ctx.bi(['React 👍 or 👎', 'تفاعل بـ 👍 أو 👎']);
      const payload = v2(droxContainer({
        title: `📊 ${question}`,
        description,
        footer: `${ctx.bi(['Poll by', 'تصويت بواسطة'])} ${interaction.user.username}`,
      }));
      return { ...payload, react: options.length ? NUMBER_EMOJIS.slice(0, options.length) : ['👍', '👎'] };
    },
  },

  // ── remind ─────────────────────────────────────────────────────────────────
  {
    id: 'remind',
    name: 'remind',
    category: 'utility',
    defaultPermission: null,
    registration: () => ({
      name: 'remind',
      description: 'Set a personal reminder',
      description_localizations: { ar: 'تعيين تذكير شخصي' },
      dm_permission: false,
      options: [
        { type: OPT.STRING, name: 'duration', description: 'e.g. 10m · 2h · 1d', description_localizations: { ar: 'مثال: 10m · 2h · 1d' }, required: true, max_length: 10 },
        { type: OPT.STRING, name: 'text', description: 'What to remind you about', description_localizations: { ar: 'ماذا نذكّرك؟' }, required: true, max_length: 200 },
      ],
    }),
    execute: async (interaction, ctx) => {
      const raw = interaction.options.getString('duration').trim().toLowerCase();
      const text = interaction.options.getString('text');
      const timer = require('../../managers/timer.manager');
      const ms = timer.parseDuration(raw);
      if (!ms || ms < 5000) return { content: ctx.bi(['Invalid duration — use 30s, 10m, 2h or 1d (min 5s).', 'مدة غير صحيحة — استخدم 30s أو 10m أو 2h أو 1d (أقل حد 5 ثواني).']), ephemeral: true };
      if (ms > 30 * 86400 * 1000) return { content: ctx.bi(['Maximum reminder is 30 days.', 'أقصى مدة للتذكير 30 يوم.']), ephemeral: true };
      const id = `remind_${interaction.id}`;
      const entry = { type: 'remind', channelId: interaction.channel.id, userId: interaction.user.id, message: text, expiresAt: Date.now() + ms };
      timer.addTimer(interaction.guild.id, id, entry);
      timer.scheduleTimerAction(ctx.client, interaction.guild.id, id, entry, ms);
      return v2(droxContainer({
        title: ctx.bi(['Reminder set', 'تم تعيين التذكير']),
        description: `⏰ <@${interaction.user.id}> — ${text}\n🕒 ${ctx.bi(['In', 'بعد'])} **${timer.formatDuration(ms)}**`,
      }));
    },
  },

  // ── embed ──────────────────────────────────────────────────────────────────
  // NOTE: this command SENDS a classic embed on purpose — it is the feature.
  {
    id: 'embed',
    name: 'embed',
    category: 'utility',
    defaultPermission: 'ManageMessages',
    registration: () => ({
      name: 'embed',
      description: 'Send a custom embed message',
      description_localizations: { ar: 'إرسال رسالة مدمجة مخصصة' },
      dm_permission: false,
      options: [
        { type: OPT.STRING, name: 'title', description: 'Title', description_localizations: { ar: 'العنوان' }, required: true, max_length: 200 },
        { type: OPT.STRING, name: 'description', description: 'Description', description_localizations: { ar: 'الوصف' }, required: true, max_length: 2000 },
        { type: OPT.STRING, name: 'color', description: 'Hex color (e.g. FF6B00)', description_localizations: { ar: 'لون هيكس مثل FF6B00' }, required: false, max_length: 7 },
        { type: OPT.STRING, name: 'image', description: 'Image URL', description_localizations: { ar: 'رابط صورة' }, required: false, max_length: 300 },
        { type: OPT.CHANNEL, name: 'channel', description: 'Target channel (default: here)', description_localizations: { ar: 'القناة (افتراضي: الحالية)' }, required: false, channel_types: [ChannelType.GuildText] },
      ],
    }),
    execute: async (interaction, ctx) => {
      const title = interaction.options.getString('title');
      const description = interaction.options.getString('description');
      const color = parseHexColor(interaction.options.getString('color')) ?? 0xFF6B00;
      const image = interaction.options.getString('image');
      const channel = interaction.options.getChannel('channel') || interaction.channel;
      const embed = new (require('discord.js').EmbedBuilder)().setColor(color).setTitle(title).setDescription(description).setTimestamp();
      if (image && /^https?:\/\//.test(image)) embed.setImage(image);
      await channel.send({ embeds: [embed] }).catch(() => null);
      return { content: ctx.bi(`✅ Embed sent to <#${channel.id}>.`, `✅ تم إرسال الرسالة إلى <#${channel.id}>.`), ephemeral: true };
    },
  },

  // ── say ────────────────────────────────────────────────────────────────────
  {
    id: 'say',
    name: 'say',
    category: 'utility',
    defaultPermission: 'ManageMessages',
    registration: () => ({
      name: 'say',
      description: 'Send a message as the bot',
      description_localizations: { ar: 'إرسال رسالة بوصف البوت' },
      dm_permission: false,
      options: [
        { type: OPT.STRING, name: 'text', description: 'Message text', description_localizations: { ar: 'نص الرسالة' }, required: true, max_length: 2000 },
        { type: OPT.CHANNEL, name: 'channel', description: 'Target channel (default: here)', description_localizations: { ar: 'القناة (افتراضي: الحالية)' }, required: false, channel_types: [ChannelType.GuildText] },
      ],
    }),
    execute: async (interaction, ctx) => {
      const text = interaction.options.getString('text').replaceAll('@everyone', '@\u200beveryone').replaceAll('@here', '@\u200bhere');
      const channel = interaction.options.getChannel('channel') || interaction.channel;
      await channel.send({ content: text }).catch(() => null);
      return { content: ctx.bi(`✅ Sent to <#${channel.id}>.`, `✅ تم الإرسال إلى <#${channel.id}>.`), ephemeral: true };
    },
  },

  // ── botinfo ────────────────────────────────────────────────────────────────
  {
    id: 'botinfo',
    name: 'botinfo',
    category: 'utility',
    defaultPermission: null,
    registration: () => ({
      name: 'botinfo',
      description: 'Show bot information',
      description_localizations: { ar: 'عرض معلومات البوت' },
      dm_permission: false,
    }),
    execute: async (interaction, ctx) => {
      const c = interaction.client;
      const up = process.uptime();
      const fmt = (s) => `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
      const info = [
        `**${ctx.bi(['Servers', 'السيرفرات'])}:** ${c.guilds.cache.size}`,
        `**${ctx.bi(['Ping', 'البنق'])}:** ${Math.round(c.ws.ping)}ms`,
        `**${ctx.bi(['Uptime', 'مدة التشغيل'])}:** ${fmt(up)}`,
        `**${ctx.bi(['Memory', 'الذاكرة'])}:** ${Math.round(process.memoryUsage().heapUsed / 1048576)}MB`,
        `**${ctx.bi(['Library', 'المكتبة'])}:** discord.js v14`,
        '**Dashboard:** drox dashboard',
      ].join('\n');
      return v2(droxContainer({
        title: `🤖 ${c.user.username}`,
        description: ctx.bi(['Everything you see here is managed live from the dashboard.', 'كل اللي بتشوفه هنا بيتحكم فيه مباشرة من لوحة التحكم.']),
        thumbnailUrl: c.user.displayAvatarURL({ size: 256 }) || undefined,
        lines: [info],
      }));
    },
  },

  // ── help ───────────────────────────────────────────────────────────────────
  // Interactive Components V2 card: category select + Support/Invite/Docs links.
  {
    id: 'help',
    name: 'help',
    category: 'utility',
    defaultPermission: null,
    registration: () => ({
      name: 'help',
      description: 'List available commands',
      description_localizations: { ar: 'عرض الأوامر المتاحة' },
      dm_permission: false,
    }),
    execute: async (interaction, ctx) => {
      const { buildHelpPayload } = require('../help-handler');
      return buildHelpPayload(ctx, interaction);
    },
  },

  // ── open ───────────────────────────────────────────────────────────────────
  // Opens a ticket through the existing ticket system — same engine as the
  // panel buttons/select. A single no-questions option opens instantly;
  // otherwise an ephemeral select (customId "ticket_open_select") hands the
  // flow to the ticket interaction handler, which reuses every gate: support
  // hours, modals, existing-ticket check, welcome message, logs, points.
  {
    id: 'open',
    name: 'open',
    category: 'utility',
    defaultPermission: null,
    registration: () => ({
      name: 'open',
      description: 'Open a support ticket',
      description_localizations: { ar: 'فتح تذكرة دعم' },
      dm_permission: false,
    }),
    execute: async (interaction, ctx) => {
      const { MessageFlags, PermissionFlagsBits, ActionRowBuilder, StringSelectMenuBuilder } = require('discord.js');
      const store = require('../../ActionTools/ticket/utils');
      let tickets;
      try {
        tickets = await store.loadTickets();
      } catch (e) {
        return { content: ctx.bi(['I couldn\'t load the ticket system data. Try again in a moment.', 'ما قدرت أحمّل بيانات نظام التذاكر. جرب مرة ثانية بعد شوية.']), ephemeral: true };
      }
      const guildData = tickets[interaction.guild.id];
      const { config } = store.resolveConfig(guildData || {});
      if (!config || !Array.isArray(config.options) || config.options.length === 0) {
        return { content: ctx.bi(['No ticket system is configured on this server yet.', 'ما في نظام تذاكر مُعد على هذا السيرفر حتى الآن.']), ephemeral: true };
      }
      if (config.disabled) {
        return { content: ctx.bi(['The ticket panel is currently disabled.', 'لوحة التذاكر معطّلة حالياً.']), ephemeral: true };
      }
      const activeTickets = guildData.activeTickets || {};
      const existing = Object.entries(activeTickets).find(([, d]) => d && d.userId === interaction.user.id);
      if (existing) {
        return { content: ctx.bi([`You already have an open ticket: <#${existing[0]}>`, `عندك تذكرة مفتوحة بالفعل: <#${existing[0]}>`]), ephemeral: true };
      }

      // Live permission snapshot from the interaction payload — creating the
      // ticket channel needs Manage Channels; without it Discord would throw
      // and the user would only see the generic error.
      const livePerms = interaction.appPermissions || null;
      if (livePerms && !livePerms.has(PermissionFlagsBits.ManageChannels)) {
        return { content: ctx.bi(['I need the **Manage Channels** permission to open tickets — ask an admin to grant it.', 'احتاج صلاحية **إدارة القنوات** حتى أفتح التذاكر — اطلب من الإدارة منحي إياها.']), ephemeral: true };
      }

      const options = config.options;
      const needsPicker = options.length > 1 || options[0]?.modal?.enabled;
      if (!needsPicker) {
        // Single option without questions — open directly.
        const support = store.isWithinSupportHours(config);
        if (!support.ok) return { content: support.message, ephemeral: true };
        const target = options[0];
        // Validate the target category BEFORE calling the API so a deleted or
        // renamed category produces a clear message instead of a raw throw.
        if (target.category && !interaction.guild.channels.cache.get(target.category)) {
          return { content: ctx.bi(['The ticket category no longer exists — admins need to fix it in the dashboard.', 'قسم التذاكر غير موجود حالياً — يحتاج فريق الإدارة يصلحه من لوحة التحكم.']), ephemeral: true };
        }
        const { createTicketChannel, sendWelcomeMessage } = require('../../ActionTools/ticket/channel');
        let deferred = false;
        await interaction.deferReply({ flags: MessageFlags.Ephemeral }).then(() => { deferred = true; }).catch(() => {});
        try {
          const channel = await createTicketChannel(interaction, guildData, config, target, null, 0);
          const active = guildData.activeTickets || {};
          active[channel.id] = {
            userId: interaction.user.id,
            roleId: target.role || null,
            panelId: null,
            optionIndex: 0,
            optionLabel: target.label || 'تذكرة',
            openedAt: Date.now(),
            lastMessageAt: Date.now(),
            claimedBy: [],
            ownerNotifiedAt: null,
            idleWarnSent: false,
            answers: [],
          };
          await store.saveActiveTickets(tickets, interaction.guild.id, active);
          const welcomeMsg = await sendWelcomeMessage(interaction, channel, config, target, []);
          if (welcomeMsg) {
            active[channel.id].ticketMessageId = welcomeMsg.id;
            await store.saveActiveTickets(tickets, interaction.guild.id, active);
          }
          // Confirm to the user; if the ephemeral reply can't be delivered
          // (e.g. the bot lost access to the invocation channel) fall back to
          // announcing inside the fresh ticket channel, where the user can
          // definitely see it — the command must never fail silently.
          const confirm = ctx.bi([`✅ Your ticket is ready: ${channel}`, `✅ تم فتح تذكرتك بنجاح: ${channel}`]);
          let delivered = false;
          if (deferred) delivered = await interaction.editReply({ content: confirm }).then(() => true).catch(() => false);
          else delivered = await interaction.reply({ content: confirm, flags: MessageFlags.Ephemeral }).then(() => true).catch(() => false);
          if (!delivered) await channel.send({ content: `<@${interaction.user.id}> ${confirm}` }).catch(() => {});
        } catch (e) {
          console.error('[Commands] /open direct failed:', e.message);
          const errMsg = ctx.bi(['❌ Something went wrong while opening the ticket.', '❌ حصلت مشكلة أثناء فتح التذكرة.']);
          if (deferred) await interaction.editReply({ content: errMsg }).catch(() => {});
          else await interaction.reply({ content: errMsg, flags: MessageFlags.Ephemeral }).catch(() => {});
        }
        return null;
      }

      // Multi-option / modal questions — ephemeral picker, then the ticket
      // interaction handler takes over (same customId as the panel select).
      const row = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId('ticket_open_select')
          .setPlaceholder(ctx.bi(['🎫 Pick a ticket type…', '🎫 اختر نوع التذكرة…']))
          .addOptions(options.slice(0, 25).map((opt, i) => {
            const option = { label: String(opt.label || `Ticket ${i + 1}`).slice(0, 100), value: `opt_${i}` };
            if (opt.description) option.description = String(opt.description).slice(0, 100);
            if (opt.emoji) option.emoji = opt.emoji;
            return option;
          })),
      );
      await interaction.reply({
        content: ctx.bi(['🎫 Choose a ticket type to open:', '🎫 اختر نوع التذكرة لفتحها:']),
        components: [row],
        flags: MessageFlags.Ephemeral,
      }).catch((e) => console.error('[Commands] /open picker reply failed:', e.message));
      return null;
    },
  },
  // ── afk ────────────────────────────────────────────────────────────────────
  {
    id: 'afk',
    name: 'afk',
    category: 'utility',
    defaultPermission: null,
    registration: () => ({
      name: 'afk',
      description: 'Set your AFK status (auto-reply to mentions while you are away)',
      description_localizations: { ar: 'تفعيل وضع الغياب — يرد تلقائياً على من يذكرك' },
      dm_permission: false,
      options: [
        {
          type: OPT.STRING,
          name: 'reason',
          description: 'Why are you AFK? (default: AFK)',
          description_localizations: { ar: 'سبب الغياب (افتراضي: AFK)' },
          required: false,
          max_length: 100,
        },
      ],
    }),
    execute: async (interaction, ctx) => {
      await interaction.deferReply({ ephemeral: false });
      const reason = (interaction.options.getString('reason') || ctx.bi(['AFK', 'غائب'])).trim();
      const { getRepos } = require('../../services/db');
      const repos = getRepos();
      const member = interaction.member;

      // Truncate nickname to fit "[AFK] {reason}" within 32 chars (Discord limit)
      const prefix = '[AFK] ';
      const maxNickLen = 32;
      const afkNick = (prefix + reason).slice(0, maxNickLen);
      const originalNick = member.nickname ?? null;

      // Try to update nickname (may fail due to permissions — still set AFK status)
      try {
        await member.setNickname(afkNick);
      } catch (_) { /* bot may lack permissions on this server — not fatal */ }

      await repos.afkRepo.setAfk(interaction.guild.id, interaction.user.id, reason, originalNick);

      return interaction.editReply({
        content: `😴 ${ctx.bi([`You are now AFK: **${reason}**`, `تم تفعيل وضع الغياب: **${reason}**`])}`,
      });
    },
  },

  // ── invite ──────────────────────────────────────────────────────────────────
  {
    id: 'invite',
    name: 'invite',
    category: 'utility',
    defaultPermission: null,
    registration: () => ({
      name: 'invite',
      description: "Show a member's invite statistics",
      description_localizations: { ar: 'عرض إحصائيات دعوات العضو' },
      dm_permission: false,
      options: [
        {
          type: OPT.USER,
          name: 'member',
          description: 'Target member (default: you)',
          description_localizations: { ar: 'العضو المستهدف (افتراضي: أنت)' },
          required: false,
        },
      ],
    }),
    execute: async (interaction, ctx) => {
      const member = (await interaction.options.getMember('member')) || interaction.member;
      const { getRepos } = require('../../services/db');
      const repos = getRepos();
      const stats = await repos.invitesRepo.getPoints(interaction.guild.id, member.id);

      const rows = [
        `🟢 **${ctx.bi(['Net Invites', 'صافي الدعوات'])}:** **${stats.net}**`,
        `📥 **${ctx.bi(['Regular', 'حقيقي'])}:** **${stats.regular}**`,
        `🎁 **${ctx.bi(['Bonus', 'إضافي'])}:** **${stats.bonus}**`,
        `🚪 **${ctx.bi(['Leaves', 'غادروا'])}:** **${stats.leaves}**`,
        `⚠️ **${ctx.bi(['Fake', 'وهمي'])}:** **${stats.fake}**`,
        `📈 **${ctx.bi(['Total', 'الإجمالي'])}:** **${stats.total}**`,
      ].join('\n');

      return v2(droxContainer({
        title: `📊 ${ctx.bi([`Invite Stats · ${member.displayName}`, `إحصائيات دعوات ${member.displayName}`])}`,
        description: rows,
        thumbnailUrl: member.user.displayAvatarURL({ size: 256 }) || undefined,
        footer: `${interaction.guild.name} · Invite Tracker`,
      }));
    },
  },

  // ── invites-leaderboard ─────────────────────────────────────────────────────
  {
    id: 'invites-leaderboard',
    name: 'invites-leaderboard',
    category: 'utility',
    defaultPermission: null,
    registration: () => ({
      name: 'invites-leaderboard',
      description: 'Show the top inviters leaderboard in the server',
      description_localizations: { ar: 'عرض لوحة صدارة متصدري الدعوات في السيرفر' },
      dm_permission: false,
      options: [
        {
          type: OPT.INTEGER,
          name: 'limit',
          description: 'Number of top inviters to display (default: 10)',
          description_localizations: { ar: 'عدد الأعضاء (افتراضي: 10)' },
          required: false,
        },
      ],
    }),
    execute: async (interaction, ctx) => {
      return executeInvitesLeaderboard(interaction, ctx);
    },
  },

  // ── invite-leaderboard (slash alias) ────────────────────────────────────────
  {
    id: 'invite-leaderboard',
    name: 'invite-leaderboard',
    category: 'utility',
    defaultPermission: null,
    registration: () => ({
      name: 'invite-leaderboard',
      description: 'Show the top inviters leaderboard in the server',
      description_localizations: { ar: 'عرض لوحة صدارة متصدري الدعوات في السيرفر' },
      dm_permission: false,
      options: [
        {
          type: OPT.INTEGER,
          name: 'limit',
          description: 'Number of top inviters to display (default: 10)',
          description_localizations: { ar: 'عدد الأعضاء (افتراضي: 10)' },
          required: false,
        },
      ],
    }),
    execute: async (interaction, ctx) => {
      return executeInvitesLeaderboard(interaction, ctx);
    },
  },
];

async function executeInvitesLeaderboard(interaction, ctx) {
  const limitRaw = interaction.options.getInteger('limit');
  const limit = Math.min(Math.max(limitRaw || 10, 1), 25);
  const { getRepos } = require('../../services/db');
  const repos = getRepos();
  const list = await repos.invitesRepo.getLeaderboard(interaction.guild.id, limit);

  if (!list || list.length === 0) {
    return v2(droxContainer({
      title: `🏆 ${ctx.bi(['Top Inviters', 'لوحة صدارة الدعوات'])}`,
      description: ctx.bi(['No invites recorded yet in this server.', 'لا توجد أي دعوات مسجلة في هذا السيرفر حتى الآن.']),
      thumbnailUrl: interaction.guild.iconURL({ size: 256 }) || undefined,
      footer: `${interaction.guild.name} · Invite Tracker`,
    }));
  }

  const badges = ['🥇', '🥈', '🥉'];
  const lines = list.map((item, index) => {
    const rank = badges[index] || `\`#${index + 1}\``;
    return `${rank} <@${item.userId}> — **${item.net}** ${ctx.bi(['invites', 'دعوة'])} (📥 ${item.regular} • 🎁 ${item.bonus} • 🚪 ${item.leaves})`;
  });

  return v2(droxContainer({
    title: `🏆 ${ctx.bi([`Top Inviters · ${interaction.guild.name}`, `متصدرو الدعوات في ${interaction.guild.name}`])}`,
    description: lines.join('\n'),
    thumbnailUrl: interaction.guild.iconURL({ size: 256 }) || undefined,
    footer: `${interaction.guild.name} · Top ${list.length}`,
  }));
}
