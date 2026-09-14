'use strict';
// ─── Commands · definitions/utility.js ───────────────────────────────────────
// Utility slash commands: info cards, polls, reminders, embed builder,
// bot messaging, help. All read the same dashboard-managed config.

const { PermissionFlagsBits, ChannelType } = require('discord.js');
const { droxEmbed, parseHexColor, tsDiscord } = require('../helpers');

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
      const fields = [
        { name: ctx.bi(['Owner', 'المالك']), value: owner ? `<@${owner.id}>` : '—', inline: true },
        { name: ctx.bi(['Members', 'الأعضاء']), value: `**${g.memberCount}**`, inline: true },
        { name: ctx.bi(['Created', 'أنشئ في']), value: tsDiscord(g.createdTimestamp), inline: true },
        { name: ctx.bi(['Text / Voice channels', 'قنوات نصية / صوتية']), value: `**${channels.filter((c) => c.type === ChannelType.GuildText).size}** / **${channels.filter((c) => c.type === ChannelType.GuildVoice).size}**`, inline: true },
        { name: ctx.bi(['Roles', 'الرتب']), value: `**${g.roles.cache.size}**`, inline: true },
        { name: ctx.bi(['Boosts', 'البوستات']), value: `**${g.premiumSubscriptionCount || 0}** (L${g.premiumTier})`, inline: true },
      ];
      return { embeds: [droxEmbed(ctx.lang, `🏛️ ${g.name}`, `${g.description ? `${g.description}\n` : ''}${ctx.bi(['Server overview', 'نظرة عامة على السيرفر'])}`).setThumbnail(g.iconURL({ size: 256 })).addFields(fields)] };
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
      const fields = [
        { name: ctx.bi(['Joined server', 'دخل السيرفر']), value: tsDiscord(member.joinedTimestamp), inline: true },
        { name: ctx.bi(['Account created', 'إنشاء الحساب']), value: tsDiscord(member.user.createdTimestamp), inline: true },
        { name: ctx.bi(['Roles', 'الرتب']), value: roles.size ? roles.map((r) => `<@&${r.id}>`).slice(0, 15).join(' ') : '—', inline: false },
      ];
      if (member.isCommunicationDisabled()) {
        fields.push({ name: ctx.bi(['Muted until', 'مكتوم حتى']), value: tsDiscord(member.communicationDisabledUntilTimestamp), inline: true });
      }
      return { embeds: [droxEmbed(ctx.lang, `👤 ${member.displayName}`, member.user.bot ? '🤖 Bot' : ctx.bi(['Member overview', 'بطاقة العضو'])).setThumbnail(member.user.displayAvatarURL({ size: 256 })).addFields(fields)] };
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
      return { embeds: [droxEmbed(ctx.lang, `🖼️ ${member.displayName}`, `[${ctx.bi(['Open full size', 'افتح الحجم الكامل'])}](${url})`).setImage(url)] };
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
      const embed = droxEmbed(ctx.lang, `📊 ${question}`, description).setFooter({ text: `${ctx.bi(['Poll by', 'تصويت بواسطة'])} ${interaction.user.username}` });
      return { embeds: [embed], react: options.length ? NUMBER_EMOJIS.slice(0, options.length) : ['👍', '👎'] };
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
      return { embeds: [droxEmbed(ctx.lang, ctx.bi(['Reminder set', 'تم تعيين التذكير']), `⏰ <@${interaction.user.id}> — ${text}\n🕒 ${ctx.bi(['In', 'بعد'])} **${timer.formatDuration(ms)}**`)] };
    },
  },

  // ── embed ──────────────────────────────────────────────────────────────────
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
      const fields = [
        { name: ctx.bi(['Servers', 'السيرفرات']), value: `**${c.guilds.cache.size}**`, inline: true },
        { name: ctx.bi(['Ping', 'البنق']), value: `**${Math.round(c.ws.ping)}ms**`, inline: true },
        { name: ctx.bi(['Uptime', 'مدة التشغيل']), value: `**${fmt(up)}**`, inline: true },
        { name: ctx.bi(['Memory', 'الذاكرة']), value: `**${Math.round(process.memoryUsage().heapUsed / 1048576)}MB**`, inline: true },
        { name: ctx.bi(['Library', 'المكتبة']), value: 'discord.js v14', inline: true },
        { name: 'Dashboard', value: '**drox dashboard**', inline: true },
      ];
      return { embeds: [droxEmbed(ctx.lang, '🤖 Drox Agent', ctx.bi(['Everything you see here is managed live from the dashboard.', 'كل اللي بتشوفه هنا بيتحكم فيه مباشرة من لوحة التحكم.'])).setThumbnail(c.user.displayAvatarURL({ size: 256 })).addFields(fields)] };
    },
  },

  // ── help ───────────────────────────────────────────────────────────────────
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
      // Reads the LIVE merged config: what the dashboard enables/disables is
      // exactly what members see here.
      const config = await ctx.loadConfig();
      const CATEGORY_ICONS = { moderation: '🛡️', utility: '🧰', fun: '🎮', leveling: '🏆', music: '🎵', economy: '💰', ai: '🤖' };
      const groups = new Map();
      for (const entry of config.commands) {
        if (!groups.has(entry.category)) groups.set(entry.category, []);
        groups.get(entry.category).push(entry);
      }
      const fields = [];
      for (const [category, list] of groups) {
        const enabled = list.filter((c) => c.enabled).map((c) => `\`/${c.name}\``);
        if (!enabled.length) continue;
        fields.push({ name: `${CATEGORY_ICONS[category] || '•'} ${category}`, value: enabled.join(' '), inline: false });
      }
      return { embeds: [droxEmbed(ctx.lang, ctx.bi(['Available commands', 'الأوامر المتاحة']), ctx.bi(['Only enabled commands are listed — managed from the Drox dashboard.', 'الأوامر المعروضة هي المفعّلة فقط — وتتم إدارتها من لوحة تحكم Drox.'])).addFields(fields.slice(0, 10))] };
    },
  },
];
