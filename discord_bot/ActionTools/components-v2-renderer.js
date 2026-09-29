'use strict';

const { MessageFlags } = require('discord.js');

const COMPONENTS_V2_FLAG = MessageFlags.IsComponentsV2;
const MAX_COMPONENTS = 40;

function applyPlaceholders(value, vars) {
  if (typeof value !== 'string') return value;
  let output = value;
  for (const [key, replacement] of Object.entries(vars || {})) {
    if (replacement === undefined || replacement === null) continue;
    output = output.split(`{${key}}`).join(String(replacement));
  }
  return output.replace(/<t:TIMESTAMP(?::[tTdDfFR])?>/g, `<t:${Math.floor(Date.now() / 1000)}:f>`);
}

function legacyToComponentsV2(message = {}, fallbackTitle = '') {
  const parts = [];
  if (message.authorName) parts.push(`-# ${message.authorName}`);
  if (message.title) parts.push(`## ${message.title}`);
  if (message.description) parts.push(message.description);
  for (const field of Array.isArray(message.fields) ? message.fields : []) {
    if (field?.name || field?.value) parts.push(`**${field.name || ''}**\n${field.value || ''}`.trim());
  }
  if (!parts.length && message.content) parts.push(message.content);
  if (!parts.length && fallbackTitle) parts.push(`## ${fallbackTitle}`);

  const container = {
    type: 17,
    accent_color: toColorInt(message.color),
    components: [],
  };
  const body = parts.join('\n\n').trim();
  if (body) {
    if (message.thumbnailUrl) {
      container.components.push({
        type: 9,
        components: [{ type: 10, content: body }],
        accessory: { type: 11, media: { url: message.thumbnailUrl } },
      });
    } else {
      container.components.push({ type: 10, content: body });
    }
  }
  if (message.imageUrl) {
    container.components.push({ type: 12, items: [{ media: { url: message.imageUrl } }] });
  }
  if (message.footerText || message.showTimestamp) {
    container.components.push({ type: 14, divider: true, spacing: 1 });
    container.components.push({
      type: 10,
      content: `-# ${[message.footerText, message.showTimestamp ? '<t:TIMESTAMP:f>' : ''].filter(Boolean).join(' • ')}`,
    });
  }
  if (!container.components.length) container.components.push({ type: 10, content: ' ' });
  return { version: 2, components: [container] };
}

function toColorInt(raw, fallback = 0x5865f2) {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  const value = parseInt(raw.replace('#', ''), 16);
  return Number.isFinite(value) ? value : fallback;
}

function cloneWithPlaceholders(node, vars) {
  if (!node || typeof node !== 'object') return node;
  const copy = Array.isArray(node) ? [] : {};
  for (const [key, value] of Object.entries(node)) {
    if (typeof value === 'string') copy[key] = applyPlaceholders(value, vars);
    else if (Array.isArray(value)) copy[key] = value.map((item) => cloneWithPlaceholders(item, vars));
    else if (value && typeof value === 'object') copy[key] = cloneWithPlaceholders(value, vars);
    else copy[key] = value;
  }
  return copy;
}

function flattenCount(nodes) {
  if (!Array.isArray(nodes)) return 0;
  return nodes.reduce((total, node) => total + 1 + flattenCount(node?.components) + flattenCount(node?.items), 0);
}

function getMessageTree(message, fallbackTitle) {
  if (message?.version === 2 && Array.isArray(message.components)) return message;
  return legacyToComponentsV2(message, fallbackTitle);
}

function findContainer(components) {
  return Array.isArray(components) ? components.find((node) => node?.type === 17) : null;
}

/**
 * Returns a plain Discord API payload. It intentionally contains no content or
 * embeds because Discord rejects those fields on IS_COMPONENTS_V2 messages.
 */
function buildComponentsV2Payload(message, vars = {}, fallbackTitle = '') {
  const tree = getMessageTree(message, fallbackTitle);
  const components = cloneWithPlaceholders(tree.components || [], vars);
  if (!components.length) throw new Error('Components V2 message needs at least one component');
  if (flattenCount(components) > MAX_COMPONENTS) throw new Error(`Components V2 message exceeds ${MAX_COMPONENTS} components`);
  return { flags: COMPONENTS_V2_FLAG, components };
}

function appendToContainer(payload, extraComponents) {
  const additions = (extraComponents || []).map((component) => {
    if (component && typeof component.toJSON === 'function') return component.toJSON();
    return component;
  }).filter(Boolean);
  if (!additions.length) return payload;
  const container = findContainer(payload.components);
  if (container) {
    container.components = Array.isArray(container.components) ? [...container.components, ...additions] : additions;
  } else {
    // For non-container messages (classic embed, text_only, image_only), Discord only accepts Action Rows
    const actionRows = additions.filter((c) => c && (c.type === 1 || c.type === 'ACTION_ROW' || (Array.isArray(c.components) && c.type !== 17 && c.type !== 14 && c.type !== 10)));
    payload.components = [...(payload.components || []), ...actionRows];
  }
  return payload;
}

