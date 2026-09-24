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

];
