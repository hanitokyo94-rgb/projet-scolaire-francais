'use strict';

const { getRepos } = require('../services/db');

// Memory Cache for Logs Configurations
const configCache = new Map();
const webhookCache = new Map(); // key: channelId, value: WebhookClient/Webhook object
const channelExistsCache = new Map(); // key: channelId, value: boolean/timestamp

let mergeLogsConfig = null;

async function getMergeConfig() {
  if (!mergeLogsConfig) {
    const defaults = await import('../../shared/config/logs-defaults.js');
    mergeLogsConfig = defaults.mergeLogsConfig;
  }
  return mergeLogsConfig;
}

/**
 * Gets the logging configuration for a guild. Utilizes memory cache.
 */
async function getLogsConfig(guildId) {
  if (configCache.has(guildId)) {
    return configCache.get(guildId);
  }

  try {
    const repos = getRepos();
    const stored = await repos.jsonDocumentRepo.getOrDefault("server_logs", guildId, {});
    const merger = await getMergeConfig();
    const config = merger(stored);
    configCache.set(guildId, config);
    return config;
  } catch (err) {
    console.error(`[Logs Cache] Error fetching config for guild ${guildId}:`, err.message);
    const merger = await getMergeConfig();
    return merger({}); // Return default empty configuration
  }
}

/**
 * Clears/Invalidates the memory cache for a specific guild configuration.
 */
function invalidateLogsConfig(guildId) {
  configCache.delete(guildId);
  console.log(`[Logs Cache] Invalidated config cache for guild: ${guildId}`);
}

module.exports = {
  getLogsConfig,
  invalidateLogsConfig,
  webhookCache,
  channelExistsCache,
};
