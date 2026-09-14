'use strict';
// ─── Commands · helpers.js ───────────────────────────────────────────────────
// Shared guards and small utilities used by the command definitions.

const { PermissionFlagsBits, EmbedBuilder } = require('discord.js');

/**
 * Guard a moderation action against self-targeting, bots, role hierarchy
 * (both the invoker's and the bot's). Returns a bilingual error pair
 * [en, ar] or null when the action is allowed.
 */
function moderationGuard(interaction, target, def) {
  const invoker = interaction.member;
  const me = interaction.guild.members.me;
  const self = interaction.user.id === target?.id;
  const onBot = target?.id === interaction.client.user.id;
  const onOwner = target?.id === interaction.guild.ownerId;

  if (self) return ['You cannot use this action on yourself.', 'مينفعش تستخدم الإجراء ده على نفسك.'];
  if (onBot) return ['You cannot use this action on the bot.', 'مينفعش تستخدم الإجراء ده على البوت نفسه.'];
  if (onOwner) return ['You cannot use this action on the server owner.', 'مينفعش تستخدم الإجراء ده على مالك السيرفر.'];
  if (!target) return ['Member not found.', 'العضو غير موجود.'];
  if (target.user?.bot) return ['You cannot use this action on bots.', 'مينفعش تستخدم الإجراء ده على البوتات.'];

  const invokerIsAdmin = invoker?.permissions?.has(PermissionFlagsBits.Administrator);
  if (!invokerIsAdmin && invoker && target) {
    if (invoker.roles?.highest?.comparePositionTo(target.roles?.highest) <= 0) {
      return ['Your highest role must be above the target member.', 'أعلى رتبة ليك لازم تكون فوق رتبة العضو المستهدف.'];
    }
  }
  if (me && target.roles?.highest && me.roles.highest.comparePositionTo(target.roles.highest) <= 0) {
    return ['My highest role must be above the target member.', 'أعلى رتبة للبوت لازم تكون فوق رتبة العضو المستهدف.'];
  }
  if (def && me && !me.permissions.has(PermissionFlagsBits[def])) {
    return [`I need the **${def}** permission for this.`, `أحتاج صلاحية **${def}** لتنفيذ ده.`];
  }
  return null;
}

/** Build a standard Drox-styled embed (orange accent, footer). */
function droxEmbed(lang, title, description) {
  return new EmbedBuilder()
    .setColor(0xFF6B00)
    .setTitle(title || null)
    .setDescription(description || null)
    .setFooter({ text: lang === 'ar' ? 'Drox Agent' : 'Drox Agent' })
    .setTimestamp();
}

/** Parse a hex color string (#RRGGBB or RRGGBB) to an int, or null. */
function parseHexColor(str) {
  if (typeof str !== 'string') return null;
  const m = str.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(m)) return null;
  return parseInt(m, 16);
}

/** Format a Discord snowflake date as a localized timestamp tag. */
function tsDiscord(date) {
  if (!date) return '—';
  return `<t:${Math.floor(new Date(date).getTime() / 1000)}:R>`;
}

/** Best-effort DM to a user; never throws. */
async function safeDM(user, payload) {
  try {
    await user?.send?.(payload);
    return true;
  } catch {
    return false;
  }
}

module.exports = { moderationGuard, droxEmbed, parseHexColor, tsDiscord, safeDM };
