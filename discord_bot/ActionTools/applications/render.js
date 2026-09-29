'use strict';

/**
 * Rendering helpers for applications: the dashboard's `PanelMessage` shape (the
 * shared embed-editor's output, stored verbatim) → discord.js Components V2, and
 * the review post that staff act on.
 */

const {
  ContainerBuilder,
  TextDisplayBuilder,
  SectionBuilder,
  ThumbnailBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
} = require('discord.js');
const { MAX_BUTTONS_PER_PANEL } = require('../../../shared/config/applications-defaults');
const { buildCustomId } = require('./ids');
const { buildComponentsV2Payload, buildDiscordMessagePayload, appendToContainer } = require('../components-v2-renderer');

/** A Components V2 container's total text budget. Discord rejects more. */
const CONTAINER_TEXT_LIMIT = 3900;

const STYLE_MAP = {
  Primary: ButtonStyle.Primary,
  Secondary: ButtonStyle.Secondary,
  Success: ButtonStyle.Success,
  Danger: ButtonStyle.Danger,
};

const DEFAULT_ACCENT = 0x5865f2;

/** `#5865F2` / `5865F2` / a raw int → an int discord.js accepts. */
function toColorInt(raw, fallback = DEFAULT_ACCENT) {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw !== 'string' || !raw) return fallback;
  const n = parseInt(raw.replace('#', ''), 16);
  return Number.isNaN(n) ? fallback : n;
}

const isHttp = (u) => typeof u === 'string' && /^https?:\/\//i.test(u);

/**
 * Substitutes the `{placeholder}` tokens the dashboard advertises. Every value
 * is optional — an absent one leaves the token untouched rather than printing
 * "undefined".
 */
function applyPlaceholders(text, vars) {
  if (typeof text !== 'string' || !text) return '';
  let out = text;
  for (const [key, value] of Object.entries(vars || {})) {
    if (value === undefined || value === null) continue;
    out = out.split(`{${key}}`).join(String(value));
  }
  return out;
}

/**
 * The message body *above* the footer: author line, title, description, fields.
 * The footer is deliberately excluded — `buildPanelContainer` puts it after a
 * separator, the way Discord renders a real embed footer, rather than gluing it
 * onto the description.
 */
function messageBodyMarkdown(message, vars) {
  const m = message || {};
  const p = (v) => applyPlaceholders(v, vars);

  const parts = [];
  if (m.authorName) parts.push(`-# ${p(m.authorName)}`);
  if (m.title) parts.push(`## ${p(m.title)}`);
  if (m.description) parts.push(p(m.description));

  for (const f of Array.isArray(m.fields) ? m.fields : []) {
    if (!f?.name && !f?.value) continue;
    parts.push(`**${p(f.name)}**\n${p(f.value)}`);
  }

  return parts.join('\n\n');
}

/** Body + footer as one block. Used where a container is not being built (DMs). */
function messageToMarkdown(message, vars) {
  const m = message || {};
  const parts = [messageBodyMarkdown(m, vars)].filter((s) => s.trim());
  const footer = footerMarkdown(m, vars);
  if (footer) parts.push(footer);
  return parts.join('\n\n');
}

/** `-# footer • <t:…:f>`, or "" when the author configured neither. */
function footerMarkdown(message, vars) {
  const m = message || {};
  const text = applyPlaceholders(m.footerText, vars);
  const stamp = m.showTimestamp ? `<t:${Math.floor(Date.now() / 1000)}:f>` : '';
  if (!text.trim() && !stamp) return '';
  return `-# ${[text.trim(), stamp].filter(Boolean).join(' • ')}`;
}

/**
 * Builds the panel's container from its authored message, laid out the way the
 * temp-voice info panel is: body (with an optional thumbnail accessory), banner,
 * then a separator before the footer so it reads as a footer instead of a
 * trailing paragraph. `buildPanelMessage` adds one more separator before the
 * buttons.
 *
 * A panel whose message is entirely empty still needs *something* visible, so it
 * falls back to the panel name — an invisible panel with buttons under it reads
 * as a bug.
 */
function buildPanelContainer(panel, vars) {
  return buildMessageContainer(panel.message, vars, `## ${panel.name || 'Application'}`);
}

