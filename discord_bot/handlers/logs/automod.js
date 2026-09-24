'use strict';

const { dispatchLog } = require('../../logs/dispatcher');

module.exports = (client) => {
  client.on('autoModerationActionExecution', async (execution) => {
    const guild = execution.guild;
    const user = execution.member?.user || await client.users.fetch(execution.userId).catch(() => null);

    const fields = [
      { name: 'User', value: user ? `${user} (\`${user.tag}\`)` : `ID: ${execution.userId}`, inline: true },
      { name: 'Action Taken', value: `\`${execution.action.type}\``, inline: true },
      { name: 'Rule Triggered', value: `**${execution.ruleId}**`, inline: true },
      { name: 'Channel', value: execution.channel ? `${execution.channel}` : 'Unknown Channel', inline: true }
    ];

    if (execution.content) {
      fields.push({ name: 'Content Triggered', value: `\`\`\`\n${execution.content.substring(0, 500)}\n\`\`\``, inline: false });
    }

    if (execution.matchedKeyword) {
      fields.push({ name: 'Matched Keyword', value: `\`${execution.matchedKeyword}\``, inline: true });
    }

    dispatchLog({
      guild,
      category: 'automod',
      event: 'automodLog',
      client,
      payload: {
        title: '🛡️ AutoMod Rule Triggered',
        author: user,
        member: execution.member,
        channelId: execution.channel?.id,
        color: '#E74C3C',
        fields,
        priority: 1
      }
    });
  });
};
