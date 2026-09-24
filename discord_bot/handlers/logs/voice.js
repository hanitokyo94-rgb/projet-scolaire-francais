'use strict';

const { dispatchLog } = require('../../logs/dispatcher');
const { formatDuration } = require('../../logs/formatters');

// In-memory VC session tracking map
// key: userId:guildId, value: epoch timestamp (ms)
const vcSessions = new Map();

module.exports = (client) => {
  client.on('voiceStateUpdate', async (oldState, newState) => {
    const member = newState.member || oldState.member;
    if (!member) return;

    const guild = newState.guild || oldState.guild;
    const user = member.user;

    const oldChannel = oldState.channel;
    const newChannel = newState.channel;

    const sessionKey = `${member.id}:${guild.id}`;

    // 1. Voice Join
    if (!oldChannel && newChannel) {
      vcSessions.set(sessionKey, Date.now()); // Record join time

      dispatchLog({
        guild,
        category: 'voice',
        event: 'voiceJoin',
        client,
        payload: {
          title: '🔊 Joined Voice Channel',
          author: user,
          member,
          channelId: newChannel.id,
          color: '#2ECC71',
          fields: [
            { name: 'Member', value: `${member} (\`${user.tag}\`)`, inline: true },
            { name: 'Channel', value: `${newChannel} (\`${newChannel.name}\`)`, inline: true }
          ],
          priority: 3
        }
      });
      return;
    }

    // 2. Voice Leave
    if (oldChannel && !newChannel) {
      const joinTime = vcSessions.get(sessionKey);
      vcSessions.delete(sessionKey);

      let durationStr = 'Unknown';
      if (joinTime) {
        const durationMs = Date.now() - joinTime;
        // Fetch guild log config locale
        const { getLogsConfig } = require('../../logs/cache');
        const config = await getLogsConfig(guild.id);
        durationStr = formatDuration(durationMs, config.locale || 'ar');
      }

      dispatchLog({
        guild,
        category: 'voice',
        event: 'voiceLeave',
        client,
        payload: {
          title: '🔇 Left Voice Channel',
          author: user,
          member,
          channelId: oldChannel.id,
          color: '#95A5A6',
          fields: [
            { name: 'Member', value: `${member} (\`${user.tag}\`)`, inline: true },
            { name: 'Channel', value: `${oldChannel} (\`${oldChannel.name}\`)`, inline: true },
            { name: 'Duration Stayed', value: `\`${durationStr}\``, inline: false }
          ],
          priority: 3
        }
      });
      return;
    }

    // 3. Voice Move
    if (oldChannel && newChannel && oldChannel.id !== newChannel.id) {
      dispatchLog({
        guild,
        category: 'voice',
        event: 'voiceMove',
        client,
        payload: {
          title: '🔀 Moved Voice Channel',
          author: user,
          member,
          channelId: newChannel.id,
          color: '#E67E22',
          fields: [
            { name: 'Member', value: `${member} (\`${user.tag}\`)`, inline: true },
            { name: 'Old Channel', value: `${oldChannel} (\`${oldChannel.name}\`)`, inline: true },
            { name: 'New Channel', value: `${newChannel} (\`${newChannel.name}\`)`, inline: true }
          ],
          priority: 3
        }
      });
      return;
    }

    // 4. Voice Streaming / Camera Status
    if (oldState.streaming !== newState.streaming) {
      const isStreaming = newState.streaming;
      dispatchLog({
        guild,
        category: 'voice',
        event: 'voiceStreaming',
        client,
        payload: {
          title: isStreaming ? '📺 Started Streaming' : '🛑 Stopped Streaming',
          author: user,
          member,
          channelId: (newChannel || oldChannel)?.id,
          color: isStreaming ? '#2ECC71' : '#95A5A6',
          fields: [
            { name: 'Member', value: `${member}`, inline: true },
            { name: 'Channel', value: `${newChannel || oldChannel}`, inline: true }
          ],
          priority: 3
        }
      });
    }

    if (oldState.selfVideo !== newState.selfVideo) {
      const cameraOn = newState.selfVideo;
      dispatchLog({
        guild,
        category: 'voice',
        event: 'voiceStreaming',
        client,
        payload: {
          title: cameraOn ? '📷 Enabled Camera' : '📷 Disabled Camera',
          author: user,
          member,
          channelId: (newChannel || oldChannel)?.id,
          color: cameraOn ? '#2ECC71' : '#95A5A6',
          fields: [
            { name: 'Member', value: `${member}`, inline: true },
            { name: 'Channel', value: `${newChannel || oldChannel}`, inline: true }
          ],
          priority: 3
        }
      });
    }

    // 5. Server Mute/Deafen (Moderator actions)
    if (oldState.serverMute !== newState.serverMute || oldState.serverDeaf !== newState.serverDeaf) {
      const isMuted = newState.serverMute;
      const isDeaf = newState.serverDeaf;

      let title = '🎤 Voice Status Changed';
      if (oldState.serverMute !== newState.serverMute) {
        title = isMuted ? '🔇 Server Muted Member' : '🔊 Server Unmuted Member';
      } else if (oldState.serverDeaf !== newState.serverDeaf) {
        title = isDeaf ? '🔇 Server Deafened Member' : '🔊 Server Undeafened Member';
      }

      dispatchLog({
        guild,
        category: 'voice',
        event: 'voiceMuteDeafen',
        client,
        payload: {
          title,
          author: user,
          member,
          channelId: (newChannel || oldChannel)?.id,
          color: '#E67E22',
          fields: [
            { name: 'Member', value: `${member}`, inline: true },
            { name: 'Channel', value: `${newChannel || oldChannel}`, inline: true }
          ],
          priority: 2
        }
      });
    }
  });
};
