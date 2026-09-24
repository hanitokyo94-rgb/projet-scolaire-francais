'use strict';

/**
 * Checks if the log event should be ignored based on channel, roles, and bot rules.
 */
function shouldIgnore(config, { channelId, member, author, executor }) {
  if (!config.enabled) return true;

  // 1. Check Ignore Bots
  if (config.ignoreBots) {
    if (member && member.user?.bot) return true;
    if (author && author.bot) return true;
    if (executor && executor.bot) return true;
  }

  // 2. Check Ignored Channels
  if (channelId && Array.isArray(config.ignoredChannels) && config.ignoredChannels.includes(channelId)) {
    return true;
  }

  // 3. Check Ignored Roles (on the acting member...)
  if (member && Array.isArray(config.ignoredRoles) && config.ignoredRoles.length > 0) {
    const roles = member.roles?.cache;
    if (roles && config.ignoredRoles.some(roleId => roles.has(roleId))) {
      return true;
    }
  }

  // 3b. ...or on the executor (moderator/admin who performed the action)
  if (executor && Array.isArray(config.ignoredRoles) && config.ignoredRoles.length > 0 && executor.roles?.cache) {
    if (config.ignoredRoles.some(roleId => executor.roles.cache.has(roleId))) {
      return true;
    }
  }

  return false;
}

// Anti-spam / Raid summaries debouncer state
// key: guildId:eventType, value: { timeout, items: [], lastSentAt: number }
const debounceMap = new Map();

/**
 * Debounces fast-firing cosmetic logs (like voice updates or message deletions) to prevent API rate limits.
 * If multiple items accumulate within 1.5 seconds, groups them.
 */
function debounceLog(guildId, eventType, item, callback, wait = 1500) {
  const key = `${guildId}:${eventType}`;
  let state = debounceMap.get(key);

  if (!state) {
    state = {
      timeout: null,
      items: [],
      lastSentAt: 0
    };
    debounceMap.set(key, state);
  }

  state.items.push(item);

  if (state.timeout) {
    clearTimeout(state.timeout);
  }

  state.timeout = setTimeout(() => {
    const itemsToSend = [...state.items];
    state.items = [];
    state.timeout = null;
    
    callback(itemsToSend);
  }, wait);
}

module.exports = {
  shouldIgnore,
  debounceLog,
};
