'use strict';

/**
 * Workflow action engine.
 *
 * Each stage (`onSubmit` / `onAccept` / `onDeny`) is a list of
 * `{ kind, roleIds, message, channelId }` records the dashboard authored.
 * `runActions` executes them in order and NEVER throws: one action failing
 * (a role above the bot, a closed DM, a deleted channel) must not abort the
 * decision it is attached to, or a moderator's Accept click would leave the
 * submission half-processed.
 */

const {
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags,
} = require('discord.js');
const { applyPlaceholders } = require('./render');

/**
 * @param {object} ctx
 * @param {import('discord.js').Guild} ctx.guild
 * @param {import('discord.js').GuildMember|null} ctx.member    applicant, if still in the guild
 * @param {import('discord.js').User|null}        ctx.user      applicant
 * @param {object} ctx.panel
 * @param {object} ctx.button
 * @param {string} ctx.stage   'submit' | 'accept' | 'deny' — for log lines
 * @param {object} ctx.vars    placeholder substitutions
 * @param {(userId: string) => Promise<void>} [ctx.blockUser]
 * @param {object[]} actions
 * @returns {Promise<{ ran: number; failed: number }>}
 */
async function runActions(ctx, actions) {
  const list = Array.isArray(actions) ? actions : [];
  let ran = 0;
  let failed = 0;

  for (const action of list) {
    try {
      const did = await runOne(ctx, action);
      if (did) ran++;
    } catch (err) {
      failed++;
      console.error(
        `[Applications] action ${action?.kind} failed (${ctx.stage}, panel ${ctx.panel?.id}):`,
        err.message,
      );
    }
  }

  return { ran, failed };
}

async function runOne(ctx, action) {
  if (!action || typeof action !== 'object') return false;

  switch (action.kind) {
    case 'add_role': {
      const roles = validRoles(ctx.guild, action.roleIds);
      if (!ctx.member || !roles.length) return false;
      await ctx.member.roles.add(roles, `Application ${ctx.stage}: ${ctx.button?.label || ''}`);
      return true;
    }

    case 'remove_role': {
      const roles = validRoles(ctx.guild, action.roleIds);
      if (!ctx.member || !roles.length) return false;
      await ctx.member.roles.remove(roles, `Application ${ctx.stage}: ${ctx.button?.label || ''}`);
      return true;
    }

    case 'send_dm': {
      const text = applyPlaceholders(action.message, ctx.vars);
      if (!ctx.user || !text.trim()) return false;
      // A user with DMs closed is normal, not an error worth a stack trace.
      await ctx.user.send(text.slice(0, 2000)).catch(() => {});
      return true;
    }

    case 'log_channel': {
      if (!action.channelId) return false;
      const channel =
        ctx.guild.channels.cache.get(action.channelId) ||
        (await ctx.guild.channels.fetch(action.channelId).catch(() => null));
      if (!channel || typeof channel.send !== 'function') return false;

      const body =
        applyPlaceholders(action.message, ctx.vars).trim() ||
        defaultLogLine(ctx);
      const container = new ContainerBuilder()
        .setAccentColor(ctx.stage === 'deny' ? 0xed4245 : 0x57f287)
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(body.slice(0, 3900)));
      await channel.send({ components: [container], flags: MessageFlags.IsComponentsV2 });
      return true;
    }

    case 'block_reapply': {
      if (!ctx.blockUser || !ctx.user) return false;
      await ctx.blockUser(ctx.user.id);
      return true;
    }

    default:
      return false;
  }
}

/**
 * Drops role ids the guild no longer has and roles the bot cannot assign
 * (higher than its own top role, or managed by an integration). Filtering here
 * turns a whole-array rejection into a partial success.
 */
function validRoles(guild, roleIds) {
  const ids = Array.isArray(roleIds) ? roleIds : [];
  const me = guild.members.me;
  return ids.filter((id) => {
    const role = guild.roles.cache.get(id);
    if (!role || role.managed) return false;
    if (me && role.position >= me.roles.highest.position) return false;
    return true;
  });
}

function defaultLogLine(ctx) {
  const verb = ctx.stage === 'accept' ? '✅ Accepted' : ctx.stage === 'deny' ? '❌ Denied' : '📋 Submitted';
  return (
    `${verb} — **${ctx.panel?.name || ''}** / ${ctx.button?.label || ''}\n` +
    `> **Applicant:** <@${ctx.user?.id}>`
  );
}

module.exports = { runActions, validRoles };
