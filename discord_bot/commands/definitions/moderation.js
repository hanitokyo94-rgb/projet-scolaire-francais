'use strict';
// ─── Commands · definitions/moderation.js ────────────────────────────────────
// Real moderation slash commands. Every action double-checks Discord
// permissions + role hierarchy at execution time (the dashboard gates are
// applied by the dispatcher before these run).

const { PermissionFlagsBits, ChannelType } = require('discord.js');
const { moderationGuard, safeDM } = require('../helpers');
const { v2, droxContainer } = require('../v2');

// Discord API option type codes (plain JSON payloads — no builders needed).
const OPT = { STRING: 3, INTEGER: 4, USER: 6, CHANNEL: 7, ROLE: 8 };

const TIMEOUT_CHOICES = [
  { name: '60 seconds · 60 ثانية', value: 60 },
  { name: '5 minutes · 5 دقائق', value: 300 },
  { name: '10 minutes · 10 دقائق', value: 600 },
  { name: '1 hour · ساعة', value: 3600 },
  { name: '1 day · يوم', value: 86400 },
  { name: '1 week · أسبوع', value: 604800 },
];

// Shared bulk-delete engine behind /purge and /clear — same gates, same
// 14-day Discord API limit handling, optional per-member filter.
// Permission checks use interaction.appPermissions (the LIVE snapshot Discord
// ships inside the interaction payload). The cached channel object can carry
// stale overwrites after downtime, which made the old pre-check pass while
// the API still answered "Missing Access" — surfacing the generic error.
async function bulkDeleteMessages(interaction, ctx, count, member, title) {
  const livePerms = interaction.appPermissions
    || interaction.guild?.members?.me?.permissionsIn(interaction.channel)
    || null;
  if (livePerms) {
    if (!livePerms.has(PermissionFlagsBits.ViewChannel)) {
      return { content: ctx.bi(['I can\'t see this channel — give me **View Channel** access first.', 'ما أقدر أشوف هالقناة — احتاج صلاحية **عرض القنوات** أولاً.']), ephemeral: true };
    }
    if (!livePerms.has(PermissionFlagsBits.ReadMessageHistory)) {
      return { content: ctx.bi(['I can\'t read this channel\'s history — give me **Read Message History**.', 'ما أقدر أقرأ سجل هالقناة — احتاج صلاحية **قراءة سجل الرسائل**.']), ephemeral: true };
    }
    if (!livePerms.has(PermissionFlagsBits.ManageMessages)) {
      return { content: ctx.bi(['I need **Manage Messages** in this channel to delete messages.', 'احتاج صلاحية **إدارة الرسائل** في هالقناة حتى أحذف الرسائل.']), ephemeral: true };
    }
  }

  // Fresh channel object straight from the API (live overwrites), falling
  // back to the cached interaction channel if the fetch itself is denied.
  const channel = await interaction.client.channels.fetch(interaction.channelId).catch(() => null) || interaction.channel;
  if (!channel || typeof channel.isTextBased !== 'function' || !channel.isTextBased() || channel.isDMBased?.()) {
    return { content: ctx.bi(['Messages can only be cleared inside a text channel.', 'مسح الرسائل متاح فقط داخل القنوات النصية.']), ephemeral: true };
  }

  // Slash always sends count; prefix/alias invocations may omit it → default.
  const effectiveCount = Math.min(100, Math.max(1, Number(count) || 10));

  let fetched;
  try {
    fetched = await channel.messages.fetch({ limit: 100 });
  } catch (e) {
    return { content: ctx.bi([`I couldn't read messages in that channel (${e.message}).`, `ما قدرت أقرأ رسائل هالقناة (${e.message}).`]), ephemeral: true };
  }
  let candidates = fetched;
  if (member) candidates = candidates.filter((m) => m.author?.id === member.id);
  // Discord bulk-delete refuses anything older than 14 days — filter first.
  const cutoff = Date.now() - 14 * 86400 * 1000;
  const deletable = [...candidates.values()].filter((m) => m.createdTimestamp >= cutoff).slice(0, effectiveCount);

  if (deletable.length === 0) {
    if (member) {
      return { content: ctx.bi([`No recent messages from <@${member.id}> to delete.`, `ما فيه رسائل حديثة من <@${member.id}> لحذفها.`]), ephemeral: true };
    }
    return { content: ctx.bi(['Nothing to delete — messages here are older than 14 days (Discord bulk-delete limit).', 'ما فيه شي يُحذف — الرسائل هنا أقدم من ١٤ يوم (حد ديسكورد للحذف الجماعي).']), ephemeral: true };
  }

  let deleted = null;
  try {
    deleted = await channel.bulkDelete(deletable, true);
  } catch (e) {
    return { content: ctx.bi([`Discord refused the bulk delete (${e.message}). Check my **Manage Messages** permission in this channel.`, `ديسكورد رفض الحذف الجماعي (${e.message}). تحقق من صلاحية **إدارة الرسائل** لي في هالقناة.`]), ephemeral: true };
  }

  const n = deleted ? deleted.size : 0;
  return v2(droxContainer({ title, description: `🧹 **${n}** ${ctx.bi(['messages deleted', 'رسالة تم حذفها'])}${member ? ` — <@${member.id}>` : ''}` }));
}

