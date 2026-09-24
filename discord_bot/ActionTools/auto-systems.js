'use strict';

const { ContainerBuilder, TextDisplayBuilder, ThumbnailBuilder, SeparatorBuilder, MessageFlags, ChannelType } = require('discord.js');
const { getRepos } = require('../services/db');
const { mergeAutoSystemsConfig } = require('../../shared/config/auto-systems-defaults');
const { buildComponentsV2Payload } = require('./components-v2-renderer');

// Caches for guild configs and volatile message counters
const configCache = new Map();
const messageCounters = new Map(); // Key: guildId:channelId:ruleId, Value: number

async function getGuildConfig(guildId) {
  if (configCache.has(guildId)) {
    return configCache.get(guildId);
  }
  try {
    const repos = getRepos();
    const stored = await repos.jsonDocumentRepo.getOrDefault("auto_systems", guildId, {});
    const config = mergeAutoSystemsConfig(stored);
    configCache.set(guildId, config);
    return config;
  } catch (err) {
    console.error(`[AutoSystems] Error loading config for guild ${guildId}:`, err.message);
    return mergeAutoSystemsConfig({});
  }
}

function invalidateCache(guildId) {
  configCache.delete(guildId);
  console.log(`[AutoSystems] Cache invalidated for guild: ${guildId}`);
}

function getReactEmoji(emojiStr) {
  if (!emojiStr) return null;
  if (emojiStr.startsWith('<') && emojiStr.includes(':')) {
    const parts = emojiStr.replace(/[<>]/g, '').split(':');
    return parts[2] || emojiStr; // returns the emoji ID
  }
  return emojiStr;
}

async function sendAutoLine(channel, rule, message) {
  try {
    const payload = {};

    if (rule.type === 'embed') {
      if (rule.componentsV2) {
        // Stored Components V2 tree authored in the dashboard — placeholders
        // resolved against the triggering message.
        const vars = {
          user: `<@${message.author.id}>`,
          username: message.author.username,
          server: message.guild?.name || '',
          guild: message.guild?.name || '',
          channel: `<#${message.channel.id}>`,
          date: new Date().toLocaleDateString(),
          time: new Date().toLocaleTimeString(),
          id: message.author.id,
        };
        Object.assign(payload, buildComponentsV2Payload(rule.componentsV2, vars));
      } else if (rule.embedTitle || rule.embedDescription || rule.imageUrl) {
        const colorInt = rule.embedColor ? parseInt(rule.embedColor.replace('#', ''), 16) : 0x5865F2;
        const isV2 = rule.isComponentsV2 !== false;

        if (!isV2) {
          const embed = {
            title: rule.embedTitle || '',
            description: rule.embedDescription || '',
            color: isNaN(colorInt) ? 0x5865F2 : colorInt
          };
          if (rule.imageUrl) {
            embed.image = { url: rule.imageUrl };
          }
          payload.embeds = [embed];
        } else {
          const container = new ContainerBuilder()
            .setAccentColor(isNaN(colorInt) ? 0x5865F2 : colorInt);

          let bodyText = "";
          if (rule.embedTitle) {
            bodyText += `## ${rule.embedTitle}\n`;
          }
          if (rule.embedDescription) {
            bodyText += rule.embedDescription;
          }

          if (bodyText) {
            container.addTextDisplayComponents(new TextDisplayBuilder().setContent(bodyText.substring(0, 4000)));
          }

          if (rule.imageUrl) {
            container.addMediaGalleryComponents(mg => mg.addItems({ media: { url: rule.imageUrl } }));
          }

          payload.components = [container];
          payload.flags = MessageFlags.IsComponentsV2;
        }
      }
    } else {
      // Text mode
      if (rule.content) {
        payload.content = rule.content;
      }
      if (rule.imageUrl) {
        payload.files = [rule.imageUrl];
      }
    }

    // Only send if there's actual content/components/files to send
    if (payload.content || payload.components || payload.files) {
      await channel.send(payload);
    }
  } catch (err) {
    console.error(`[AutoSystems] Failed to send auto line for rule ${rule.id}:`, err.message);
  }
}

