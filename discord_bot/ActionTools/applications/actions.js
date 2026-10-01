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
  PermissionFlagsBits,
} = require('discord.js');
const { applyPlaceholders } = require('./render');

/**
 * @param {object} ctx
 * @param {import('discord.js').Guild} ctx.guild
 * @param {import('discord.js').GuildMember|null} ctx.member    applicant, if still in the guild
 * @param {import('discord.js').User|null}        ctx.user      applicant
 * @param {string}                                [ctx.applicantId]
 * @param {object} ctx.panel
 * @param {object} ctx.button
 * @param {string} ctx.stage   'submit' | 'accept' | 'deny' — for log lines
 * @param {object} ctx.vars    placeholder substitutions
 * @param {(userId: string) => Promise<void>} [ctx.blockUser]
 * @param {object[]} actions
 * @returns {Promise<{ ran: number; failed: number; errors: string[] }>}
 */
async function runActions(ctx, actions) {
  const list = Array.isArray(actions) ? actions : [];
  let ran = 0;
  let failed = 0;
  const errors = [];

  for (const action of list) {
    try {
      const res = await runOne(ctx, action);
      const isOk = typeof res === 'object' && res !== null ? res.success : Boolean(res);
      if (isOk) {
        ran++;
      } else {
        failed++;
        const errMsg = (res && res.error) || 'Action execution failed';
        errors.push(errMsg);
        console.warn(
          `[Applications] action ${action?.kind} incomplete (${ctx.stage}, panel ${ctx.panel?.id}): ${errMsg}`,
        );
      }
    } catch (err) {
      failed++;
      errors.push(err.message);
      console.error(
        `[Applications] action ${action?.kind} failed (${ctx.stage}, panel ${ctx.panel?.id}):`,
        err.message,
      );
    }
  }

  return { ran, failed, errors };
}

async function runOne(ctx, action) {
  if (!action || typeof action !== 'object') return false;

  const applicantId = ctx.applicantId || ctx.user?.id || ctx.member?.id;

  switch (action.kind) {
    case 'add_role': {
      let member = ctx.member;
      if (!member && ctx.guild && applicantId) {
        member = await ctx.guild.members.fetch(applicantId).catch(() => null);
        if (member) ctx.member = member;
      }
      if (!member) {
        const msg = `Applicant (${applicantId || 'unknown'}) is not in guild`;
        console.warn(`[Applications] Cannot add role: ${msg}`);
        return { success: false, error: msg };
      }

      const roleInput = action.roleIds || action.roleId || action.roles;
      const { valid, errors } = await resolveValidRoles(ctx.guild, roleInput);
      if (!valid.length) {
        return { success: false, error: errors.join('; ') || 'No valid roles to add' };
      }

      const reason = `Application ${ctx.stage}: ${ctx.button?.label || ctx.panel?.name || ''}`.slice(0, 512);
      let successCount = 0;
      const roleErrors = [];

      // Add roles individually using PUT route (member.roles.add with single ID)
      // so Discord doesn't reject a full-array PATCH when member has other unmanageable roles (e.g. Booster).
      for (const roleId of valid) {
        try {
          await member.roles.add(roleId, reason);
          successCount++;
        } catch (roleErr) {
          const errText = `Failed to add role ${roleId}: ${roleErr.message}`;
          console.error(`[Applications] ${errText}`);
          roleErrors.push(errText);
        }
      }

      if (successCount === 0 && roleErrors.length > 0) {
        return { success: false, error: roleErrors.join('; ') };
      }
      return { success: successCount > 0, error: roleErrors.length ? roleErrors.join('; ') : null };
    }

    case 'remove_role': {
      let member = ctx.member;
      if (!member && ctx.guild && applicantId) {
        member = await ctx.guild.members.fetch(applicantId).catch(() => null);
        if (member) ctx.member = member;
      }
      if (!member) {
        return { success: false, error: `Applicant (${applicantId || 'unknown'}) is not in guild` };
      }

      const roleInput = action.roleIds || action.roleId || action.roles;
      const { valid, errors } = await resolveValidRoles(ctx.guild, roleInput);
      if (!valid.length) {
        return { success: false, error: errors.join('; ') || 'No valid roles to remove' };
      }

      const reason = `Application ${ctx.stage}: ${ctx.button?.label || ctx.panel?.name || ''}`.slice(0, 512);
      let successCount = 0;
      const roleErrors = [];

      for (const roleId of valid) {
        try {
          await member.roles.remove(roleId, reason);
          successCount++;
        } catch (roleErr) {
          const errText = `Failed to remove role ${roleId}: ${roleErr.message}`;
          console.error(`[Applications] ${errText}`);
          roleErrors.push(errText);
        }
      }

      if (successCount === 0 && roleErrors.length > 0) {
        return { success: false, error: roleErrors.join('; ') };
      }
      return { success: successCount > 0, error: roleErrors.length ? roleErrors.join('; ') : null };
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
      const targetUser = ctx.user || (applicantId ? { id: applicantId } : null);
      if (!ctx.blockUser || !targetUser) return false;
      await ctx.blockUser(targetUser.id);
      return true;
    }

    default:
      return false;
  }
}

