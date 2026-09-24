'use strict';
// ─── Commands · definitions/leveling.js ──────────────────────────────────────
// Leveling commands: rank card + leaderboard + streak. Data comes from the
// shared repos — the exact same numbers the dashboard pages manage.

const { droxContainer, v2 } = require('../v2');

const OPT = { SUBCOMMAND: 1, STRING: 3, INTEGER: 4, USER: 6 };

function progressBar(current, total, size = 12) {
  if (total <= 0) return '⬜'.repeat(size);
  const filled = Math.max(1, Math.min(size, Math.round((current / total) * size)));
  return '🟧'.repeat(filled) + '⬜'.repeat(size - filled);
}

module.exports = [
  {
    id: 'rank',
    name: 'rank',
    category: 'leveling',
    defaultPermission: null,
    registration: () => ({
      name: 'rank',
      description: 'Show your level card',
      description_localizations: { ar: 'عرض بطاقة المستوى' },
      dm_permission: false,
      options: [{ type: OPT.USER, name: 'member', description: 'Target member (default: you)', description_localizations: { ar: 'العضو (افتراضي: أنت)' }, required: false }],
    }),
    execute: async (interaction, ctx) => {
      const member = (await interaction.options.getMember('member')) || interaction.member;
      const level = require('../../level');
      const { user } = await level.getUserData(interaction.guild.id, member.id);
      const line = (label, xp, lvl) => {
        const inLevel = xp - level.totalXpForLevel(lvl);
        const need = level.xpForLevel(lvl);
        return `**${label}** — LVL **${lvl}** (${xp} XP)\n${progressBar(inLevel, need)} \`${inLevel}/${need}\``;
      };
      const desc = [
        line(ctx.bi(['💬 Text', '💬 النصي']), user.textXp || 0, user.textLevel || 0),
        '',
        line(ctx.bi(['🎙️ Voice', '🎙️ الصوتي']), user.voiceXp || 0, user.voiceLevel || 0),
      ].join('\n');
      return v2(droxContainer({
        title: `🏆 ${member.displayName}`,
        description: desc,
        thumbnailUrl: member.user.displayAvatarURL({ size: 128 }) || undefined,
      }));
    },
  },

  {
    id: 'leaderboard',
    name: 'leaderboard',
    category: 'leveling',
    defaultPermission: null,
    registration: () => ({
      name: 'leaderboard',
      description: 'Show the server leaderboard',
      description_localizations: { ar: 'عرض لوحة صدارة السيرفر' },
      dm_permission: false,
      options: [{
        type: OPT.STRING, name: 'scope', description: 'Text, voice or combined', description_localizations: { ar: 'نصي أو صوتي أو إجمالي' }, required: false,
        choices: [
          { name: 'combined · إجمالي', value: 'all' },
          { name: 'text · نصي', value: 'text' },
          { name: 'voice · صوتي', value: 'voice' },
        ],
      }],
    }),
    execute: async (interaction, ctx) => {
      const scope = interaction.options.getString('scope') || 'all';
      const repos = ctx.repos();
      const allUsers = (await repos.levelRepo.getByGuildId(interaction.guild.id)) || {};
      const key = scope === 'text' ? 'textXp' : scope === 'voice' ? 'voiceXp' : null;
      const sorted = Object.entries(allUsers)
        .map(([uid, d]) => ({ uid, a: d[key || 'textXp'] || 0, b: d[key || 'voiceXp'] || 0 }))
        .filter((u) => u.a + u.b > 0)
        .sort((x, y) => key ? y[key] - x[key] : (y.a + y.b) - (x.a + x.b))
        .slice(0, 10);
      if (!sorted.length) return { content: ctx.bi('No XP data yet — start chatting!', 'مفيش بيانات XP لسه — ابدأوا اتكلموا!'), ephemeral: true };
      const medals = ['🥇', '🥈', '🥉'];
      const lines = sorted.map((u, i) => {
        const medal = medals[i] || `**${i + 1}.**`;
        const show = key ? u[key] : u.a + u.b;
        return `${medal} <@${u.uid}> — **${show}** XP`;
      });
      return v2(droxContainer({
        title: `🏆 ${ctx.bi(['Server leaderboard', 'صدارة السيرفر'])} — ${scope === 'text' ? '💬' : scope === 'voice' ? '🎙️' : '🌐'}`,
        description: lines.join('\n'),
      }));
    },
  },

  {
    id: 'streak',
    name: 'streak',
    category: 'leveling',
    defaultPermission: null,
    registration: () => ({
      name: 'streak',
      description: 'Your daily activity streak: view, leaderboard, shop and more',
      description_localizations: { ar: 'سلسلة نشاطك اليومية: عرض، صدارة، متجر والمزيد' },
      dm_permission: false,
      options: [
        {
          type: OPT.SUBCOMMAND, name: 'view', description: 'Show your streak card (or another member\'s)', description_localizations: { ar: 'عرض بطاقة سلسلتك أو سلسلة عضو آخر' },
          options: [{ type: OPT.USER, name: 'member', description: 'Target member (default: you)', description_localizations: { ar: 'العضو (افتراضي: أنت)' }, required: false }],
        },
        {
          type: OPT.SUBCOMMAND, name: 'leaderboard', description: 'Top streak members of the server', description_localizations: { ar: 'أعضاء الأكثر سلسلة في السيرفر' },
          options: [{
            type: OPT.STRING, name: 'scope', description: 'Rank by', description_localizations: { ar: 'الترتيب حسب' }, required: false,
            choices: [
              { name: 'current streak · السلسلة الحالية', value: 'current' },
              { name: 'longest streak · الأطول', value: 'longest' },
              { name: 'points · النقاط', value: 'points' },
            ],
          }],
        },
        { type: OPT.SUBCOMMAND, name: 'freeze', description: 'Buy a streak freeze with points', description_localizations: { ar: 'شراء تجميد لحماية السلسلة بالنقاط' } },
        {
          type: OPT.SUBCOMMAND, name: 'gift', description: 'Gift points to another member', description_localizations: { ar: 'إهداء نقاط لعضو آخر' },
          options: [
            { type: OPT.USER, name: 'user', description: 'Who receives the points', description_localizations: { ar: 'المستلم' }, required: true },
            { type: OPT.INTEGER, name: 'amount', description: 'Points to gift', description_localizations: { ar: 'عدد النقاط' }, required: true, min_value: 1 },
          ],
        },
        { type: OPT.SUBCOMMAND, name: 'recovery', description: 'Restore a recently lost streak with points', description_localizations: { ar: 'استعادة سلسلة مفقودة حديثاً بالنقاط' } },
        { type: OPT.SUBCOMMAND, name: 'shop', description: 'Browse the streak shop', description_localizations: { ar: 'تصفح متجر السلسلة' } },
        {
          type: OPT.SUBCOMMAND, name: 'buy', description: 'Buy a shop item or spendable', description_localizations: { ar: 'شراء سلعة من المتجر' },
          options: [{ type: OPT.STRING, name: 'item', description: 'Item name (see /streak shop)', description_localizations: { ar: 'اسم السلعة (شوف /streak shop)' }, required: true }],
        },
        {
          type: OPT.SUBCOMMAND, name: 'vault', description: 'Banked points vault (unlocks at a milestone)', description_localizations: { ar: 'خزنة النقاط (تُفتح عند إنجاز محدد)' },
          options: [
            {
              type: OPT.STRING, name: 'action', description: 'Vault action', description_localizations: { ar: 'الإجراء' }, required: false,
              choices: [
                { name: 'status · الحالة', value: 'status' },
                { name: 'deposit · إيداع', value: 'deposit' },
                { name: 'withdraw · سحب', value: 'withdraw' },
              ],
            },
            { type: OPT.INTEGER, name: 'amount', description: 'Amount (deposit/withdraw)', description_localizations: { ar: 'المبلغ (إيداع/سحب)' }, required: false, min_value: 1 },
          ],
        },
        {
          type: OPT.SUBCOMMAND, name: 'squad', description: 'Squads: compete as a team', description_localizations: { ar: 'الفرق: نافس كفريق' },
          options: [
            {
              type: OPT.STRING, name: 'action', description: 'Squad action', description_localizations: { ar: 'الإجراء' }, required: false,
              choices: [
                { name: 'info · عرض', value: 'info' },
                { name: 'create · إنشاء', value: 'create' },
                { name: 'join · انضمام', value: 'join' },
                { name: 'leave · مغادرة', value: 'leave' },
              ],
            },
            { type: OPT.STRING, name: 'name', description: 'Squad name (create/join)', description_localizations: { ar: 'اسم الفريق (إنشاء/انضمام)' }, required: false, max_length: 24 },
          ],
        },
        {
          type: OPT.SUBCOMMAND, name: 'reset', description: 'Admin: reset a member\'s streak', description_localizations: { ar: 'للإدارة: تصفير سلسلة عضو' },
          options: [{ type: OPT.USER, name: 'member', description: 'Target member', description_localizations: { ar: 'العضو المستهدف' }, required: true }],
        },
      ],
    }),
    execute: async (interaction, ctx) => {
      const streak = require('../../ActionTools/streak');
      const { PermissionFlagsBits } = require('discord.js');
      const sub = interaction.options.getSubcommand() || 'view';
      const guild = interaction.guild;
      const fail = (msg) => ({ content: msg, ephemeral: true });
      const ok = (text, title) => v2(droxContainer({ title: title || `🔥 ${ctx.bi(['Streak', 'السلسلة'])}`, description: text }));

      if (sub === 'view') {
        const target = interaction.options.getMember('member') || interaction.member;
        const view = await streak.getStreakView(guild.id, target.id);
        const u = view.user;
        if (!u || ((u.current || 0) <= 0 && (u.best || 0) <= 0 && (u.points || 0) <= 0)) {
          return ok(ctx.bi([
            `**${target.displayName}** has no streak yet — send messages (≥ the minimum length) to start day 1!`,
            `**${target.displayName}** لا توجد لديه سلسلة بعد — أرسل رسائل (بالحد الأدنى المطلوب) لتبدأ يوم 1!`,
          ]));
        }
        const wk = view.weekDays;
        const lines = [
          ctx.bi([`**Current:** 🔥 ${u.current || 0} day(s)`, `**الحالية:** 🔥 ${u.current || 0} يوم`]),
          ctx.bi([`**Longest:** 🏆 ${u.best || 0} day(s)`, `**الأطول:** 🏆 ${u.best || 0} يوم`]),
          ctx.bi([`**Points:** ⭐ ${u.points || 0}${(u.vaultPoints || 0) > 0 ? `  •  🏦 vault: ${u.vaultPoints}` : ''}`, `**النقاط:** ⭐ ${u.points || 0}${(u.vaultPoints || 0) > 0 ? `  •  🏦 الخزنة: ${u.vaultPoints}` : ''}`]),
          ctx.bi([`**Freezes:** 🧊 ${u.freezes || 0}`, `**التجميدات:** 🧊 ${u.freezes || 0}`]),
          view.settings.activeDay?.message || view.settings.activeDay?.message === undefined
            ? ctx.bi([`**Today:** ${view.countedToday}/${view.settings.antiFarm?.maxCountedPerDay ?? 20} counted messages`, `**اليوم:** ${view.countedToday}/${view.settings.antiFarm?.maxCountedPerDay ?? 20} رسالة محتسبة`]) : null,
          ctx.bi([`**This week:** ${wk} active day(s)${view.qualified ? ' ✅ qualified' : ''}`, `**هذا الأسبوع:** ${wk} يوم نشاط${view.qualified ? ' ✅ مؤهل' : ''}`]),
          u.badge ? ctx.bi(['💎 Custom badge owner', '💎 صاحب شارة مخصصة']) : null,
          u.multiplierUntil && Date.now() < u.multiplierUntil ? ctx.bi([`✖️ 2× points until <t:${Math.floor(u.multiplierUntil / 1000)}:R>`, `✖️ مضاعف نقاط حتى <t:${Math.floor(u.multiplierUntil / 1000)}:R>`]) : null,
          (u.lostStreak >= 2) ? ctx.bi([`💔 Lost a ${u.lostStreak}-day streak — you can restore it with \`/streak recovery\``, `💔 انكسرت سلسلة ${u.lostStreak} يوم — يمكنك استعادتها بـ \`/streak recovery\``]) : null,
          `-# ${view.hint}`,
        ].filter(Boolean);
        return v2(droxContainer({
          title: `🔥 ${target.displayName} — ${ctx.bi(['streak card', 'بطاقة السلسلة'])}`,
          description: lines.join('\n'),
          thumbnailUrl: target.user?.displayAvatarURL?.({ size: 128 }) || undefined,
        }));
      }

      if (sub === 'leaderboard') {
        const scope = interaction.options.getString('scope') || 'current';
        const rows = await streak.getLeaderboardRows(guild.id, scope, 10);
        if (!rows.length) {
          return ok(ctx.bi(['No streaks yet — be the first to start one!', 'لا توجد سلاسل بعد — كن أول من يبدأ!']));
        }
        const medals = ['🥇', '🥈', '🥉'];
        const lines = rows.map((r, i) => {
          const badge = medals[i] || `**${i + 1}.**`;
          const parts = [`${badge} <@${r.id}>${r.badge ? ' 💎' : ''}`];
          if (scope === 'points') parts.push(`⭐ **${r.points}**`);
          else if (scope === 'longest') parts.push(`🏆 **${r.best}** يوم`);
          else parts.push(`🔥 **${r.current}** يوم (الأطول ${r.best})`);
          return parts.join(' — ');
        });
        return v2(droxContainer({
          title: `🏆 ${ctx.bi(['Streak leaderboard', 'صدارة السلسلة'])}`,
          description: lines.join('\n'),
        }));
      }

      if (sub === 'freeze') {
        const r = await streak.buyFreeze(guild, interaction.member);
        return r.ok ? ok(r.text) : fail(r.error);
      }

      if (sub === 'gift') {
        const targetUser = interaction.options.getUser('user', true);
        const amount = interaction.options.getInteger('amount', true);
        const r = await streak.giftPoints(guild, interaction.member.id, targetUser.id, amount);
        return r.ok ? ok(r.text) : fail(r.error);
      }

      if (sub === 'recovery') {
        const r = await streak.recoverStreak(guild, interaction.member);
        return r.ok ? ok(r.text) : fail(r.error);
      }

      if (sub === 'shop') {
        const s = (await streak.loadSettings(guild.id)) || {};
        const items = Array.isArray(s.shop) ? s.shop : [];
        const sp = s.spendables || {};
        const spRows = [
          ['extraFreeze', '🧊', ctx.bi(['Extra freeze', 'تجميد إضافي'])],
          ['multiplierToken', '✖️', ctx.bi(['2× points token (24h)', 'مضاعف نقاط (24 ساعة)'])],
          ['customBadge', '💎', ctx.bi(['Custom badge', 'شارة مخصصة'])],
          ['nicknameFlair', '🔥', ctx.bi(['Name flair 🔥N', 'شارة الاسم 🔥N'])],
        ].filter(([k]) => sp[k]?.enabled).map(([k, e, label]) => `${e} \`${k}\` — ${label} — **${sp[k].cost}**⭐`);
        const body = [
          items.length ? `**${ctx.bi(['Shop items', 'سلع المتجر'])}:**\n${items.map((it) => `• \`${it.id || it.name}\` — **${it.name}**${it.description ? ` — ${it.description}` : ''} — **${it.cost}**⭐`).join('\n')}` : ctx.bi(['No custom shop items configured by the admins yet.', 'لم تضف الإدارة سلعاً مخصصة بعد.']),
          spRows.length ? `\n**${ctx.bi(['Spendables', 'سلع قابلة للشراء'])}:**\n${spRows.join('\n')}` : '',
          `\n-# ${ctx.bi(['Buy with: /streak buy <item>', 'اشترِ بـ: /streak buy <اسم السلعة>'])}`,
        ].filter(Boolean).join('\n');
        return v2(droxContainer({ title: `🛒 ${ctx.bi(['Streak shop', 'متجر السلسلة'])}`, description: body }));
      }

      if (sub === 'buy') {
        const query = interaction.options.getString('item', true).trim();
        // spendable aliases first, then dashboard shop items
        const sp = (await streak.loadSettings(guild.id))?.spendables || {};
        const aliasMap = {
          freeze: 'extraFreeze', extrafreeze: 'extraFreeze', 'extra_freeze': 'extraFreeze', تجميد: 'extraFreeze',
          multiplier: 'multiplierToken', token: 'multiplierToken', مضاعف: 'multiplierToken',
          badge: 'customBadge', شارة: 'customBadge',
          flair: 'nicknameFlair', اسم: 'nicknameFlair',
        };
        const kind = aliasMap[query.toLowerCase()];
        if (kind && sp[kind]?.enabled) {
          const r = await streak.buySpendable(guild, interaction.member, kind);
          return r.ok ? ok(r.text) : fail(r.error);
        }
        const r = await streak.buyShopItem(guild, interaction.member, query);
        if (!r.ok && kind) {
          const r2 = await streak.buySpendable(guild, interaction.member, kind);
          return r2.ok ? ok(r2.text) : fail(r.error);
        }
        return r.ok ? ok(r.text) : fail(r.error);
      }

      if (sub === 'vault') {
        const action = interaction.options.getString('action') || 'status';
        const amount = interaction.options.getInteger('amount') || 0;
        const r = await streak.vaultOp(guild, interaction.member, action, amount);
        return r.ok ? ok(r.text, `🏦 ${ctx.bi(['Vault', 'الخزنة'])}`) : fail(r.error);
      }

      if (sub === 'squad') {
        const action = interaction.options.getString('action') || 'info';
        const name = interaction.options.getString('name') || '';
        if ((action === 'create' || action === 'join') && !name) {
          return fail(ctx.bi(['Provide a squad name.', 'اكتب اسم الفريق.']));
        }
        const r = await streak.squadOp(guild, interaction.member, action, name);
        return r.ok ? ok(r.text, `⚔️ ${ctx.bi(['Squads', 'الفرق'])}`) : fail(r.error);
      }

      if (sub === 'reset') {
        if (!interaction.member.permissions?.has?.(PermissionFlagsBits.ManageGuild)) {
          return fail(ctx.bi(['You need **Manage Server** permission to reset streaks.', 'تحتاج صلاحية **إدارة السيرفر** لتصفير السلاسل.']));
        }
        const target = interaction.options.getUser('member', true);
        const r = await streak.resetUserStreak(guild, target.id);
        return r.ok ? ok(r.text) : fail(r.error);
      }

      return fail(ctx.bi(['Unknown subcommand.', 'أمر فرعي غير معروف.']));
    },
  },
];
