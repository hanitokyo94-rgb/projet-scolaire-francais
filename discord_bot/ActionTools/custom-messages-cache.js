'use strict';

const { getRepos } = require('../services/db');
const { mergeCustomMessagesConfig } = require('../../shared/config/custom-messages-defaults');

const configCache = new Map();

async function getCustomMessagesConfig(guildId) {
  if (configCache.has(guildId)) {
    return configCache.get(guildId);
  }
  try {
    const repos = getRepos();
    const stored = await repos.jsonDocumentRepo.getOrDefault("custom_messages", guildId, {});
    const config = mergeCustomMessagesConfig(stored);
    configCache.set(guildId, config);
    return config;
  } catch (err) {
    console.error(`[CustomMessages] Error loading config for guild ${guildId}:`, err.message);
    return mergeCustomMessagesConfig({});
  }
}

function invalidateCustomMessagesCache(guildId) {
  configCache.delete(guildId);
  console.log(`[CustomMessages] Cache invalidated for guild: ${guildId}`);
}

module.exports = {
  getCustomMessagesConfig,
  invalidateCustomMessagesCache,
};