/**
 * Robust asynchronous role resolution and hierarchy validation.
 * Fetches roles and bot member when missing from cache.
 * Returns { valid: string[], errors: string[] }
 */
async function resolveValidRoles(guild, roleIds) {
  const errors = [];
  if (!guild) return { valid: [], errors: ['Guild is undefined'] };

  const raw = Array.isArray(roleIds) ? roleIds : (roleIds ? [roleIds] : []);
  const ids = raw
    .map((r) => (typeof r === 'object' && r && 'id' in r ? String(r.id) : String(r ?? '')))
    .map((s) => s.trim())
    .filter(Boolean);

  if (!ids.length) return { valid: [], errors };

  let me = guild.members.me;
  if (!me && typeof guild.members.fetchMe === 'function') {
    me = await guild.members.fetchMe().catch(() => null);
  }

  const myHighest = me?.roles?.highest?.position ?? 0;
  const hasManageRoles = me?.permissions?.has(PermissionFlagsBits.ManageRoles) ?? false;

  if (me && !hasManageRoles) {
    const permMsg = `Bot lacks "Manage Roles" permission in server "${guild.name || guild.id}"`;
    console.warn(`[Applications] ${permMsg}`);
    errors.push(permMsg);
  }

  const valid = [];
  for (const id of ids) {
    let role = guild.roles.cache.get(id);
    if (!role && typeof guild.roles.fetch === 'function') {
      role = await guild.roles.fetch(id).catch(() => null);
    }

    if (!role) {
      const msg = `Role ${id} does not exist in server "${guild.name || guild.id}"`;
      console.warn(`[Applications] ${msg}`);
      errors.push(msg);
      continue;
    }

    if (role.managed) {
      const msg = `Role "${role.name}" (${id}) is managed by an integration/bot and cannot be assigned`;
      console.warn(`[Applications] ${msg}`);
      errors.push(msg);
      continue;
    }

    if (me && role.position >= myHighest) {
      const msg = `Role "${role.name}" (position ${role.position}) is higher than or equal to bot's highest role "${me.roles.highest?.name}" (position ${myHighest}). Put the bot's role HIGHER in Server Settings > Roles!`;
      console.warn(`[Applications] ${msg}`);
      errors.push(msg);
      continue;
    }

    valid.push(role.id);
  }

  return { valid, errors };
}

/**
 * Drops role ids the guild no longer has and roles the bot cannot assign
 * (higher than its own top role, or managed by an integration).
 * Kept for synchronous caller compatibility.
 */
function validRoles(guild, roleIds) {
  if (!guild) return [];
  const raw = Array.isArray(roleIds) ? roleIds : (roleIds ? [roleIds] : []);
  const ids = raw
    .map((r) => (typeof r === 'object' && r && 'id' in r ? String(r.id) : String(r ?? '')))
    .map((s) => s.trim())
    .filter(Boolean);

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
    `> **Applicant:** <@${ctx.user?.id || ctx.applicantId}>`
  );
}

module.exports = { runActions, runOne, validRoles, resolveValidRoles };