// Resolve placeholder variables in reply text
function resolvePlaceholders(text, message) {
  if (!text) return text;
  const now = new Date();
  return text
    .replace(/\{user\}/gi, `<@${message.author.id}>`)
    .replace(/\{username\}/gi, message.author.username)
    .replace(/\{server\}/gi, message.guild?.name || '')
    .replace(/\{guild\}/gi, message.guild?.name || '')
    .replace(/\{channel\}/gi, `<#${message.channel.id}>`)
    .replace(/\{date\}/gi, now.toLocaleDateString())
    .replace(/\{time\}/gi, now.toLocaleTimeString())
    .replace(/\{id\}/gi, message.author.id);
}

async function sendAutoReply(message, rule) {
  try {
    const payload = {};

    if (rule.type === 'embed') {
      const title = resolvePlaceholders(rule.embedTitle, message);
      const desc = resolvePlaceholders(rule.embedDescription, message);

      if (rule.componentsV2) {
        Object.assign(payload, buildComponentsV2Payload(rule.componentsV2, {
          user: `<@${message.author.id}>`,
          username: message.author.username,
          server: message.guild?.name || '',
          guild: message.guild?.name || '',
          channel: `<#${message.channel.id}>`,
          date: new Date().toLocaleDateString(),
          time: new Date().toLocaleTimeString(),
          id: message.author.id,
        }));
      } else if (title || desc || rule.imageUrl) {
        const colorInt = rule.embedColor ? parseInt(rule.embedColor.replace('#', ''), 16) : 0x5865F2;
        const isV2 = rule.isComponentsV2 !== false;

        if (!isV2) {
          const embed = {
            title: title || '',
            description: desc || '',
            color: isNaN(colorInt) ? 0x5865F2 : colorInt
          };
          if (rule.imageUrl) {
            embed.image = { url: rule.imageUrl };
          }
          payload.embeds = [embed];
        } else {
          const container = new ContainerBuilder()
            .setAccentColor(isNaN(colorInt) ? 0x5865F2 : colorInt);

          let bodyText = "";
          if (title) {
            bodyText += `## ${title}\n`;
          }
          if (desc) {
            bodyText += desc;
          }

          if (bodyText) {
            container.addTextDisplayComponents(new TextDisplayBuilder().setContent(bodyText.substring(0, 4000)));
          }

          if (rule.imageUrl) {
            container.addMediaGalleryComponents(mg => mg.addItems({ media: { url: rule.imageUrl } }));
          }

          payload.components = [container];
          payload.flags = MessageFlags.IsComponentsV2;
        }
      }
    } else {
      // Text mode
      const content = resolvePlaceholders(rule.content, message);
      if (content) payload.content = content;
      if (rule.imageUrl) payload.files = [rule.imageUrl];
    }

    if (!payload.content && !payload.components && !payload.files) return;

    if (rule.replyType === 'dm') {
      await message.author.send(payload).catch(() => {});
    } else {
      await message.channel.send(payload);
    }
  } catch (err) {
    console.error(`[AutoSystems] Failed to send auto reply for rule ${rule.id}:`, err.message);
  }
}

function matchesKeywords(content, keywords, matchType) {
  const text = (content || '').toLowerCase();
  return keywords.some(kw => {
    const kwLower = kw.toLowerCase();
    if (matchType === 'exact') return text === kwLower;
    if (matchType === 'regex') {
      try {
        return new RegExp(kw, 'i').test(content);
      } catch (_) {
        return false;
      }
    }
    // Default: 'contains'
    return text.includes(kwLower);
  });
}

