'use strict';

const { dispatchLog } = require('../../logs/dispatcher');
const { resolveExecutor, AuditLogEvent } = require('../../logs/audit');
const { formatPermissionChanges, formatOverwriteChanges } = require('../../logs/formatters');

module.exports = (client) => {
  // Guild Settings Update (name, icon, banner, vanity, description, verification, boosts)
  client.on('guildUpdate', async (oldGuild, newGuild) => {
    const fields = [];
    let iconChanged = false;

    if (oldGuild.name !== newGuild.name) {
      fields.push(
        { name: 'Old Name', value: `\`${oldGuild.name}\``, inline: true },
        { name: 'New Name', value: `\`${newGuild.name}\``, inline: true }
      );
    }

    if (oldGuild.iconURL() !== newGuild.iconURL()) {
      iconChanged = Boolean(newGuild.iconURL());
      fields.push({ name: 'Icon', value: newGuild.iconURL() ? `[New Icon](${newGuild.iconURL()})` : 'Removed', inline: true });
    }

    if (oldGuild.bannerURL() !== newGuild.bannerURL()) {
      fields.push({ name: 'Banner', value: newGuild.bannerURL() ? `[New Banner](${newGuild.bannerURL()})` : 'Removed', inline: true });
    }

    if (oldGuild.vanityURLCode !== newGuild.vanityURLCode) {
      fields.push({ name: 'Vanity URL', value: `\`discord.gg/${oldGuild.vanityURLCode || '—'}\` ➔ \`discord.gg/${newGuild.vanityURLCode || '—'}\``, inline: true });
    }

    if (oldGuild.description !== newGuild.description) {
      fields.push({ name: 'Description', value: newGuild.description ? newGuild.description.substring(0, 300) : 'Removed', inline: false });
    }

    if (oldGuild.verificationLevel !== newGuild.verificationLevel) {
      fields.push({ name: 'Verification Level', value: `\`${oldGuild.verificationLevel}\` ➔ \`${newGuild.verificationLevel}\``, inline: true });
    }

    if (oldGuild.premiumSubscriptionCount !== newGuild.premiumSubscriptionCount) {
      fields.push({ name: 'Server Boosts', value: `\`${oldGuild.premiumSubscriptionCount ?? 0}\` ➔ \`${newGuild.premiumSubscriptionCount ?? 0}\``, inline: true });
    }

    if (oldGuild.premiumTier !== newGuild.premiumTier) {
      fields.push({ name: 'Boost Level', value: `Level ${oldGuild.premiumTier} ➔ Level ${newGuild.premiumTier}`, inline: true });
    }

    if (fields.length === 0) return;

    const updateAudit = await resolveExecutor(newGuild, AuditLogEvent.GuildUpdate, newGuild.id, 500);
    if (updateAudit) {
      fields.push({ name: 'Updated By', value: `${updateAudit.executor}`, inline: true });
    }

    dispatchLog({
      guild: newGuild,
      category: 'server',
      event: 'guildUpdate',
      client,
      payload: {
        title: '🏰 Server Settings Updated',
        color: '#E67E22',
        executor: updateAudit?.executor,
        thumbnail: iconChanged ? newGuild.iconURL() : undefined,
        fields,
        priority: 2
      }
    });
  });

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
        executor: createAudit?.executor,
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
        executor: deleteAudit?.executor,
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
        channelId: newChannel.id,
        executor: updateAudit?.executor,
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
        executor: createAudit?.executor,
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
        executor: deleteAudit?.executor,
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
        executor: updateAudit?.executor,
        fields,
        priority: 3
      }
    });
  });

  // Emoji Actions (create / delete / rename)
  const handleEmojiChange = async (emoji, type, oldName = null) => {
    const guild = emoji.guild;
    const auditType = type === 'create' ? AuditLogEvent.EmojiCreate : type === 'delete' ? AuditLogEvent.EmojiDelete : AuditLogEvent.EmojiUpdate;
    const audit = await resolveExecutor(guild, auditType, emoji.id, 500);

    const fields = [];
    if (type === 'update') {
      fields.push(
        { name: 'Emoji', value: `${emoji}`, inline: true },
        { name: 'Old Name', value: `\`:${oldName || emoji.name}:\``, inline: true },
        { name: 'New Name', value: `\`:${emoji.name}:\``, inline: true },
        { name: 'ID', value: `\`${emoji.id}\``, inline: true }
      );
    } else {
      fields.push(
        { name: 'Emoji', value: type === 'create' ? `${emoji}` : `\`:${emoji.name}:\``, inline: true },
        { name: 'Name', value: `\`${emoji.name}\``, inline: true },
        { name: 'ID', value: `\`${emoji.id}\``, inline: true },
        { name: 'Executor', value: audit ? `${audit.executor}` : 'Unknown', inline: true }
      );
    }

    dispatchLog({
      guild,
      category: 'server',
      event: 'emojiUpdate',
      client,
      payload: {
        title: type === 'create' ? '✨ Emoji Created' : type === 'delete' ? '🗑️ Emoji Deleted' : '✏️ Emoji Renamed',
        color: type === 'create' ? '#2ECC71' : type === 'delete' ? '#E74C3C' : '#E67E22',
        executor: audit?.executor,
        fields,
        priority: 3
      }
    });
  };

  client.on('emojiCreate', (emoji) => handleEmojiChange(emoji, 'create'));
  client.on('emojiDelete', (emoji) => handleEmojiChange(emoji, 'delete'));
  client.on('emojiUpdate', (oldEmoji, newEmoji) => {
    if (oldEmoji.name === newEmoji.name) return;
    handleEmojiChange(newEmoji, 'update', oldEmoji.name);
  });

  // Sticker Actions (same emojiUpdate event — same "cosmetic assets" family)
  const handleStickerChange = async (sticker, type, oldName = null) => {
    const guild = sticker.guild;
    if (!guild) return;
    const auditType = type === 'create' ? AuditLogEvent.StickerCreate : type === 'delete' ? AuditLogEvent.StickerDelete : AuditLogEvent.StickerUpdate;
    const audit = await resolveExecutor(guild, auditType, sticker.id, 500);

    const fields = [];
    if (type === 'update') {
      fields.push(
        { name: 'Sticker', value: `\`${sticker.name}\``, inline: true },
        { name: 'Old Name', value: `\`${oldName || sticker.name}\``, inline: true },
        { name: 'New Name', value: `\`${sticker.name}\``, inline: true },
        { name: 'ID', value: `\`${sticker.id}\``, inline: true }
      );
    } else {
      fields.push(
        { name: 'Sticker', value: `\`${sticker.name}\``, inline: true },
        { name: 'ID', value: `\`${sticker.id}\``, inline: true },
        { name: 'Description', value: sticker.description ? sticker.description.substring(0, 200) : 'None', inline: true },
        { name: 'Executor', value: audit ? `${audit.executor}` : 'Unknown', inline: true }
      );
    }

    dispatchLog({
      guild,
      category: 'server',
      event: 'emojiUpdate',
      client,
      payload: {
        title: type === 'create' ? '🏷️ Sticker Created' : type === 'delete' ? '🏷️ Sticker Deleted' : '🏷️ Sticker Renamed',
        color: type === 'create' ? '#2ECC71' : type === 'delete' ? '#E74C3C' : '#E67E22',
        executor: audit?.executor,
        fields,
        priority: 3
      }
    });
  };

  client.on('stickerCreate', (sticker) => handleStickerChange(sticker, 'create'));
  client.on('stickerDelete', (sticker) => handleStickerChange(sticker, 'delete'));
  client.on('stickerUpdate', (oldSticker, newSticker) => {
    if (oldSticker.name === newSticker.name) return;
    handleStickerChange(newSticker, 'update', oldSticker.name);
  });

  // Webhook Actions (create / delete / rename via snapshot diff — webhookUpdate carries no payload)
  const webhookSnapshots = new Map(); // channelId -> [{ id, name }]

  client.on('webhookUpdate', async (channel) => {
    const guild = channel.guild;
    if (!guild) return;

    const hooks = await channel.fetchWebhooks().catch(() => null);
    if (!hooks) return;

    const curList = Array.from(hooks.values()).map(w => ({ id: w.id, name: w.name }));
    const prevList = webhookSnapshots.get(channel.id);
    webhookSnapshots.set(channel.id, curList);

    // First observation after boot — record baseline only (prevents false positives)
    if (!prevList) return;

    const created = curList.filter(w => !prevList.some(p => p.id === w.id));
    const deleted = prevList.filter(p => !curList.some(w => w.id === p.id));
    const renamed = curList.filter(w => prevList.some(p => p.id === w.id && p.name !== w.name));

    for (const w of created) {
      const audit = await resolveExecutor(guild, AuditLogEvent.WebhookCreate, w.id, 400);
      dispatchLog({
        guild,
        category: 'automod',
        event: 'webhookLog',
        client,
        payload: {
          title: '🪝 Webhook Created',
          color: '#E67E22',
          executor: audit?.executor,
          fields: [
            { name: 'Webhook', value: `\`${w.name}\``, inline: true },
            { name: 'Channel', value: `${channel} (\`#${channel.name}\`)`, inline: true },
            { name: 'ID', value: `\`${w.id}\``, inline: true },
            { name: 'Executor', value: audit ? `${audit.executor}` : 'Unknown', inline: true }
          ],
          priority: 1
        }
      });
    }

    for (const w of deleted) {
      const audit = await resolveExecutor(guild, AuditLogEvent.WebhookDelete, w.id, 400);
      dispatchLog({
        guild,
        category: 'automod',
        event: 'webhookLog',
        client,
        payload: {
          title: '🗑️ Webhook Deleted',
          color: '#E74C3C',
          executor: audit?.executor,
          fields: [
            { name: 'Webhook', value: `\`${w.name}\``, inline: true },
            { name: 'Channel', value: `${channel} (\`#${channel.name}\`)`, inline: true },
            { name: 'ID', value: `\`${w.id}\``, inline: true },
            { name: 'Executor', value: audit ? `${audit.executor}` : 'Unknown', inline: true }
          ],
          priority: 1
        }
      });
    }

    for (const w of renamed) {
      const prev = prevList.find(p => p.id === w.id);
      dispatchLog({
        guild,
        category: 'automod',
        event: 'webhookLog',
        client,
        payload: {
          title: '✏️ Webhook Renamed',
          color: '#E67E22',
          fields: [
            { name: 'Old Name', value: `\`${prev.name}\``, inline: true },
            { name: 'New Name', value: `\`${w.name}\``, inline: true },
            { name: 'Channel', value: `${channel} (\`#${channel.name}\`)`, inline: true }
          ],
          priority: 2
        }
      });
    }
  });

  // Clean webhook snapshots when a channel is deleted
  client.on('channelDelete', (channel) => {
    webhookSnapshots.delete(channel.id);
  });
};
