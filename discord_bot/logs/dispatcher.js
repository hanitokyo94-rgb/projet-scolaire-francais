'use strict';

const { getLogsConfig } = require('./cache');
const { shouldIgnore } = require('./filters');
const { buildLogEmbed } = require('./embeds');
const { queueLog } = require('./sender');

/**
 * Normalizes log inputs, checks filters, resolves target channels, and pushes log to queue.
 */
async function dispatchLog({
  guild,
  category, // 'members' | 'messages' | 'voice' | 'server' | 'automod'
  event,    // e.g. 'messageDelete', 'memberJoin'
  payload,  // { author, member, channel, executor, reason, fields, title, description, color, thumbnail, image, priority }
  client
}) {
  if (!guild) return;

  const config = await getLogsConfig(guild.id);
  if (!config.enabled) return;

  // 1. Check Event Specific Toggle
  if (config.events && config.events[event] === false) {
    return;
  }

  // 2. Resolve Target Channel (Detailed event override OR category fallback)
  const channelId = (config.channels && config.channels[event]) || config.channels[category];
  if (!channelId) return;

  // 3. Filter check (Ignore channels, roles, bots)
  const isIgnored = shouldIgnore(config, {
    channelId: payload.channelId || payload.channel?.id,
    member: payload.member,
    author: payload.author,
    executor: payload.executor
  });
  if (isIgnored) return;

  // 4. Resolve Color & Layout Settings
  const color = payload.color || config.colors[category] || config.colors.update || "#5865F2";
  const embedStyle = config.embedStyle || "modern";
  const locale = config.locale || "ar";

  // 5. Construct Embed
  const embed = buildLogEmbed({
    title: payload.title,
    description: payload.description,
    color,
    fields: payload.fields || [],
    thumbnail: payload.thumbnail,
    image: payload.image,
    author: payload.author ? {
      name: payload.author.tag || payload.author.username,
      iconURL: payload.author.displayAvatarURL({ forceStatic: true })
    } : null,
    footer: {
      text: `Drox Logs | Guild ID: ${guild.id}`,
      iconURL: client.user.displayAvatarURL()
    },
    style: embedStyle,
    locale,
    verbosity: config.verbosity || "standard"
  });

  // 6. Queue log
  queueLog({
    guildId: guild.id,
    channelId,
    embed,
    priority: payload.priority || 3,
    client
  });
}

module.exports = {
  dispatchLog,
};