/**
 * A PanelMessage → one Components V2 container, with every section the dashboard
 * editor offers: author line, title, description, fields, thumbnail accessory,
 * banner, and a separated footer. Shared by the panel and by embed-mode DMs, so
 * a DM authored in the same editor renders identically.
 *
 * Returns `null` when the message is empty and no `fallbackBody` was given —
 * callers use that to skip sending rather than post an empty container.
 */
function buildMessageContainer(message, vars, fallbackBody = '') {
  const m = message || {};
  const container = new ContainerBuilder().setAccentColor(toColorInt(m.color));

  let body = messageBodyMarkdown(m, vars);
  const footer = footerMarkdown(m, vars);
  if (!body.trim()) {
    // A message with only an image or only a footer is still worth sending.
    if (!fallbackBody && !isHttp(m.imageUrl) && !footer) return null;
    body = fallbackBody;
  }
  body = body.slice(0, CONTAINER_TEXT_LIMIT);

  if (isHttp(m.thumbnailUrl)) {
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(body))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(m.thumbnailUrl)),
    );
  } else if (body) {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(body));
  }

  if (isHttp(m.imageUrl)) {
    try {
      container.addMediaGalleryComponents((mg) => mg.addItems({ media: { url: m.imageUrl } }));
    } catch {
      /* an image Discord rejects is not worth failing the whole message over */
    }
  }

  if (footer) {
    container.addSeparatorComponents((s) => s.setSpacing(1));
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(footer.slice(0, CONTAINER_TEXT_LIMIT)),
    );
  }

  return container;
}

/**
 * One ButtonBuilder per enabled button, chunked into rows of 5. Disabled buttons
 * are omitted entirely rather than rendered greyed out — the dashboard toggle
 * means "not accepting applications", not "show it as unavailable".
 */
function buildPanelRows(panel) {
  const enabled = (panel.buttons || [])
    .filter((b) => b && b.enabled !== false)
    .slice(0, MAX_BUTTONS_PER_PANEL);

  const rows = [];
  for (let i = 0; i < enabled.length; i += 5) {
    const row = new ActionRowBuilder();
    for (const b of enabled.slice(i, i + 5)) {
      const btn = new ButtonBuilder()
        .setCustomId(buildCustomId('apply', panel.id, b.id))
        .setLabel((b.label || 'Apply').slice(0, 80))
        .setStyle(STYLE_MAP[b.style] || ButtonStyle.Primary);
      if (b.emoji) {
        try {
          btn.setEmoji(b.emoji);
        } catch {
          /* an emoji the bot can't see is not worth failing the whole send over */
        }
      }
      row.addComponents(btn);
    }
    rows.push(row);
  }
  return rows;
}

/**
 * Full send payload for a panel. The authored tree is used as-is when present;
 * legacy PanelMessage fields are converted only for records created before the
 * real Components V2 editor existed. Dynamic Apply buttons are appended inside
 * the Container so the persisted tree remains reusable for preview and edits.
 */
function buildPanelMessage(panel, vars) {
  const payload = buildDiscordMessagePayload(
    panel.message?.componentsV2 || panel.message,
    vars,
    `📝 ${panel.name || 'Application'}`,
  );
  const rows = buildPanelRows(panel);
  if (rows.length) {
    if (payload.flags === MessageFlags.IsComponentsV2) {
      const separator = { type: 14, divider: true, spacing: 1 };
      appendToContainer(payload, [separator, ...rows]);
    } else {
      payload.components = [...(payload.components || []), ...rows];
    }
  }
  if (payload.flags === MessageFlags.IsComponentsV2) {
    delete payload.content;
    delete payload.embeds;
  }
  return payload;
}

// ── Review post ─────────────────────────────────────────────────────────────

/**
 * Formats the Q&A block under each `overflow` mode.
 *
 * - `compact`  — questions only plus a dashboard link; the answers stay readable
 *                in the dashboard rather than being mangled here.
 * - `truncate` — every answer clipped to an equal share of the budget.
 * - `split`    — full text, returned as multiple chunks the caller posts as
 *                separate containers.
 *
 * Returns `{ chunks: string[] }` — one entry for every mode except `split`.
 */