async function handleMessage(message) {
  if (!message.guild || message.author.bot) return;

  const guildId = message.guild.id;
  const channelId = message.channel.id;
  const config = await getGuildConfig(guildId);

  // 1. Auto Line System
  if (config.autoLineEnabled && Array.isArray(config.autoLineRules)) {
    for (const rule of config.autoLineRules) {
      if (!rule.enabled || !rule.channels.includes(channelId)) continue;

      // Target roles: when set, the rule responds ONLY to members holding
      // at least one of them (empty = everyone).
      if (Array.isArray(rule.targetRoles) && rule.targetRoles.length > 0 &&
          !rule.targetRoles.some(rId => message.member?.roles.cache.has(rId))) continue;

      // Check ignored roles and members
      if (rule.ignoredRoles && rule.ignoredRoles.some(rId => message.member?.roles.cache.has(rId))) continue;
      if (rule.ignoredMembers && rule.ignoredMembers.includes(message.author.id)) continue;

      if (rule.triggerType === 'keyword' && Array.isArray(rule.keywords) && rule.keywords.length > 0) {
        const text = (message.content || '').toLowerCase();
        const matches = rule.keywords.some(kw => text.includes(kw.toLowerCase()));
        if (matches) {
          // Delete user message
          await message.delete().catch(() => {});
          // Send line
          await sendAutoLine(message.channel, rule, message);
          break; // only trigger one rule
        }
      } else if (rule.triggerType === 'counter' && rule.counterLimit > 0) {
        const counterKey = `${guildId}:${channelId}:${rule.id}`;
        const currentCount = (messageCounters.get(counterKey) || 0) + 1;
        if (currentCount >= rule.counterLimit) {
          messageCounters.set(counterKey, 0);
          await sendAutoLine(message.channel, rule, message);
        } else {
          messageCounters.set(counterKey, currentCount);
        }
      } else if (rule.triggerType === 'all') {
        await sendAutoLine(message.channel, rule, message);
      }
    }
  }

  // 2. Auto Reaction System
  if (config.autoReactionEnabled && Array.isArray(config.autoReactionRules)) {
    for (const rule of config.autoReactionRules) {
      if (!rule.enabled || !rule.channels.includes(channelId) || !Array.isArray(rule.emojis) || rule.emojis.length === 0) continue;

      // Check ignored roles and members
      if (rule.ignoredRoles && rule.ignoredRoles.some(rId => message.member?.roles.cache.has(rId))) continue;
      if (rule.ignoredMembers && rule.ignoredMembers.includes(message.author.id)) continue;

      let shouldReact = false;
      if (rule.triggerType === 'all') {
        shouldReact = true;
      } else if (rule.triggerType === 'keyword' && Array.isArray(rule.keywords) && rule.keywords.length > 0) {
        const text = (message.content || '').toLowerCase();
        shouldReact = rule.keywords.some(kw => text.includes(kw.toLowerCase()));
      }

      if (shouldReact) {
        for (const emojiRaw of rule.emojis) {
          const resolved = getReactEmoji(emojiRaw);
          if (resolved) {
            await message.react(resolved).catch(() => {});
          }
        }
      }
    }
  }

  // 3. Auto Reply System
  if (config.autoReplyEnabled && Array.isArray(config.autoReplyRules)) {
    for (const rule of config.autoReplyRules) {
      if (!rule.enabled) continue;

      // If channels list is non-empty, the channel must be in it
      if (rule.channels.length > 0 && !rule.channels.includes(channelId)) continue;

      // Target roles: when set, the rule responds ONLY to members holding
      // at least one of them (empty = everyone).
      if (Array.isArray(rule.targetRoles) && rule.targetRoles.length > 0 &&
          !rule.targetRoles.some(rId => message.member?.roles.cache.has(rId))) continue;

      // Check ignored roles and members
      if (rule.ignoredRoles && rule.ignoredRoles.some(rId => message.member?.roles.cache.has(rId))) continue;
      if (rule.ignoredMembers && rule.ignoredMembers.includes(message.author.id)) continue;

      // Must have at least one keyword
      if (!Array.isArray(rule.keywords) || rule.keywords.length === 0) continue;

      const matched = matchesKeywords(message.content, rule.keywords, rule.matchType);
      if (matched) {
        // Delete trigger message if configured
        if (rule.deleteTrigger) {
          await message.delete().catch(() => {});
        }
        await sendAutoReply(message, rule);
        break; // only one reply rule fires per message
      }
    }
  }
}

module.exports = {
  handleMessage,
  invalidateCache,
  getGuildConfig,
};
