'use strict';

const { dispatchLog } = require('../../logs/dispatcher');
const { resolveExecutor, AuditLogEvent } = require('../../logs/audit');
const { formatPermissionChanges, formatOverwriteChanges } = require('../../logs/formatters');

module.exports = (client) => {
  // Channel Create
  client.on('channelCreate', async (channel) => {
    if (!channel.guild) return;
    const guild = channel.guild;

    const createAudit = await resolveExecutor(guild, AuditLogEvent.ChannelCreate, channel.id, 500);

    dispatchLog({
      guild,
      category: 'server',
      event: 'channelCreate',
      client,
      payload: {
        title: '➕ Channel Created',
        color: '#2ECC71',
        fields: [
          { name: 'Channel', value: `${channel} (\`#${channel.name}\`)`, inline: true },
          { name: 'ID', value: `\`${channel.id}\``, inline: true },
          { name: 'Type', value: `\`${channel.type}\``, inline: true },
          { name: 'Created By', value: createAudit ? `${createAudit.executor}` : 'Unknown', inline: true }
        ],
        priority: 2
      }
    });
  });

  // Channel Delete
  client.on('channelDelete', async (channel) => {
    if (!channel.guild) return;
    const guild = channel.guild;

    const deleteAudit = await resolveExecutor(guild, AuditLogEvent.ChannelDelete, channel.id, 500);

    dispatchLog({
      guild,
      category: 'server',
      event: 'channelDelete',
      client,
      payload: {
        title: '🗑️ Channel Deleted',
        color: '#E74C3C',
        fields: [
          { name: 'Channel Name', value: `\`#${channel.name}\``, inline: true },
          { name: 'ID', value: `\`${channel.id}\``, inline: true },
          { name: 'Type', value: `\`${channel.type}\``, inline: true },
          { name: 'Deleted By', value: deleteAudit ? `${deleteAudit.executor}` : 'Unknown', inline: true }
        ],
        priority: 2
      }
    });
  });

  // Channel Update (Slowmode, NSFW, Permissions, Name)
  client.on('channelUpdate', async (oldChannel, newChannel) => {
    if (!newChannel.guild) return;
    const guild = newChannel.guild;

    const fields = [{ name: 'Channel', value: `${newChannel}`, inline: true }];
    let changesFound = false;

    // 1. Name Change
    if (oldChannel.name !== newChannel.name) {
      fields.push(
        { name: 'Old Name', value: `\`#${oldChannel.name}\``, inline: true },
        { name: 'New Name', value: `\`#${newChannel.name}\``, inline: true }
      );
      changesFound = true;
    }

    // 2. Slowmode Change
    if (oldChannel.rateLimitPerUser !== newChannel.rateLimitPerUser) {
      fields.push(
        { name: 'Old Slowmode', value: `\`${oldChannel.rateLimitPerUser}s\``, inline: true },
        { name: 'New Slowmode', value: `\`${newChannel.rateLimitPerUser}s\``, inline: true }
      );
      changesFound = true;
    }

    // 3. NSFW Toggle
    if (oldChannel.nsfw !== newChannel.nsfw) {
      fields.push(
        { name: 'NSFW Mode', value: `\`${oldChannel.nsfw}\` ➔ \`${newChannel.nsfw}\``, inline: true }
      );
      changesFound = true;
    }

    // 4. Overwrite Changes
    if (oldChannel.permissionOverwrites?.cache?.size !== newChannel.permissionOverwrites?.cache?.size || 
        JSON.stringify(oldChannel.permissionOverwrites?.cache) !== JSON.stringify(newChannel.permissionOverwrites?.cache)) {
      const overwritesText = formatOverwriteChanges(oldChannel.permissionOverwrites?.cache, newChannel.permissionOverwrites?.cache, guild);
      if (overwritesText) {
        fields.push({ name: 'Permission Overwrites', value: overwritesText.substring(0, 1024), inline: false });
        changesFound = true;
      }
    }

    if (!changesFound) return;

    const updateAudit = await resolveExecutor(guild, AuditLogEvent.ChannelUpdate, newChannel.id, 500);
    if (updateAudit) {
      fields.push({ name: 'Updated By', value: `${updateAudit.executor}`, inline: true });
    }

    dispatchLog({
      guild,
      category: 'server',
      event: 'channelUpdate',
      client,
      payload: {
        title: '✏️ Channel Updated',
        color: '#E67E22',
        fields,
        priority: 3
      }
    });
  });

  // Role Create
  client.on('roleCreate', async (role) => {
    const guild = role.guild;
    const createAudit = await resolveExecutor(guild, AuditLogEvent.RoleCreate, role.id, 500);

    dispatchLog({
      guild,
      category: 'server',
      event: 'roleCreate',
      client,
      payload: {
        title: '➕ Role Created',
        color: '#2ECC71',
        fields: [
          { name: 'Role', value: `${role} (\`${role.name}\`)`, inline: true },
          { name: 'ID', value: `\`${role.id}\``, inline: true },
          { name: 'Created By', value: createAudit ? `${createAudit.executor}` : 'Unknown', inline: true }
        ],
        priority: 2
      }
    });
  });

  // Role Delete
  client.on('roleDelete', async (role) => {
    const guild = role.guild;
    const deleteAudit = await resolveExecutor(guild, AuditLogEvent.RoleDelete, role.id, 500);

    dispatchLog({
      guild,
      category: 'server',
      event: 'roleDelete',
      client,
      payload: {
        title: '🗑️ Role Deleted',
        color: '#E74C3C',
        fields: [
          { name: 'Role Name', value: `\`${role.name}\``, inline: true },
          { name: 'ID', value: `\`${role.id}\``, inline: true },
          { name: 'Deleted By', value: deleteAudit ? `${deleteAudit.executor}` : 'Unknown', inline: true }
        ],
        priority: 2
      }
    });
  });

  // Role Update (Permissions, Name, Color)
  client.on('roleUpdate', async (oldRole, newRole) => {
    const guild = newRole.guild;
    const fields = [{ name: 'Role', value: `${newRole}`, inline: true }];
    let changesFound = false;

    // 1. Name Change
    if (oldRole.name !== newRole.name) {
      fields.push(
        { name: 'Old Name', value: `\`${oldRole.name}\``, inline: true },
        { name: 'New Name', value: `\`${newRole.name}\``, inline: true }
      );
      changesFound = true;
    }

    // 2. Color Change
    if (oldRole.hexColor !== newRole.hexColor) {
      fields.push(
        { name: 'Old Color', value: `\`${oldRole.hexColor}\``, inline: true },
        { name: 'New Color', value: `\`${newRole.hexColor}\``, inline: true }
      );
      changesFound = true;
    }

    // 3. Permission Changes
    if (oldRole.permissions.bitfield !== newRole.permissions.bitfield) {
      const { getLogsConfig } = require('../../logs/cache');
      const config = await getLogsConfig(guild.id);
      const permChanges = formatPermissionChanges(oldRole, newRole, config.locale || 'ar');
      fields.push({ name: 'Permission Changes', value: permChanges, inline: false });
      changesFound = true;
    }

    if (!changesFound) return;

    const updateAudit = await resolveExecutor(guild, AuditLogEvent.RoleUpdate, newRole.id, 500);
    if (updateAudit) {
      fields.push({ name: 'Updated By', value: `${updateAudit.executor}`, inline: true });
    }

    dispatchLog({
      guild,
      category: 'server',
      event: 'roleUpdate',
      client,
      payload: {
        title: '✏️ Role Updated',
        color: '#E67E22',
        fields,
        priority: 3
      }
    });
  });

  // Emoji Actions
  const handleEmojiUpdate = async (emoji, type) => {
    const guild = emoji.guild;
    const auditType = type === 'create' ? AuditLogEvent.EmojiCreate : AuditLogEvent.EmojiDelete;
    const audit = await resolveExecutor(guild, auditType, emoji.id, 500);

    dispatchLog({
      guild,
      category: 'server',
      event: 'emojiUpdate',
      client,
      payload: {
        title: type === 'create' ? '✨ Emoji Created' : '🗑️ Emoji Deleted',
        color: type === 'create' ? '#2ECC71' : '#E74C3C',
        fields: [
          { name: 'Emoji', value: type === 'create' ? `${emoji}` : `\`:${emoji.name}:\``, inline: true },
          { name: 'Name', value: `\`${emoji.name}\``, inline: true },
          { name: 'ID', value: `\`${emoji.id}\``, inline: true },
          { name: 'Executor', value: audit ? `${audit.executor}` : 'Unknown', inline: true }
        ],
        priority: 3
      }
    });
  };

  client.on('emojiCreate', (emoji) => handleEmojiUpdate(emoji, 'create'));
  client.on('emojiDelete', (emoji) => handleEmojiUpdate(emoji, 'delete'));
};
