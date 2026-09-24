'use strict';

const { dispatchLog } = require('../../logs/dispatcher');
const { resolveExecutor, AuditLogEvent } = require('../../logs/audit');
const { formatDiff, formatBytes } = require('../../logs/formatters');

module.exports = (client) => {
  // Attachment Logger (messageCreate — logs every new message that carries files/images)
  client.on('messageCreate', async (message) => {
    if (!message.guild) return;
    if (!message.attachments || message.attachments.size === 0) return;

    const guild = message.guild;

    const attachLines = [];
    let embedImage = null;
    message.attachments.forEach(att => {
      const type = att.contentType ? ` • ${att.contentType.split(';')[0]}` : '';
      attachLines.push(`📎 [${att.name}](${att.url}) (${formatBytes(att.size)}${type})`);
      if (att.contentType && att.contentType.startsWith('image/') && !embedImage) {
        embedImage = att.url;
      }
    });

    dispatchLog({
      guild,
      category: 'messages',
      event: 'attachmentLog',
      client,
      payload: {
        title: `📎 Attachment Posted (${message.attachments.size})`,
        author: message.author,
        member: message.member,
        channelId: message.channel.id,
        color: '#3498DB',
        fields: [
          { name: 'Channel', value: `${message.channel} (\`#${message.channel.name}\`)`, inline: true },
          { name: 'Author', value: message.author ? `${message.author} (\`${message.author.tag}\`)` : 'Unknown User', inline: true },
          { name: 'Files', value: attachLines.join('\n').substring(0, 1024), inline: false },
          { name: 'Jump Link', value: `[Go to Message](${message.url})`, inline: false }
        ],
        image: embedImage,
        priority: 3
      }
    });
  });

  // Message Delete
  client.on('messageDelete', async (message) => {
    if (!message.guild) return;
    if (message.author && message.author.bot) return; // Ignore bots

    const guild = message.guild;

    // Wait a brief moment and check Audit Logs to see if a Moderator deleted it
    const deleteAudit = await resolveExecutor(guild, AuditLogEvent.MessageDelete, message.id, 500);

    const fields = [
      { name: 'Channel', value: `${message.channel} (\`#${message.channel.name}\`)`, inline: true },
      { name: 'Author', value: message.author ? `${message.author} (\`${message.author.tag}\`)` : 'Unknown User', inline: true }
    ];

    if (message.content) {
      fields.push({ name: 'Content', value: message.content.substring(0, 1024) || '*Empty Message*', inline: false });
    }

    // Attachments Logging
    let embedImage = null;
    if (message.attachments && message.attachments.size > 0) {
      const attachLines = [];
      message.attachments.forEach(att => {
        attachLines.push(`📎 [${att.name}](${att.url}) (${formatBytes(att.size)})`);
        // If image, store it to display as embed image preview
        if (att.contentType && att.contentType.startsWith('image/') && !embedImage) {
          embedImage = att.url;
        }
      });
      fields.push({ name: 'Attachments', value: attachLines.join('\n'), inline: false });
    }

    // Stickers Logging
    if (message.stickers && message.stickers.size > 0) {
      const stickerLines = [];
      message.stickers.forEach(st => {
        stickerLines.push(`✨ Sticker: **${st.name}** (ID: \`${st.id}\`)`);
      });
      fields.push({ name: 'Stickers', value: stickerLines.join('\n'), inline: false });
    }

    if (deleteAudit) {
      fields.push({ name: 'Deleted By', value: `${deleteAudit.executor}`, inline: true });
      if (deleteAudit.reason) fields.push({ name: 'Reason', value: deleteAudit.reason, inline: true });
    }

    dispatchLog({
      guild,
      category: 'messages',
      event: 'messageDelete',
      client,
      payload: {
        title: '🗑️ Message Deleted',
        author: message.author || null,
        member: message.member,
        channelId: message.channel.id,
        color: '#E74C3C',
        fields,
        image: embedImage,
        priority: 2
      }
    });
  });

  // Message Edit
  client.on('messageUpdate', async (oldMessage, newMessage) => {
    if (!newMessage.guild) return;
    if (newMessage.author && newMessage.author.bot) return; // Ignore bots
    if (oldMessage.content === newMessage.content) return; // No change in content (could be embeds adding/removing)

    const guild = newMessage.guild;

    const diff = formatDiff(oldMessage.content || "", newMessage.content || "");
    const formattedDiff = diff ? `\`\`\`diff\n${diff.substring(0, 1000)}\n\`\`\`` : '*No content*';

    dispatchLog({
      guild,
      category: 'messages',
      event: 'messageEdit',
      client,
      payload: {
        title: '✏️ Message Edited',
        author: newMessage.author,
        member: newMessage.member,
        channelId: newMessage.channel.id,
        color: '#E67E22',
        fields: [
          { name: 'Channel', value: `${newMessage.channel} (\`#${newMessage.channel.name}\`)`, inline: true },
          { name: 'Author', value: `${newMessage.author} (\`${newMessage.author.tag}\`)`, inline: true },
          { name: 'Changes', value: formattedDiff, inline: false },
          { name: 'Jump Link', value: `[Go to Message](${newMessage.url})`, inline: false }
        ],
        priority: 3
      }
    });
  });

  // Bulk Message Delete
  client.on('messageDeleteBulk', async (messages) => {
    const firstMsg = messages.first();
    if (!firstMsg || !firstMsg.guild) return;

    const guild = firstMsg.guild;
    const channel = firstMsg.channel;

    // Resolve executor from Audit Logs
    const bulkAudit = await resolveExecutor(guild, AuditLogEvent.MessageBulkDelete, channel.id, 600);

    const affectedUsers = new Set();
    messages.forEach(m => {
      if (m.author) affectedUsers.add(m.author.id);
    });

    dispatchLog({
      guild,
      category: 'messages',
      event: 'messageDeleteBulk',
      client,
      payload: {
        title: '🧹 Messages Purged (Bulk Delete)',
        color: '#E74C3C',
        fields: [
          { name: 'Channel', value: `${channel} (\`#${channel.name}\`)`, inline: true },
          { name: 'Deleted Messages', value: `\`${messages.size}\``, inline: true },
          { name: 'Users Affected', value: `\`${affectedUsers.size}\``, inline: true },
          { name: 'Executor', value: bulkAudit ? `${bulkAudit.executor}` : 'Unknown Moderator', inline: true }
        ],
        priority: 2
      }
    });
  });
};
