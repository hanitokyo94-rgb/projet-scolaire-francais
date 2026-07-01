'use strict';

const { AuditLogEvent } = require('discord.js');

// Short-term cache for Audit Log fetches to avoid hitting Discord API limits
// key: guildId, value: { entries: AuditLogEntry[], fetchedAt: number }
const auditCache = new Map();
const AUDIT_CACHE_TTL = 5000; // 5 seconds

/**
 * Delay execution helper
 */
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Fetch and cache audit logs for a guild
 */
async function getAuditLogs(guild) {
  const cached = auditCache.get(guild.id);
  if (cached && Date.now() - cached.fetchedAt < AUDIT_CACHE_TTL) {
    return cached.entries;
  }

  try {
    // Fetch last 20 audit log entries
    const logs = await guild.fetchAuditLogs({ limit: 20 });
    const entries = Array.from(logs.entries.values());
    auditCache.set(guild.id, { entries, fetchedAt: Date.now() });
    return entries;
  } catch (err) {
    console.error(`[Logs Audit] Failed to fetch audit logs for guild ${guild.id}:`, err.message);
    return [];
  }
}

/**
 * Resolve the executor and reason for a specific event
 */
async function resolveExecutor(guild, actionType, targetId, delayMs = 600) {
  if (delayMs > 0) {
    await delay(delayMs); // Wait for Discord's backend to write the log entry
  }

  const entries = await getAuditLogs(guild);
  if (!entries || entries.length === 0) return null;

  // Find the most recent matching log entry (within last 8 seconds to prevent false positives)
  const threshold = 8000;
  const match = entries.find(entry => {
    const isActionMatch = entry.action === actionType;
    const isTargetMatch = entry.target && entry.target.id === targetId;
    const isRecent = Date.now() - entry.createdTimestamp < threshold;
    return isActionMatch && isTargetMatch && isRecent;
  });

  if (match) {
    return {
      executor: match.executor,
      reason: match.reason || null,
      extra: match.extra || null
    };
  }

  return null;
}

module.exports = {
  resolveExecutor,
  AuditLogEvent,
};