module.exports = [
  // ── ban ────────────────────────────────────────────────────────────────────
  {
    id: 'ban',
    name: 'ban',
    category: 'moderation',
    defaultPermission: 'BanMembers',
    registration: () => ({
      name: 'ban',
      description: 'Ban a member from the server',
      description_localizations: { ar: 'حظر عضو من السيرفر' },
      dm_permission: false,
      options: [
        { type: OPT.USER, name: 'member', description: 'Member to ban', description_localizations: { ar: 'العضو المراد حظره' }, required: true },
        { type: OPT.STRING, name: 'reason', description: 'Reason', description_localizations: { ar: 'السبب' }, required: false, max_length: 200 },
        { type: OPT.INTEGER, name: 'delete_days', description: 'Delete message history (days)', description_localizations: { ar: 'حذف سجل الرسائل (أيام)' }, required: false, min_value: 0, max_value: 7 },
      ],
    }),
    execute: async (interaction, ctx) => {
      const member = await interaction.options.getMember('member');
      const reason = interaction.options.getString('reason') || '—';
      const deleteDays = interaction.options.getInteger('delete_days') || 0;
      const guard = moderationGuard(interaction, member, 'BanMembers');
      if (guard) return { content: ctx.bi(guard), ephemeral: true };
      await member.ban({ reason: `${reason} — by ${interaction.user.tag}`, deleteMessageSeconds: deleteDays * 86400 });
      await safeDM(member.user, {
        content: ctx.bi([`You have been banned from **${interaction.guild.name}**.`, `تم حظرك من سيرفر **${interaction.guild.name}**.`]) + `\n📋 ${reason}`,
      });
      return v2(droxContainer({ title: ctx.bi(['Member banned', 'تم حظر العضو']), description: `🔨 <@${member.id}> — ${reason}` }));
    },
  },

  // ── kick ───────────────────────────────────────────────────────────────────
  {
    id: 'kick',
    name: 'kick',
    category: 'moderation',
    defaultPermission: 'KickMembers',
    registration: () => ({
      name: 'kick',
      description: 'Kick a member from the server',
      description_localizations: { ar: 'طرد عضو من السيرفر' },
      dm_permission: false,
      options: [
        { type: OPT.USER, name: 'member', description: 'Member to kick', description_localizations: { ar: 'العضو المراد طرده' }, required: true },
        { type: OPT.STRING, name: 'reason', description: 'Reason', description_localizations: { ar: 'السبب' }, required: false, max_length: 200 },
      ],
    }),
    execute: async (interaction, ctx) => {
      const member = await interaction.options.getMember('member');
      const reason = interaction.options.getString('reason') || '—';
      const guard = moderationGuard(interaction, member, 'KickMembers');
      if (guard) return { content: ctx.bi(guard), ephemeral: true };
      await safeDM(member.user, {
        content: ctx.bi([`You have been kicked from **${interaction.guild.name}**.`, `تم طردك من سيرفر **${interaction.guild.name}**.`]) + `\n📋 ${reason}`,
      });
      await member.kick(`${reason} — by ${interaction.user.tag}`);
      return v2(droxContainer({ title: ctx.bi(['Member kicked', 'تم طرد العضو']), description: `👢 <@${member.id}> — ${reason}` }));
    },
  },

  // ── timeout ────────────────────────────────────────────────────────────────
  {
    id: 'timeout',
    name: 'timeout',
    category: 'moderation',
    defaultPermission: 'ModerateMembers',
    registration: () => ({
      name: 'timeout',
      description: 'Temporarily mute a member',
      description_localizations: { ar: 'كتم عضو مؤقتاً' },
      dm_permission: false,
      options: [
        { type: OPT.USER, name: 'member', description: 'Member to mute', description_localizations: { ar: 'العضو المراد كتمه' }, required: true },
        { type: OPT.INTEGER, name: 'duration', description: 'Duration', description_localizations: { ar: 'المدة' }, required: true, choices: TIMEOUT_CHOICES },
        { type: OPT.STRING, name: 'reason', description: 'Reason', description_localizations: { ar: 'السبب' }, required: false, max_length: 200 },
      ],
    }),
    execute: async (interaction, ctx) => {
      const member = await interaction.options.getMember('member');
      const duration = interaction.options.getInteger('duration');
      const reason = interaction.options.getString('reason') || '—';
      const guard = moderationGuard(interaction, member, 'ModerateMembers');
      if (guard) return { content: ctx.bi(guard), ephemeral: true };
      await member.timeout(duration * 1000, `${reason} — by ${interaction.user.tag}`);
      return v2(droxContainer({ title: ctx.bi(['Member muted', 'تم كتم العضو']), description: `🔇 <@${member.id}> — ${reason}\n⏱️ ${duration >= 86400 ? `${duration / 86400}d` : duration >= 3600 ? `${duration / 3600}h` : duration >= 60 ? `${duration / 60}m` : `${duration}s`}` }));
    },
  },

  // ── untimeout ──────────────────────────────────────────────────────────────
  {
    id: 'untimeout',
    name: 'untimeout',
    category: 'moderation',
    defaultPermission: 'ModerateMembers',
    registration: () => ({
      name: 'untimeout',
      description: "Remove a member's timeout",
      description_localizations: { ar: 'إزالة الكتم المؤقت عن عضو' },
      dm_permission: false,
      options: [{ type: OPT.USER, name: 'member', description: 'Member', description_localizations: { ar: 'العضو' }, required: true }],
    }),
    execute: async (interaction, ctx) => {
      const member = await interaction.options.getMember('member');
      const guard = moderationGuard(interaction, member, 'ModerateMembers');
      if (guard) return { content: ctx.bi(guard), ephemeral: true };
      if (!member.isCommunicationDisabled()) return { content: ctx.bi(['That member is not muted.', 'العضو مش متكتم أصلاً.']), ephemeral: true };
      await member.timeout(null);
      return v2(droxContainer({ title: ctx.bi(['Timeout removed', 'تم إزالة الكتم']), description: `🔊 <@${member.id}>` }));
    },
  },

  // ── warn ───────────────────────────────────────────────────────────────────
  {
    id: 'warn',
    name: 'warn',
    category: 'moderation',
    defaultPermission: 'ModerateMembers',
    registration: () => ({
      name: 'warn',
      description: 'Warn a member with a reason',
      description_localizations: { ar: 'تحذير عضو مع السبب' },
      dm_permission: false,
      options: [
        { type: OPT.USER, name: 'member', description: 'Member to warn', description_localizations: { ar: 'العضو المراد تحذيره' }, required: true },
        { type: OPT.STRING, name: 'reason', description: 'Reason', description_localizations: { ar: 'السبب' }, required: true, max_length: 200 },
      ],
    }),
    execute: async (interaction, ctx) => {
      const member = await interaction.options.getMember('member');
      const reason = interaction.options.getString('reason');
      const guard = moderationGuard(interaction, member, null);
      if (guard) return { content: ctx.bi(guard), ephemeral: true };
      const repos = ctx.repos();
      const warn = { userId: member.id, reason, moderatorId: interaction.user.id, at: new Date().toISOString() };
      await repos.warnRepo.add(interaction.guild.id, warn);
      const warns = (await repos.warnRepo.getByGuildId(interaction.guild.id)) || [];
      const count = warns.filter((w) => w && w.userId === member.id).length;
      await safeDM(member.user, {
        content: ctx.bi([`You have been warned in **${interaction.guild.name}** (#${count}).`, `تم تحذيرك في سيرفر **${interaction.guild.name}** (#${count}).`]) + `\n📋 ${reason}`,
      });
      return v2(droxContainer({ title: ctx.bi(['Member warned', 'تم تحذير العضو']), description: `⚠️ <@${member.id}> — ${reason}\n🔢 ${ctx.bi(['Total warnings', 'إجمالي التحذيرات'])}: **${count}**` }));
    },
  },

  // ── purge ──────────────────────────────────────────────────────────────────
  {
    id: 'purge',
    name: 'purge',
    category: 'moderation',
    defaultPermission: 'ManageMessages',
    registration: () => ({
      name: 'purge',
      description: 'Bulk delete messages in a channel',
      description_localizations: { ar: 'حذف الرسائل بالجملة من قناة' },
      dm_permission: false,
      options: [
        { type: OPT.INTEGER, name: 'count', description: '1-100 messages', description_localizations: { ar: 'عدد الرسائل ١-١٠٠' }, required: true, min_value: 1, max_value: 100 },
        { type: OPT.USER, name: 'member', description: 'Only this member\'s messages', description_localizations: { ar: 'رسائل عضو محدد فقط' }, required: false },
      ],
    }),
    execute: async (interaction, ctx) => {
      const count = interaction.options.getInteger('count');
      // await normalizes BOTH backends: slash options return the member
      // synchronously, but the prefix/alias bridge shim returns a Promise —
      // without await the Promise itself was truthy and broke the filter.
      const member = await interaction.options.getMember('member');
      return bulkDeleteMessages(interaction, ctx, count, member, ctx.bi(['Messages purged', 'تم حذف الرسائل']));
    },
  },

  // ── clear ──────────────────────────────────────────────────────────────
  // Same bulk-delete engine as /purge under the more familiar name.
  {
    id: 'clear',
    name: 'clear',
    category: 'moderation',
    defaultPermission: 'ManageMessages',
    registration: () => ({
      name: 'clear',
      description: 'Clear messages in a channel',
      description_localizations: { ar: 'مسح الرسائل من القناة' },
      dm_permission: false,
      options: [
        { type: OPT.INTEGER, name: 'count', description: '1-100 messages', description_localizations: { ar: 'عدد الرسائل ١-١٠٠' }, required: true, min_value: 1, max_value: 100 },
        { type: OPT.USER, name: 'member', description: 'Only this member\'s messages', description_localizations: { ar: 'رسائل عضو محدد فقط' }, required: false },
      ],
    }),
    execute: async (interaction, ctx) => {
      const count = interaction.options.getInteger('count');
      // Same await-for-bridge normalization as /purge above.
      const member = await interaction.options.getMember('member');
      return bulkDeleteMessages(interaction, ctx, count, member, ctx.bi(['Messages cleared', 'تم مسح الرسائل']));
    },
  },

  // ── slowmode ───────────────────────────────────────────────────────────────
  {
    id: 'slowmode',
    name: 'slowmode',
    category: 'moderation',
    defaultPermission: 'ManageChannels',
    registration: () => ({
      name: 'slowmode',
      description: 'Set channel slowmode delay',
      description_localizations: { ar: 'ضبط وضع البطء للقناة' },
      dm_permission: false,
      options: [
        { type: OPT.INTEGER, name: 'seconds', description: '0 = off · 0 = إيقاف', required: true, min_value: 0, max_value: 21600 },
        { type: OPT.CHANNEL, name: 'channel', description: 'Target channel (default: here)', description_localizations: { ar: 'القناة (افتراضي: الحالية)' }, required: false, channel_types: [ChannelType.GuildText] },
      ],
    }),
    execute: async (interaction, ctx) => {
      const channel = interaction.options.getChannel('channel') || interaction.channel;
      const seconds = interaction.options.getInteger('seconds');
      if (!interaction.member.permissionsIn(channel).has(PermissionFlagsBits.ManageChannels)) {
        return { content: ctx.bi(['You need **ManageChannels** for that channel.', 'تحتاج صلاحية **إدارة القنوات** في القناة دي.']), ephemeral: true };
      }
      await channel.setRateLimitPerUser(seconds, `slowmode by ${interaction.user.tag}`);
      return v2(droxContainer({ title: ctx.bi(['Slowmode updated', 'تم تحديث وضع البطء']), description: `🐌 <#${channel.id}> — **${seconds === 0 ? ctx.bi(['off', 'مغلق']) : `${seconds}s`}**` }));
    },
  },

  // ── unban ──────────────────────────────────────────────────────────────────
  {
    id: 'unban',
    name: 'unban',
    category: 'moderation',
    defaultPermission: 'BanMembers',
    registration: () => ({
      name: 'unban',
      description: 'Unban a user by their ID',
      description_localizations: { ar: 'رفع الحظر عن مستخدم بالمعرف' },
      dm_permission: false,
      options: [{ type: OPT.STRING, name: 'user_id', description: 'User ID', description_localizations: { ar: 'معرف المستخدم' }, required: true, max_length: 20 }],
    }),
    execute: async (interaction, ctx) => {
      const userId = interaction.options.getString('user_id').trim();
      if (!/^\d{17,20}$/.test(userId)) return { content: ctx.bi(['That does not look like a valid user ID.', 'القيمة دي مش شكلها معرف مستخدم صحيح.']), ephemeral: true };
      await interaction.guild.bans.remove(userId, `unban by ${interaction.user.tag}`).catch(() => null);
      return v2(droxContainer({ title: ctx.bi(['User unbanned', 'تم رفع الحظر']), description: `✅ <@${userId}>` }));
    },
  },

  // ── lock / unlock ──────────────────────────────────────────────────────────
  {
    id: 'lock',
    name: 'lock',
    category: 'moderation',
    defaultPermission: 'ManageChannels',
    registration: () => ({
      name: 'lock',
      description: 'Lock the current channel',
      description_localizations: { ar: 'قفل القناة الحالية' },
      dm_permission: false,
      options: [{ type: OPT.STRING, name: 'reason', description: 'Reason', description_localizations: { ar: 'السبب' }, required: false, max_length: 200 }],
    }),
    execute: async (interaction, ctx) => {
      if (!interaction.member.permissionsIn(interaction.channel).has(PermissionFlagsBits.ManageChannels)) {
        return { content: ctx.bi(['You need **ManageChannels** here.', 'تحتاج صلاحية **إدارة القنوات** هنا.']), ephemeral: true };
      }
      const reason = interaction.options.getString('reason') || '—';
      await interaction.channel.permissionOverwrites.edit(interaction.guild.roles.everyone, { SendMessages: false }, { reason: `lock by ${interaction.user.tag}: ${reason}` });
      return v2(droxContainer({ title: ctx.bi(['Channel locked', 'تم قفل القناة']), description: `🔒 <#${interaction.channel.id}> — ${reason}` }));
    },
  },
  {
    id: 'unlock',
    name: 'unlock',
    category: 'moderation',
    defaultPermission: 'ManageChannels',
    registration: () => ({
      name: 'unlock',
      description: 'Unlock the current channel',
      description_localizations: { ar: 'فتح القناة المقفولة' },
      dm_permission: false,
    }),
    execute: async (interaction, ctx) => {
      if (!interaction.member.permissionsIn(interaction.channel).has(PermissionFlagsBits.ManageChannels)) {
        return { content: ctx.bi(['You need **ManageChannels** here.', 'تحتاج صلاحية **إدارة القنوات** هنا.']), ephemeral: true };
      }
      await interaction.channel.permissionOverwrites.edit(interaction.guild.roles.everyone, { SendMessages: null }, { reason: `unlock by ${interaction.user.tag}` });
      return v2(droxContainer({ title: ctx.bi(['Channel unlocked', 'تم فتح القناة']), description: `🔓 <#${interaction.channel.id}>` }));
    },
  },

  // ── addrole / removerole ───────────────────────────────────────────────────
  {
    id: 'addrole',
    name: 'addrole',
    category: 'moderation',
    defaultPermission: 'ManageRoles',
    registration: () => ({
      name: 'addrole',
      description: 'Add a role to a member',
      description_localizations: { ar: 'إضافة رتبة لعضو' },
      dm_permission: false,
      options: [
        { type: OPT.USER, name: 'member', description: 'Member', description_localizations: { ar: 'العضو' }, required: true },
        { type: OPT.ROLE, name: 'role', description: 'Role to add', description_localizations: { ar: 'الرتبة المراد إضافتها' }, required: true },
      ],
    }),
    execute: async (interaction, ctx) => {
      const member = await interaction.options.getMember('member');
      const role = interaction.options.getRole('role');
      const guard = moderationGuard(interaction, member, 'ManageRoles');
      if (guard) return { content: ctx.bi(guard), ephemeral: true };
      if (role.managed) return { content: ctx.bi(['That role is managed by an integration.', 'الرتبة دي مُدارة بواسطة تكامل خارجي.']), ephemeral: true };
      if (member.roles.cache.has(role.id)) return { content: ctx.bi(['The member already has that role.', 'العضو عنده الرتبة دي بالفعل.']), ephemeral: true };
      await member.roles.add(role, `addrole by ${interaction.user.tag}`);
      return v2(droxContainer({ title: ctx.bi(['Role added', 'تمت إضافة الرتبة']), description: `➕ <@${member.id}> ← <@&${role.id}>` }));
    },
  },
  {
    id: 'removerole',
    name: 'removerole',
    category: 'moderation',
    defaultPermission: 'ManageRoles',
    registration: () => ({
      name: 'removerole',
      description: 'Remove a role from a member',
      description_localizations: { ar: 'سحب رتبة من عضو' },
      dm_permission: false,
      options: [
        { type: OPT.USER, name: 'member', description: 'Member', description_localizations: { ar: 'العضو' }, required: true },
        { type: OPT.ROLE, name: 'role', description: 'Role to remove', description_localizations: { ar: 'الرتبة المراد سحبها' }, required: true },
      ],
    }),
    execute: async (interaction, ctx) => {
      const member = await interaction.options.getMember('member');
      const role = interaction.options.getRole('role');
      const guard = moderationGuard(interaction, member, 'ManageRoles');
      if (guard) return { content: ctx.bi(guard), ephemeral: true };
      if (!member.roles.cache.has(role.id)) return { content: ctx.bi(['The member does not have that role.', 'العضو معندوش الرتبة دي.']), ephemeral: true };
      await member.roles.remove(role, `removerole by ${interaction.user.tag}`);
      return v2(droxContainer({ title: ctx.bi(['Role removed', 'تم سحب الرتبة']), description: `➖ <@${member.id}> ← <@&${role.id}>` }));
    },
  },

  // ── nick ───────────────────────────────────────────────────────────────────
  {
    id: 'nick',
    name: 'nick',
    category: 'moderation',
    defaultPermission: 'ManageGuild',
    registration: () => ({
      name: 'nick',
      description: "Change the bot's nickname",
      description_localizations: { ar: 'تغيير اسم البوت المستعار' },
      dm_permission: false,
      options: [{ type: OPT.STRING, name: 'nickname', description: 'New nickname (empty = reset)', description_localizations: { ar: 'الاسم الجديد (فارغ = إعادة ضبط)' }, required: false, max_length: 32 }],
    }),
    execute: async (interaction, ctx) => {
      const nickname = interaction.options.getString('nickname') || '';
      await interaction.guild.members.me.setNickname(nickname || null, `nick by ${interaction.user.tag}`);
      return v2(droxContainer({ title: ctx.bi(['Nickname updated', 'تم تحديث الاسم المستعار']), description: `✏️ ${nickname || ctx.bi(['(reset to username)', '(رجّعنا الاسم الأصلي)'])}` }));
    },
  },
];
