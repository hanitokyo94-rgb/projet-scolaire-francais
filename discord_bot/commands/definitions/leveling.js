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

      // ── PRIMARY: GLOBAL level & XP — the account-wide system that follows
      //    the user across ALL servers (the same figures the /profile card
      //    shows), always active, no per-guild setup needed. ─────────────────
      const glevel = require('../../level/global');
      const { user: g } = await glevel.getUserData(member.id);
      const totalXp = Number(g.xp) || ((Number(g.textXp) || 0) + (Number(g.voiceXp) || 0));
      const lvl = glevel.getLevelFromXp(totalXp);
      let gRank = null;
      try { gRank = await glevel.getGlobalRank(member.id); } catch {}
      const maxed = lvl >= glevel.MAX_LEVEL;
      const spent = glevel.totalXpForLevel(lvl);
      const inLevel = Math.max(0, totalXp - spent);
      const need = glevel.xpForLevel(lvl);

      const gline = (label, xp) => `**${label}** — ${xp.toLocaleString('en-US')} XP`;
      const desc = [
        `> 🌍 **${ctx.bi(['Global', 'عالمي'])} — ${ctx.bi(['Level', 'المستوى'])} ${lvl}**${maxed ? ' 🏆 MAX' : ''}`,
        '',
        gline(ctx.bi(['💬 Text', '💬 النصي']), Number(g.textXp) || 0),
        gline(ctx.bi(['🎙️ Voice', '🎙️ الصوتي']), Number(g.voiceXp) || 0),
        '',
        `${progressBar(maxed ? need : inLevel, need)} \`${maxed ? 'MAX' : `${inLevel}/${need}`}\``,
        `**${ctx.bi(['Total XP', 'إجمالي XP'])}** — ${totalXp.toLocaleString('en-US')}`,
        gRank ? `**${ctx.bi(['Global Rank', 'الترتيب العالمي'])}** — #${gRank}` : '',
      ].filter(Boolean).join('\n');

      // ── OPTIONAL: per-server levels — only when the guild actually turned
      //    the server-level system on from the dashboard. ────────────────────
      let guildSection = '';
      try {
        const level = require('../../level');
        const setup = await level.getSetup(interaction.guild.id);
        if (setup.enabled) {
          const { user } = await level.getUserData(interaction.guild.id, member.id);
          const line = (label, xp, glvl) => {
            const inL = xp - level.totalXpForLevel(glvl);
            const nd = level.xpForLevel(glvl);
            return `**${label}** — LVL **${glvl}** (${xp} XP)\n${progressBar(inL, nd)} \`${inL}/${nd}\``;
          };
          guildSection = '\n\n' + [
            `**🖥️ ${ctx.bi(['Server', 'هذا السيرفر'])}**`,
            line(ctx.bi(['💬 Text', '💬 النصي']), user.textXp || 0, user.textLevel || 0),
            line(ctx.bi(['🎙️ Voice', '🎙️ الصوتي']), user.voiceXp || 0, user.voiceLevel || 0),
          ].join('\n');
        }
      } catch { /* guild section is best-effort */ }

      return v2(droxContainer({
        title: `🏆 ${member.displayName}`,
        description: desc + guildSection,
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

      await interaction.deferReply();

      // ── GLOBAL XP data — the user-level system that follows the account
      //    across ALL servers (separate from per-guild server levels; the
      //    guild-level /rank command still uses that other system). ─────────
      const glevel = require('../../level/global');
      const { user: g } = await glevel.getUserData(member.id);
      const totalXp = Number(g.xp) || ((Number(g.textXp) || 0) + (Number(g.voiceXp) || 0));
      const lvl     = glevel.getLevelFromXp(totalXp);
      const spent   = glevel.totalXpForLevel(lvl);
      const inLevelXp = Math.max(0, totalXp - spent);
      const needXp    = glevel.xpForLevel(lvl);
      const maxed     = lvl >= glevel.MAX_LEVEL;

      // ── Rank = GLOBAL position when every tracked user is sorted by XP ───
      let rank = null;
      try {
        rank = await glevel.getGlobalRank(member.id);
      } catch {}

      // ── Presence (only when presences are actually available) ─────────────
      const pstatus = member.presence?.status;
      const online  = pstatus === 'online' || pstatus === 'idle' || pstatus === 'dnd';

      // ── Badges — dynamic from the member's real GLOBAL numbers ───────────
      const badges = [
        { unlocked: totalXp > 0 },                                  // First XP
        { unlocked: (Number(g.textXp) || 0) >= 1000 },              // Chatterbox
        { unlocked: (Number(g.voiceXp) || 0) >= 1000 },             // Voice regular
        { unlocked: lvl >= 10 },                                    // Level 10+
        { unlocked: lvl >= 50 },                                    // Level 50+
        { unlocked: rank !== null && rank <= 10 },                  // Global Top 10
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
        currentXP: maxed ? needXp : inLevelXp,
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