function formatAnswers(answers, mode, budget, dashboardUrl) {
  const list = Array.isArray(answers) ? answers : [];
  const full = list.map((a) => `**${a.question}**\n${a.answer}`);
  const joined = full.join('\n\n');

  if (joined.length <= budget) return { chunks: [joined] };

  if (mode === 'split') {
    const chunks = [];
    let current = '';
    for (const block of full) {
      // A single answer longer than the budget still has to be cut somewhere.
      const piece = block.length > budget ? `${block.slice(0, budget - 1)}…` : block;
      if (current && current.length + piece.length + 2 > budget) {
        chunks.push(current);
        current = piece;
      } else {
        current = current ? `${current}\n\n${piece}` : piece;
      }
    }
    if (current) chunks.push(current);
    return { chunks };
  }

  if (mode === 'truncate') {
    const per = Math.max(60, Math.floor(budget / Math.max(1, list.length)) - 40);
    const clipped = list.map((a) => {
      const answer = a.answer.length > per ? `${a.answer.slice(0, per)}…` : a.answer;
      return `**${a.question}**\n${answer}`;
    });
    return { chunks: [clipped.join('\n\n').slice(0, budget)] };
  }

  // compact
  const questions = list.map((a, i) => `**${i + 1}.** ${a.question}`).join('\n');
  const tail = dashboardUrl
    ? `\n\n-# [Read the full answers in the dashboard](${dashboardUrl})`
    : '\n\n-# Answers are too long to display — open the dashboard to read them.';
  return { chunks: [`${questions}${tail}`.slice(0, budget)] };
}

/**
 * Action row(s) for a review post. Voting adds a second row rather than
 * squeezing six buttons into one — Discord caps a row at five.
 */
function buildReviewRows(panel, button, applicantId, locale, votes) {
  const ar = locale === 'ar';
  const id = (action, extra) => buildCustomId(action, panel.id, button.id, applicantId, extra);


  const rows = [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(id('accept')).setLabel(ar ? 'قبول' : 'Accept').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(id('deny')).setLabel(ar ? 'رفض' : 'Deny').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId(id('reason')).setLabel(ar ? 'رفض مع سبب' : 'Deny with Reason').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId(id('block')).setLabel(ar ? 'حظر التقديم' : 'Block User').setStyle(ButtonStyle.Secondary),
    ),
  ];

  if (button.voting?.enabled) {
    const tally = countVotes(votes);
    rows.push(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(id('vote', 'up'))
          .setLabel(`${ar ? 'موافق' : 'Approve'} (${tally.up})`)
          .setEmoji('✅')
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId(id('vote', 'down'))
          .setLabel(`${ar ? 'رفض' : 'Reject'} (${tally.down})`)
          .setEmoji('❌')
          .setStyle(ButtonStyle.Secondary),
      ),
    );
  }

  return rows;
}

function countVotes(votes) {
  const values = Object.values(votes || {});
  return {
    up: values.filter((v) => v === 'up').length,
    down: values.filter((v) => v === 'down').length,
  };
}

/**
 * The review post's header + Q&A, as one or more containers (more than one only
 * under `overflow: "split"`). Only the FIRST container carries the action rows,
 * so staff never see two sets of Accept buttons.
 *
 * `mentions` (reviewer role ids) renders as a TextDisplay INSIDE the first
 * container. It must never go through the send payload's `content` field:
 * Discord rejects any message that mixes `content` with the
 * IS_COMPONENTS_V2 flag (400 Invalid Form Body) — that rejection is exactly
 * what silently killed every submission whose button had reviewer roles set.
 */
