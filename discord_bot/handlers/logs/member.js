'use strict';

const { dispatchLog } = require('../../logs/dispatcher');
const { resolveExecutor, AuditLogEvent } = require('../../logs/audit');
const { formatPermissionChanges, formatTimestamp } = require('../../logs/formatters');
const { getLogsConfig } = require('../../logs/cache');

module.exports = (client) => {
  // Member Join
  client.on('guildMemberAdd', async (member) => {
    const config = await getLogsConfig(member.guild.id).catch(() => null);
    const tf = config?.timeFormat || '12h';
    const loc = config?.locale || 'ar';

    dispatchLog({
      guild: member.guild,
      category: 'members',
      event: 'memberJoin',
      client,
      payload: {
        title: '📥 Member Joined',
        author: member.user,
        member,
        color: '#2ECC71',
        fields: [
          { name: 'User', value: `${member} (\`${member.user.tag}\`)`, inline: true },
          { name: 'User ID', value: `\`${member.id}\``, inline: true },
          { name: 'Account Created', value: formatTimestamp(member.user.createdTimestamp, tf, loc), inline: false },
          { name: 'Member Count', value: `${member.guild.memberCount}`, inline: true }
        ],
        priority: 3
      }
    });
  });

  // Member Leave (also includes Kicks)
  client.on('guildMemberRemove', async (member) => {
    const guild = member.guild;
    const config = await getLogsConfig(guild.id).catch(() => null);
    const tf = config?.timeFormat || '12h';
    const loc = config?.locale || 'ar';

    // Resolve if it was a kick
    const kickAudit = await resolveExecutor(guild, AuditLogEvent.MemberKick, member.id, 500);

    if (kickAudit) {
      dispatchLog({
        guild,
        category: 'members',
        event: 'memberLeave',
        client,
        payload: {
          title: '🥾 Member Kicked',
          author: member.user,
          member,
          color: '#E74C3C',
          fields: [
            { name: 'Kicked Member', value: `${member} (\`${member.user.tag}\`)`, inline: true },
            { name: 'ID', value: `\`${member.id}\``, inline: true },
            { name: 'Executor', value: `${kickAudit.executor}`, inline: true },
            { name: 'Reason', value: kickAudit.reason || 'No reason specified', inline: false }
          ],
          priority: 2
        }
      });
      return;
    }

    // Normal leave
    const rolesList = member.roles.cache
      .filter(r => r.name !== '@everyone')
      .map(r => `${r}`)
      .join(', ') || 'None';

    dispatchLog({
      guild,
      category: 'members',
      event: 'memberLeave',
      client,
      payload: {
        title: '📤 Member Left',
        author: member.user,
        member,
        color: '#95A5A6',
        fields: [
          { name: 'User', value: `${member} (\`${member.user.tag}\`)`, inline: true },
          { name: 'User ID', value: `\`${member.id}\``, inline: true },
          { name: 'Joined Server', value: member.joinedTimestamp ? formatTimestamp(member.joinedTimestamp, tf, loc) : 'Unknown', inline: false },
          { name: 'Roles', value: rolesList, inline: false }
        ],
        priority: 3
      }
    });
  });

  // Member Ban
  client.on('guildBanAdd', async (ban) => {
    const guild = ban.guild;
    const user = ban.user;

    const banAudit = await resolveExecutor(guild, AuditLogEvent.MemberBanAdd, user.id, 500);

    dispatchLog({
      guild,
      category: 'members',
      event: 'memberBan',
      client,
      payload: {
        title: '🔨 Member Banned',
        author: user,
        color: '#8E44AD',
        fields: [
          { name: 'Banned User', value: `${user} (\`${user.tag}\`)`, inline: true },
          { name: 'User ID', value: `\`${user.id}\``, inline: true },
          { name: 'Executor', value: banAudit ? `${banAudit.executor}` : 'Unknown', inline: true },
          { name: 'Reason', value: (banAudit?.reason) || ban.reason || 'No reason specified', inline: false }
        ],
        priority: 1
      }
    });
  });

  // Member Unban
  client.on('guildBanRemove', async (ban) => {
    const guild = ban.guild;
    const user = ban.user;

    const unbanAudit = await resolveExecutor(guild, AuditLogEvent.MemberBanRemove, user.id, 500);

    dispatchLog({
      guild,
      category: 'members',
      event: 'memberUnban',
      client,
      payload: {
        title: '🔓 Member Unbanned',
        author: user,
        color: '#2ECC71',
        fields: [
          { name: 'User', value: `${user} (\`${user.tag}\`)`, inline: true },
          { name: 'ID', value: `\`${user.id}\``, inline: true },
          { name: 'Executor', value: unbanAudit ? `${unbanAudit.executor}` : 'Unknown', inline: true }
        ],
        priority: 2
      }
    });
  });

  // Member Update (Timeout, Nickname, Roles)
  client.on('guildMemberUpdate', async (oldMember, newMember) => {
    const guild = newMember.guild;
    const user = newMember.user;

    // 1. Timeout Changes
    const oldTimeout = oldMember.communicationDisabledUntilTimestamp;
    const newTimeout = newMember.communicationDisabledUntilTimestamp;

    if (oldTimeout !== newTimeout) {
      if (newTimeout && newTimeout > Date.now()) {
        // Timeout Added
        const timeoutAudit = await resolveExecutor(guild, AuditLogEvent.MemberUpdate, newMember.id, 500);
        const durationMs = newTimeout - Date.now();
        const durationStr = Math.round(durationMs / 60000) + 'm'; // E.g., "10m"
        const config = await getLogsConfig(guild.id).catch(() => null);

        dispatchLog({
          guild,
          category: 'members',
          event: 'memberTimeout',
          client,
          payload: {
            title: '🤫 Member Timed Out',
            author: user,
            member: newMember,
            color: '#E67E22',
            fields: [
              { name: 'User', value: `${newMember}`, inline: true },
              { name: 'Duration', value: `\`${durationStr}\` (Until ${formatTimestamp(newTimeout, config?.timeFormat || '12h', config?.locale || 'ar')})`, inline: true },
              { name: 'Executor', value: timeoutAudit ? `${timeoutAudit.executor}` : 'Unknown', inline: true },
              { name: 'Reason', value: timeoutAudit?.reason || 'No reason specified', inline: false }
            ],
            priority: 1
          }
        });
      } else if (oldTimeout && (!newTimeout || newTimeout <= Date.now())) {
        // Timeout Removed
        const timeoutAudit = await resolveExecutor(guild, AuditLogEvent.MemberUpdate, newMember.id, 500);

        dispatchLog({
          guild,
          category: 'members',
          event: 'memberTimeout',
          client,
          payload: {
            title: '🔊 Member Timeout Removed',
            author: user,
            member: newMember,
            color: '#2ECC71',
            fields: [
              { name: 'User', value: `${newMember}`, inline: true },
              { name: 'Executor', value: timeoutAudit ? `${timeoutAudit.executor}` : 'Unknown', inline: true }
            ],
            priority: 2
          }
        });
      }
    }

    // 2. Nickname Change
    if (oldMember.nickname !== newMember.nickname) {
      dispatchLog({
        guild,
        category: 'members',
        event: 'memberUpdate',
        client,
        payload: {
          title: '✏️ Nickname Changed',
          author: user,
          member: newMember,
          color: '#E67E22',
          fields: [
            { name: 'Member', value: `${newMember}`, inline: true },
            { name: 'Before', value: `\`${oldMember.nickname || oldMember.user.username}\``, inline: true },
            { name: 'After', value: `\`${newMember.nickname || newMember.user.username}\``, inline: true }
          ],
          priority: 3
        }
      });
    }

    // 3. Roles Update
    const oldRoles = oldMember.roles.cache;
    const newRoles = newMember.roles.cache;

    if (oldRoles.size !== newRoles.size) {
      const added = newRoles.filter(r => !oldRoles.has(r.id)).map(r => `${r}`).join(', ');
      const removed = oldRoles.filter(r => !newRoles.has(r.id)).map(r => `${r}`).join(', ');

      const roleAudit = await resolveExecutor(guild, AuditLogEvent.MemberRoleUpdate, newMember.id, 500);
      const fields = [{ name: 'Member', value: `${newMember}`, inline: true }];

      if (added) fields.push({ name: 'Role Added', value: added, inline: false });
      if (removed) fields.push({ name: 'Role Removed', value: removed, inline: false });
      if (roleAudit) fields.push({ name: 'Updated By', value: `${roleAudit.executor}`, inline: true });

      dispatchLog({
        guild,
        category: 'members',
        event: 'memberUpdate',
        client,
        payload: {
          title: '🛡️ Member Roles Updated',
          author: user,
          member: newMember,
          color: '#E67E22',
          fields,
          priority: 3
        }
      });
    }

    // 4. Boost Status Change (supports the Boost welcome system + members category)
    if (oldMember.premiumSinceTimestamp !== newMember.premiumSinceTimestamp) {
      const startedBoosting = Boolean(newMember.premiumSinceTimestamp) && !oldMember.premiumSinceTimestamp;
      const boostCount = newMember.guild.premiumSubscriptionCount;
      const tier = newMember.guild.premiumTier;

      dispatchLog({
        guild,
        category: 'members',
        event: 'memberBoost',
        client,
        payload: {
          title: startedBoosting ? '🚀 Member Started Boosting' : '💔 Member Stopped Boosting',
          author: user,
          member: newMember,
          color: startedBoosting ? '#F47FFF' : '#95A5A6',
          fields: [
            { name: 'Member', value: `${newMember} (\`${user.tag}\`)`, inline: true },
            { name: 'Total Boosts', value: `\`${boostCount ?? 'Unknown'}\``, inline: true },
            { name: 'Server Tier', value: tier > 0 ? `\`Level ${tier}\`` : '`None`', inline: true }
          ],
          priority: 2
        }
      });
    }

    // 5. Avatar Change
    if (oldMember.displayAvatarURL() !== newMember.displayAvatarURL()) {
      dispatchLog({
        guild,
        category: 'members',
        event: 'avatarChange',
        client,
        payload: {
          title: '🖼️ Member Avatar Changed',
          author: user,
          color: '#E67E22',
          thumbnail: newMember.displayAvatarURL({ forceStatic: true }),
          fields: [
            { name: 'Member', value: `${newMember}`, inline: true },
            { name: 'Old Avatar', value: `[Click here](${oldMember.displayAvatarURL()})`, inline: true },
            { name: 'New Avatar', value: `[Click here](${newMember.displayAvatarURL()})`, inline: true }
          ],
          priority: 3
        }
      });
    }
  });
};
