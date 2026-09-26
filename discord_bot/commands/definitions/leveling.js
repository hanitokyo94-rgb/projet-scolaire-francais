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
    id: 'profile',
    name: 'profile',
    category: 'leveling',
    defaultPermission: null,
    registration: () => ({
      name: 'profile',
      description: 'Render a canvas-drawn profile (rank) card as PNG',
      description_localizations: { ar: 'بطاقة بروفايل (Rank Card) مرسومة بالكامل' },
      dm_permission: false,
      options: [{ type: OPT.USER, name: 'member', description: 'Target member (default: you)', description_localizations: { ar: 'العضو (افتراضي: أنت)' }, required: false }],
    }),
    execute: async (interaction, ctx) => {
      const member = (await interaction.options.getMember('member')) || interaction.member;
      const level  = require('../../level');

      await interaction.deferReply();

      // ── XP data (same shared store the dashboard + /rank read) ────────────
      const { user } = await level.getUserData(interaction.guild.id, member.id);
      const totalXp  = (user.textXp || 0) + (user.voiceXp || 0) + (user.reactionXp || 0);
      const lvl      = level.getLevelFromXp(totalXp);
      let spent = 0;
      for (let i = 0; i < lvl; i++) spent += level.xpForLevel(i);
      const inLevelXp = totalXp - spent;
      const needXp    = level.xpForLevel(lvl);

      // ── Rank = position when the whole guild is sorted by total XP ────────
      let rank = null;
      try {
        const repos    = ctx.repos();
        const allUsers = (await repos.levelRepo.getByGuildId(interaction.guild.id)) || {};
        const ranking  = Object.entries(allUsers)
          .map(([uid, d]) => ({ uid, xp: (d.textXp || 0) + (d.voiceXp || 0) + (d.reactionXp || 0) }))
          .filter((u) => u.xp > 0)
          .sort((a, b) => b.xp - a.xp);
        const idx = ranking.findIndex((u) => u.uid === member.id);
        if (idx >= 0) rank = idx + 1;
      } catch {}

      // ── Presence (only when presences are actually available) ─────────────
      const pstatus = member.presence?.status;
      const online  = pstatus === 'online' || pstatus === 'idle' || pstatus === 'dnd';

      // ── Badges — dynamic from this member's real numbers ─────────────────
      const badges = [
        { unlocked: totalXp > 0 },                                  // First XP
        { unlocked: (user.textXp || 0) >= 1000 },                   // Chatterbox
        { unlocked: (user.voiceXp || 0) >= 1000 },                  // Voice regular
        { unlocked: (user.reactionXp || 0) >= 200 },                // Reactor
        { unlocked: lvl >= 10 },                                    // Level 10+
        { unlocked: rank !== null && rank <= 10 },                  // Top 10
      ];

      // ── Equipped customization (background / color skin) — per-user global ─
      // Read from the SAME json documents the dashboard customization page
      // writes; any failure silently falls back to the default look.
      let backgroundUrl = null;
      let cardColor     = null;
      let badgeImage    = null;
      try {
        const repos = ctx.repos();
        const { PC_NS_CATALOG, PC_NS_EQUIPPED, resolveColorStops } = require('../../../shared/config/profile-customization-defaults');
        const eq = await repos.jsonDocumentRepo.get(PC_NS_EQUIPPED, member.id);
        if (eq && (eq.backgroundId || eq.colorId || eq.userColor || eq.badgeId)) {
          const needCatalog = !!(eq.backgroundId || eq.colorId || eq.badgeId);
          const cat = needCatalog
            ? await repos.jsonDocumentRepo.getOrDefault(PC_NS_CATALOG, 'items', { items: [] })
            : null;
          const findItem = (id) => (cat && Array.isArray(cat.items) ? cat.items.find((i) => i && i.id === id && i.enabled !== false) : null);

          if (eq.backgroundId) {
            const bg = findItem(eq.backgroundId);
            if (bg && bg.kind === 'background' && bg.url) backgroundUrl = bg.url;
          }
          if (eq.userColor && Array.isArray(eq.userColor.colors) && eq.userColor.colors.length) {
            cardColor = { type: eq.userColor.type, colors: resolveColorStops(eq.userColor) };
          } else if (eq.colorId) {
            const col = findItem(eq.colorId);
            if (col && col.kind === 'color') cardColor = { type: col.colorType, colors: resolveColorStops(col) };
          }
          if (eq.badgeId) {
            const bd = findItem(eq.badgeId);
            if (bd && bd.kind === 'badge' && bd.url) badgeImage = bd.url;
          }
        }
      } catch { /* customization is best-effort — the default card still renders */ }

      const { renderProfileCard } = require('../profile-card');
      const buffer = await renderProfileCard({
        name:      member.displayName,
        username:  member.user.username,
        status:    online ? 'online' : 'offline',
        avatarUrl: member.user.displayAvatarURL({ extension: 'png', size: 256, forceStatic: true }),
        totalXP:   totalXp,
        currentXP: inLevelXp,
        maxXP:     needXp,
        level:     lvl,
        rep:       0,
        rank,
        badges,
        backgroundUrl,
        color:     cardColor,
        badgeImage,
      });

      return { files: [{ attachment: buffer, name: `profile-${member.user.username}.png` }] };
    },
  },

];
