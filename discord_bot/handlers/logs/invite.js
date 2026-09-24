'use strict';

const { dispatchLog } = require('../../logs/dispatcher');

module.exports = (client) => {
  // Invite Create
  client.on('inviteCreate', async (invite) => {
    const guild = invite.guild;

    dispatchLog({
      guild,
      category: 'server',
      event: 'inviteLog',
      client,
      payload: {
        title: '➕ Invite Created',
        color: '#2ECC71',
        executor: invite.inviter,
        channelId: invite.channel?.id,
        fields: [
          { name: 'Invite Code', value: `\`${invite.code}\``, inline: true },
          { name: 'Channel', value: `${invite.channel}`, inline: true },
          { name: 'Creator', value: invite.inviter ? `${invite.inviter}` : 'Unknown', inline: true },
          { name: 'Max Uses', value: invite.maxUses === 0 ? 'Unlimited' : `${invite.maxUses}`, inline: true },
          { name: 'Expires', value: invite.maxAge === 0 ? 'Never' : `<t:${Math.floor((Date.now() + invite.maxAge * 1000) / 1000)}:R>`, inline: true }
        ],
        priority: 3
      }
    });
  });

  // Invite Delete
  client.on('inviteDelete', async (invite) => {
    const guild = invite.guild;

    dispatchLog({
      guild,
      category: 'server',
      event: 'inviteLog',
      client,
      payload: {
        title: '🗑️ Invite Deleted',
        color: '#E74C3C',
        channelId: invite.channel?.id,
        fields: [
          { name: 'Invite Code', value: `\`${invite.code}\``, inline: true },
          { name: 'Channel', value: `${invite.channel || 'Unknown Channel'}`, inline: true }
        ],
        priority: 3
      }
    });
  });
};
