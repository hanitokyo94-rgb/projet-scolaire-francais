'use strict';

const { WebhookClient, MessageFlags } = require('discord.js');
const { webhookCache } = require('./cache');

const queue = [];
let isProcessing = false;

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Gets or creates a webhook in the target channel to send logs
 */
async function getOrCreateWebhook(channel, client) {
  if (webhookCache.has(channel.id)) {
    return webhookCache.get(channel.id);
  }

  try {
    const webhooks = await channel.fetchWebhooks();
    let hook = webhooks.find(h => h.name === 'Drox-Logs');

    if (!hook) {
      hook = await channel.createWebhook({
        name: 'Drox-Logs',
        avatar: client.user.displayAvatarURL({ forceStatic: true }),
        reason: 'Server Logs Engine Webhook Mode'
      });
    }

    const hookClient = new WebhookClient({ id: hook.id, token: hook.token });
    webhookCache.set(channel.id, hookClient);
    return hookClient;
  } catch (err) {
    console.warn(`[Logs Sender] Failed to load/create webhook in channel ${channel.id}:`, err.message);
    return null; // Fall back to bot.send()
  }
}

/**
 * Queue a log message to be sent
 */
function queueLog({ guildId, channelId, embed, priority = 3, client }) {
  queue.push({ guildId, channelId, embed, priority, client });
  // Sort queue by priority (1 = highest, 3 = lowest)
  queue.sort((a, b) => a.priority - b.priority);
  
  processQueue();
}

async function getOrCreateForumThread(channel, client) {
  try {
    // Check local cache
    let thread = channel.threads?.cache.find(t => t.name === 'System Logs' || t.name === 'سجلات السيرفر');
    if (thread) {
      if (thread.archived) await thread.setArchived(false).catch(() => {});
      return thread;
    }

    // Fetch active threads
    const active = await channel.threads.fetchActive().catch(() => ({ threads: new Map() }));
    thread = active.threads.find(t => t.name === 'System Logs' || t.name === 'سجلات السيرفر');
    if (thread) {
      if (thread.archived) await thread.setArchived(false).catch(() => {});
      return thread;
    }

    // Create a new post in the forum
    thread = await channel.threads.create({
      name: 'System Logs',
      autoArchiveDuration: 1440,
      message: {
        content: '📝 **سجلات السيرفر | Server Logs**\nتم إنشاء هذا الموضوع لاستقبال سجلات السيرفر واللوجات تلقائياً.'
      },
      reason: 'Server Logs Feed Thread'
    });
    return thread;
  } catch (err) {
    console.error(`[Logs Sender] Failed to get/create forum thread in ${channel.id}:`, err.message);
    return null;
  }
}

/**
 * Send the log embed directly or via webhook
 */
async function sendLog(item) {
  const { channelId, embed, client } = item;
  const channel = client.channels.cache.get(channelId) || await client.channels.fetch(channelId).catch(() => null);

  if (!channel) {
    console.warn(`[Logs Sender] Target channel ${channelId} not found.`);
    return;
  }

  const { getLogsConfig } = require('./cache');
  const config = await getLogsConfig(item.guildId);

  const isThread = channel.type === 10 || channel.type === 11 || channel.type === 12;
  const isForum = channel.type === 15;

  if (config.webhookMode && (channel.type === 0 || isThread || isForum) && channel.guild.members.me.permissionsIn(channel).has('UseWebhooks')) {
    let webhookTarget = isThread ? channel.parent : channel;
    let targetThreadId = isThread ? channel.id : null;

    if (isForum) {
      const thread = await getOrCreateForumThread(channel, client);
      if (thread) {
        webhookTarget = channel;
        targetThreadId = thread.id;
      } else {
        return;
      }
    }

    if (webhookTarget) {
      const webhook = await getOrCreateWebhook(webhookTarget, client);
      if (webhook) {
        const payload = {
          components: [embed],
          flags: MessageFlags.IsComponentsV2,
          username: client.user.username,
          avatarURL: client.user.displayAvatarURL()
        };
        if (targetThreadId) {
          payload.threadId = targetThreadId;
        }
        await webhook.send(payload);
        return;
      }
    }
  }

  // Normal bot channel send
  if (isForum) {
    const thread = await getOrCreateForumThread(channel, client);
    if (thread) {
      await thread.send({ components: [embed], flags: MessageFlags.IsComponentsV2 });
    }
  } else {
    await channel.send({ components: [embed], flags: MessageFlags.IsComponentsV2 });
  }
}

/**
 * Queue worker process loop
 */
async function processQueue() {
  if (isProcessing || queue.length === 0) return;
  isProcessing = true;

  const item = queue.shift();
  try {
    await sendLog(item);
  } catch (err) {
    // Discord HTTP 429 Too Many Requests
    if (err.status === 429 || err.code === 50035 || err.message.includes('rate limit')) {
      queue.unshift(item); // Re-insert at the start
      const retryAfter = err.retry_after * 1000 || 3000;
      console.warn(`[Logs Sender] Rate limited. Pausing queue for ${retryAfter}ms...`);
      await delay(retryAfter);
    } else if (err.code === 50013 || err.code === 50001) {
      console.error(`[Logs Sender] Missing permissions to write to channel ${item.channelId}. Log dropped.`);
    } else {
      console.error(`[Logs Sender] Error executing log:`, err.message);
    }
  } finally {
    isProcessing = false;
    // Process next item
    setTimeout(processQueue, 50);
  }
}

module.exports = {
  queueLog,
  getOrCreateWebhook,
  getOrCreateForumThread,
};