/**
 * Universal Discord message payload builder supporting all 4 modes:
 * - "text_only": Standard Discord plain text message (content only, no embeds).
 * - "image_only": Direct image message without embed frame.
 * - "classic": Traditional Discord embed with title/description/fields/color/author/footer.
 * - "v2": Discord Components V2 container.
 */
function buildDiscordMessagePayload(messageData, vars = {}, fallbackTitle = '') {
  if (!messageData) {
    return { content: fallbackTitle || undefined };
  }

  const mode = messageData.mode || (
    messageData.type === 'image' ? 'image_only' :
    messageData.type === 'text' ? 'text_only' :
    messageData.isComponentsV2 === false ? 'classic' :
    (messageData.isComponentsV2 === true || messageData.componentsV2?.components?.length) ? 'v2' : 'v2'
  );

  // 1. Text Only (Plain message)
  if (mode === 'text_only') {
    const raw = messageData.content || messageData.description || fallbackTitle || '';
    const content = applyPlaceholders(raw, vars);
    return {
      content: content.slice(0, 2000) || ' ',
      embeds: [],
      components: [],
    };
  }

  // 2. Image Only
  if (mode === 'image_only') {
    const rawUrl = messageData.imageUrl || messageData.image || messageData.thumbnailUrl || '';
    const imageUrl = applyPlaceholders(rawUrl, vars);
    const rawContent = messageData.content || '';
    const content = rawContent ? applyPlaceholders(rawContent, vars).slice(0, 2000) : undefined;
    if (imageUrl) {
      return {
        content,
        embeds: [{ image: { url: imageUrl } }],
        components: [],
      };
    }
    return {
      content: content || fallbackTitle || ' ',
      embeds: [],
      components: [],
    };
  }

  // 3. Classic Embed
  if (mode === 'classic') {
    const accentColor = toColorInt(messageData.color);
    const title = messageData.title ? applyPlaceholders(messageData.title, vars).slice(0, 256) : undefined;
    const description = messageData.description ? applyPlaceholders(messageData.description, vars).slice(0, 4096) : undefined;
    const content = messageData.content ? applyPlaceholders(messageData.content, vars).slice(0, 2000) : undefined;
    const embed = { color: accentColor };
    if (title) embed.title = title;
    if (description) embed.description = description;
    if (messageData.titleUrl) embed.url = messageData.titleUrl;
    if (messageData.authorName) {
      embed.author = {
        name: applyPlaceholders(messageData.authorName, vars).slice(0, 256),
        icon_url: messageData.authorIconUrl || undefined,
        url: messageData.authorUrl || undefined,
      };
    }
    if (messageData.thumbnailUrl) embed.thumbnail = { url: applyPlaceholders(messageData.thumbnailUrl, vars) };
    if (messageData.imageUrl) embed.image = { url: applyPlaceholders(messageData.imageUrl, vars) };
    if (messageData.footerText) {
      embed.footer = {
        text: applyPlaceholders(messageData.footerText, vars).slice(0, 2048),
        icon_url: messageData.footerIconUrl || undefined,
      };
    }
    // Explicit ISO timestamp (mirrors the dashboard's embed timestamp = endsAt);
    // showTimestamp falls back to "now" for editors that use it.
    if (messageData.timestamp) embed.timestamp = messageData.timestamp;
    else if (messageData.showTimestamp) embed.timestamp = new Date().toISOString();
    if (Array.isArray(messageData.fields) && messageData.fields.length > 0) {
      embed.fields = messageData.fields.slice(0, 25).map((f) => ({
        name: applyPlaceholders(f.name || '', vars).slice(0, 256) || '\u200B',
        value: applyPlaceholders(f.value || '', vars).slice(0, 1024) || '\u200B',
        inline: !!f.inline,
      }));
    }
    return {
      content,
      embeds: [embed],
      components: [],
    };
  }

  // 4. Components V2 (Default)
  const v2Payload = buildComponentsV2Payload(messageData.componentsV2 || messageData, vars, fallbackTitle);
  delete v2Payload.content;
  delete v2Payload.embeds;
  delete v2Payload.tts;
  return v2Payload;
}

module.exports = {
  COMPONENTS_V2_FLAG,
  MAX_COMPONENTS,
  applyPlaceholders,
  legacyToComponentsV2,
  getMessageTree,
  buildComponentsV2Payload,
  buildDiscordMessagePayload,
  appendToContainer,
  toColorInt,
};