function buildReviewContainers({ panel, button, applicant, member, answers, locale, dashboardUrl, votes, mentions }) {
  const ar = locale === 'ar';
  const header =
    `## 📋 ${ar ? 'تقديم جديد' : 'New submission'}: ${panel.name}\n` +
    `> **${ar ? 'الزر' : 'Button'}:** ${button.label || 'Apply'}\n` +
    `> **${ar ? 'العضو' : 'Applicant'}:** <@${applicant.id}> (${applicant.tag || applicant.username})\n` +
    (member?.joinedTimestamp
      ? `> **${ar ? 'تاريخ الانضمام' : 'Joined'}:** <t:${Math.floor(member.joinedTimestamp / 1000)}:R>\n`
      : '');

  const budget = CONTAINER_TEXT_LIMIT - header.length - 32;
  const { chunks } = formatAnswers(answers, button.overflow || 'compact', budget, dashboardUrl);

  const avatarUrl = typeof applicant.displayAvatarURL === 'function'
    ? applicant.displayAvatarURL({ size: 128 })
    : null;

  const mentionLine = Array.isArray(mentions) && mentions.length
    ? mentions.map((roleId) => `<@&${roleId}>`).join(' ')
    : '';

  return chunks.map((chunk, i) => {
    const container = new ContainerBuilder().setAccentColor(0x5865f2);
    const body = i === 0 ? `${header}\n${chunk}` : chunk;

    if (i === 0 && mentionLine) {
      // First, so the ping sits at the very top of the review post.
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(mentionLine),
      );
    }

    if (i === 0 && avatarUrl) {
      container.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(body.slice(0, CONTAINER_TEXT_LIMIT)))
          .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarUrl)),
      );
    } else {
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(body.slice(0, CONTAINER_TEXT_LIMIT)),
      );
    }

    if (i === 0) {
      for (const row of buildReviewRows(panel, button, applicant.id, locale, votes)) {
        container.addActionRowComponents(row);
      }
    }
    return container;
  });
}

/**
 * Rebuilds a decided review post: same text, a decision line appended, no action
 * rows. Reads the original text off the live message so the answers survive
 * without a second DB read.
 */
function buildDecisionContainer(message, { accepted, deciderId, reason, locale }) {
  const ar = locale === 'ar';
  const section = message.components?.[0]?.components?.[0];
  const original = section?.components?.[0]?.content || section?.content || '';

  let text = original.replace(
    /^## 📋 [^\n]*/,
    (line) =>
      accepted
        ? line.replace('📋', '✅').replace(ar ? 'تقديم جديد' : 'New submission', ar ? 'تم القبول' : 'Accepted')
        : line.replace('📋', '❌').replace(ar ? 'تقديم جديد' : 'New submission', ar ? 'تم الرفض' : 'Denied'),
  );

  const verdict = accepted
    ? ar ? `مقبول بواسطة <@${deciderId}>` : `Accepted by <@${deciderId}>`
    : ar ? `مرفوض بواسطة <@${deciderId}>` : `Denied by <@${deciderId}>`;
  text += `\n\n**${ar ? 'القرار' : 'Decision'}:** ${verdict}`;
  if (reason) text += `\n**${ar ? 'السبب' : 'Reason'}:** ${reason}`;

  const container = new ContainerBuilder().setAccentColor(accepted ? 0x57f287 : 0xed4245);
  const thumbnail = message.components?.[0]?.components?.[0]?.accessory?.media?.url;

  if (thumbnail) {
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(text.slice(0, CONTAINER_TEXT_LIMIT)))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(thumbnail)),
    );
  } else {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(text.slice(0, CONTAINER_TEXT_LIMIT)),
    );
  }
  return container;
}

/**
 * Sends a configured DM. Returns false when nothing was sent (disabled, empty,
 * or DMs closed) — callers use that only for logging; a closed DM never fails
 * the decision itself.
 */
async function sendDmMessage(user, dm, vars) {
  if (!user || !dm || dm.enabled === false) return false;
  try {
    if (dm.mode === 'embed' && dm.embed) {
      const payload = buildDiscordMessagePayload(
        dm.embed?.componentsV2 || dm.embed,
        vars,
        '## Drox',
      );
      await user.send(payload);
      return true;
    }
    const text = applyPlaceholders(dm.text, vars);
    if (!text.trim()) return false;
    await user.send(text.slice(0, 2000));
    return true;
  } catch {
    return false;
  }
}

module.exports = {
  CONTAINER_TEXT_LIMIT,
  STYLE_MAP,
  toColorInt,
  applyPlaceholders,
  messageToMarkdown,
  messageBodyMarkdown,
  footerMarkdown,
  buildMessageContainer,
  buildPanelContainer,
  buildPanelRows,
  buildPanelMessage,
  formatAnswers,
  buildReviewContainers,
  buildReviewRows,
  buildDecisionContainer,
  countVotes,
  sendDmMessage,
};
