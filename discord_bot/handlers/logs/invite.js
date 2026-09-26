'use strict';

const { dispatchLog } = require('../../logs/dispatcher');
const state = require('../../state');

module.exports = (client) => {
  // Invite Create — log embed + keep the shared invite cache fresh so the next
  // join resolves the correct inviter even before any invite re-fetch happens.
  client.on('inviteCreate', async (invite) => {
    const guild = invite.guild;

    // ── Cache maintenance ──
    try {
      if (guild && invite.code) {
        const cache = state.inviteCache.get(guild.id) || new Map();
        cache.set(invite.code, {
          uses: invite.uses ?? 0,
          inviterId: invite.inviterId || invite.inviter?.id || null,
          maxUses: invite.maxUses ?? 0,
        });
        state.inviteCache.set(guild.id, cache);
      }
    } catch (e) {
      console.error('[InviteCache] inviteCreate update failed:', e.message);
    }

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

  // Invite Delete — log embed + drop the code from the cache so the
  // "deleted-upon-use" fallback in invite-tracker never misattributes joins.
  client.on('inviteDelete', async (invite) => {
    const guild = invite.guild;

    // ── Cache maintenance ──
    try {
      if (guild && invite.code) {
        const cache = state.inviteCache.get(guild.id);
        if (cache) cache.delete(invite.code);
      }
    } catch (e) {
      console.error('[InviteCache] inviteDelete update failed:', e.message);
    }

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
