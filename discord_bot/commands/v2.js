'use strict';
// ─── Commands · v2.js — shared Components V2 builders ────────────────────────
// Every dashboard command reply that used to be an embed is now a Components
// V2 container (MessageFlags.IsComponentsV2). This module centralizes the
// builder glue so the definitions stay tiny:
//
//   const { v2, droxContainer } = require('../v2');
//   return v2(droxContainer({ lang, title: '...', description: '...' }));
//
// V2 rules encoded here:
//   • V2 messages cannot carry `content` — everything is components.
//   • Container accent color, separators and the `-#` small footer line
//     mirror the old droxEmbed look (orange accent + Drox Agent footer).
//   • Thumbnail → Section with accessory; full-width image → MediaGallery.

const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  ThumbnailBuilder,
  MessageFlags,
} = require('discord.js');

const ACCENT = 0xFF6B00;

/** Wrap a container into the dispatcher payload with the V2 flag. */
function v2(container) {
  return { components: [container], flags: MessageFlags.IsComponentsV2 };
}

/** Small footer line ("-#" renders as muted small text in Discord clients). */
function footerLine(text) {
  const stamp = Math.floor(Date.now() / 1000);
  return `-# ${text} · <t:${stamp}:R>`;
}

/**
 * Build the standard command container — the V2 replacement of droxEmbed.
 *   title        → `## <title>` (h2 keeps it prominent without eating space)
 *   description  → body text (may contain \n and inline markdown)
 *   thumbnailUrl → Section accessory (e.g. avatars, guild icons)
 *   imageUrl     → full-width MediaGallery image
 *   lines        → extra TextDisplay blocks appended before the separator
 *   footer       → small "-#" line at the bottom (defaults to "Drox Agent")
 *   accentColor  → container side-bar color (default brand orange)
 */
function droxContainer({
  title,
  description,
  thumbnailUrl,
  imageUrl,
  lines = [],
  footer = 'Drox Agent',
  accentColor = ACCENT,
} = {}) {
  const container = new ContainerBuilder().setAccentColor(accentColor);

  const headTexts = [];
  if (title) headTexts.push(new TextDisplayBuilder().setContent(`## ${title}`));
  if (description) headTexts.push(new TextDisplayBuilder().setContent(String(description)));

  if (thumbnailUrl) {
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(...headTexts.length ? headTexts : [new TextDisplayBuilder().setContent('\u200b')])
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(thumbnailUrl)),
    );
  } else if (headTexts.length) {
    container.addTextDisplayComponents(...headTexts);
  }

  for (const line of lines) {
    if (line) container.addTextDisplayComponents(new TextDisplayBuilder().setContent(String(line)));
  }

  if (imageUrl) {
    container.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(imageUrl)),
    );
  }

  container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small));
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(footerLine(footer)));
  return container;
}

/* ── Help-command links (support / invite / docs) ──────────────────────────── */
function botLinks() {
  const clientId = process.env.DISCORD_CLIENT_ID || '1268503538523181101';
  const redirect = process.env.DISCORD_REDIRECT_URI || process.env.DASHBOARD_URL || '';
  const origin = redirect
    .replace(/\/api\/auth\/discord.*$/i, '')
    .replace(/\/+$/, '');
  return {
    invite: `https://discord.com/oauth2/authorize?client_id=${clientId}&permissions=8&integration_type=0&scope=bot%20applications.commands`,
    docs: origin ? `${origin}/docs` : null,
    support: process.env.SUPPORT_SERVER_URL || origin || null,
  };
}

/** Link-button row for the help card (only non-null links become buttons). */
function linkRow(lang) {
  const { invite, docs, support } = botLinks();
  const isAr = lang === 'ar';
  const buttons = [];
  if (support) {
    buttons.push(new ButtonBuilder().setLabel(isAr ? '🆘 الدعم' : '🆘 Support').setURL(support).setStyle(ButtonStyle.Link));
  }
  buttons.push(new ButtonBuilder().setLabel(isAr ? '➕ أضف البوت' : '➕ Invite Bot').setURL(invite).setStyle(ButtonStyle.Link));
  if (docs) {
    buttons.push(new ButtonBuilder().setLabel(isAr ? '📚 المستندات' : '📚 Docs').setURL(docs).setStyle(ButtonStyle.Link));
  }
  return new ActionRowBuilder().addComponents(...buttons);
}

module.exports = {
  ACCENT,
  v2,
  droxContainer,
  footerLine,
  botLinks,
  linkRow,
};
