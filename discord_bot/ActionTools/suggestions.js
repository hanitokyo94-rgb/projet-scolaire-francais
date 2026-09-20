// ─────────────────────────────────────────────────────────────────────────────
// Suggestions system (bot side) — consumes the exact settings document the
// dashboard "الاقتراحات" page writes: jsonDocumentRepo namespace
// "suggestions_settings" keyed by guildId.
//
// Flow: a member posts in the configured suggestions channel → validations
// (blacklist, submission role, length, images, cooldown) → either a staff
// review card (features.review) or a public Components V2 card. The public
// card NEVER carries the status select — the select lives on the staff
// mirror card posted to the review channel (withSelect). Both formats
// ("normal" and "threads") render as Components V2; "threads" additionally
// opens a discussion thread per suggestion (staff accept/reject buttons +
// the author can talk) and always votes through the configured reactions.
// Status changes re-color/re-render both cards, DM the author, write the
// log channel, and lock the thread per auto-actions.
// ─────────────────────────────────────────────────────────────────────────────

const {
  EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  StringSelectMenuBuilder, PermissionFlagsBits,
  ContainerBuilder, TextDisplayBuilder, SectionBuilder, ThumbnailBuilder,
  SeparatorBuilder, MediaGalleryBuilder, MediaGalleryItemBuilder,
  SeparatorSpacingSize, MessageFlags,
} = require('discord.js');

const SETTINGS_NS = 'suggestions_settings'; // shared with the dashboard
const DATA_NS = 'suggestions';              // bot runtime data (counter/records/reviews/cooldowns)
const MAX_RECORDS = 200;                    // prune cap per guild

const STATUS_AR = {
  pending: 'قيد الانتظار',
  approved: 'مقبول',
  denied: 'مرفوض',
  implemented: 'منفّذ',
  considering: 'قيد الدراسة',
};
const STATUS_EMOJI = {
  pending: '⏳',
  approved: '✅',
  denied: '❌',
  implemented: '🚀',
  considering: '🤔',
};
const STATUSES = Object.keys(STATUS_AR);

// ── JS port of shared/config/suggestions-defaults.ts (bot is CommonJS) ──────
function defaultSettings() {
  return {
    version: 1,
    enabled: false,
    type: 'normal',
    channels: { suggestions: null, logs: null, review: null },
    permissions: { management: null, submission: null, voting: null },
    features: {
      review: false, anonymous: false, images: true,
      threads: true, dmUpdates: true, forwarding: false,
    },
    voting: { method: 'reactions', preset: 'like', emojis: ['👍', '👎'] },
    limits: { cooldownHours: 12, minLength: 10, maxLength: 1000 },
    colors: {
      pending: '#F59E0B', approved: '#22C55E', denied: '#EF4444',
      implemented: '#8B5CF6', considering: '#3B82F6',
    },
    notifications: { onStatusChange: true, onVoteThreshold: false, voteThreshold: 10 },
    templates: {
      pending: '⏳ الاقتراح #{number} من {user} قيد الانتظار.\n{content}',
      approved: '✅ الاقتراح #{number} من {user} تم قبوله!',
      denied: '❌ الاقتراح #{number} من {user} تم رفضه.',
      implemented: '🚀 الاقتراح #{number} تم تنفيذه. شكراً {user}!',
      considering: '🤔 الاقتراح #{number} الآن قيد الدراسة.',
    },
    autoActions: {
      lockOnApprove: true, lockOnDeny: true,
      deleteLowVotes: false, deleteAfterDays: 7, minVotes: 3,
    },
    leaderboard: { enabled: false, channel: null },
    blacklist: { words: [], users: [] },
  };
}

const str = (v) => (typeof v === 'string' && v.trim() ? v : null);
const bool = (v, f) => (typeof v === 'boolean' ? v : f);
const num = (v, f) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : f);
const list = (v, f) =>
  Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()) : f;

function mergeSettings(stored) {
  const d = defaultSettings();
  const s = stored && typeof stored === 'object' ? stored : {};
  const preset = ['correct', 'like', 'custom'].includes(s.voting?.preset)
    ? s.voting.preset
    : d.voting.preset;
  const presetEmojis = preset === 'custom'
    ? list(s.voting?.emojis, d.voting.emojis)
    : (preset === 'correct' ? ['✅', '❌'] : ['👍', '👎']);

  return {
    version: 1,
    enabled: bool(s.enabled, d.enabled),
    type: s.type === 'threads' ? 'threads' : 'normal',
    channels: {
      suggestions: str(s.channels?.suggestions),
      logs: str(s.channels?.logs),
      review: str(s.channels?.review),
    },
    permissions: {
      management: str(s.permissions?.management),
      submission: str(s.permissions?.submission),
      voting: str(s.permissions?.voting),
    },
    features: {
      review: bool(s.features?.review, d.features.review),
      anonymous: bool(s.features?.anonymous, d.features.anonymous),
      images: bool(s.features?.images, d.features.images),
      threads: bool(s.features?.threads, d.features.threads),
      dmUpdates: bool(s.features?.dmUpdates, d.features.dmUpdates),
      forwarding: bool(s.features?.forwarding, d.features.forwarding),
    },
    voting: {
      method: s.voting?.method === 'buttons' ? 'buttons' : 'reactions',
      preset,
      emojis: presetEmojis.slice(0, 5),
    },
    limits: {
      cooldownHours: num(s.limits?.cooldownHours, d.limits.cooldownHours),
      minLength: num(s.limits?.minLength, d.limits.minLength),
      maxLength: num(s.limits?.maxLength, d.limits.maxLength),
    },
    colors: {
      pending: str(s.colors?.pending) ?? d.colors.pending,
      approved: str(s.colors?.approved) ?? d.colors.approved,
      denied: str(s.colors?.denied) ?? d.colors.denied,
      implemented: str(s.colors?.implemented) ?? d.colors.implemented,
      considering: str(s.colors?.considering) ?? d.colors.considering,
    },
    notifications: {
      onStatusChange: bool(s.notifications?.onStatusChange, d.notifications.onStatusChange),
      onVoteThreshold: bool(s.notifications?.onVoteThreshold, d.notifications.onVoteThreshold),
      voteThreshold: num(s.notifications?.voteThreshold, d.notifications.voteThreshold),
    },
    templates: {
      pending: str(s.templates?.pending) ?? d.templates.pending,
      approved: str(s.templates?.approved) ?? d.templates.approved,
      denied: str(s.templates?.denied) ?? d.templates.denied,
      implemented: str(s.templates?.implemented) ?? d.templates.implemented,
      considering: str(s.templates?.considering) ?? d.templates.considering,
    },
    autoActions: {
      lockOnApprove: bool(s.autoActions?.lockOnApprove, d.autoActions.lockOnApprove),
      lockOnDeny: bool(s.autoActions?.lockOnDeny, d.autoActions.lockOnDeny),
      deleteLowVotes: bool(s.autoActions?.deleteLowVotes, d.autoActions.deleteLowVotes),
      deleteAfterDays: num(s.autoActions?.deleteAfterDays, d.autoActions.deleteAfterDays),
      minVotes: num(s.autoActions?.minVotes, d.autoActions.minVotes),
    },
    leaderboard: {
      enabled: bool(s.leaderboard?.enabled, d.leaderboard.enabled),
      channel: str(s.leaderboard?.channel),
    },
    blacklist: {
      words: list(s.blacklist?.words, []),
      users: list(s.blacklist?.users, []),
    },
  };
}

// ── Store access ─────────────────────────────────────────────────────────────
// Settings are read on EVERY guild message — cache them briefly so the DB is
// not hit for each one. Dashboard edits land within the TTL window.
const SETTINGS_TTL = 30_000;
const settingsCache = new Map(); // guildId -> { at, value }

function repos() {
  const { getRepos } = require('../services/db');
  return getRepos();
}

async function loadSettings(guildId) {
  const hit = settingsCache.get(guildId);
  if (hit && Date.now() - hit.at < SETTINGS_TTL) return hit.value;
  try {
    const raw = await repos().jsonDocumentRepo.getOrDefault(SETTINGS_NS, guildId, {});
    const value = mergeSettings(raw);
    settingsCache.set(guildId, { at: Date.now(), value });
    return value;
  } catch (err) {
    console.error('[Suggestions] settings load failed:', err.message);
    return null;
  }
}

async function loadData(guildId) {
  const raw = (await repos().jsonDocumentRepo.getOrDefault(DATA_NS, guildId, {})) || {};
  return {
    counter: typeof raw.counter === 'number' ? raw.counter : 0,
    suggestions: raw.suggestions && typeof raw.suggestions === 'object' ? raw.suggestions : {},
    reviews: raw.reviews && typeof raw.reviews === 'object' ? raw.reviews : {},
    cooldowns: raw.cooldowns && typeof raw.cooldowns === 'object' ? raw.cooldowns : {},
  };
}

function prune(data) {
  // keep the newest records / reviews only — messageId-keyed objects lose order
  const trimObj = (obj, cap) => {
    const keys = Object.keys(obj);
    if (keys.length <= cap) return obj;
    return Object.fromEntries(
      keys
        .sort((a, b) => (obj[a]?.createdAt || '').localeCompare(obj[b]?.createdAt || ''))
        .slice(-cap)
        .map((k) => [k, obj[k]]),
    );
  };
  data.suggestions = trimObj(data.suggestions, MAX_RECORDS);
  data.reviews = trimObj(data.reviews, 100);
  const week = Date.now() - 7 * 24 * 3600e3;
  for (const [uid, ts] of Object.entries(data.cooldowns)) {
    if (typeof ts !== 'number' || ts < week) delete data.cooldowns[uid];
  }
  return data;
}

const saveData = (guildId, data) =>
  repos().jsonDocumentRepo.save(DATA_NS, guildId, prune(data));

// ── Helpers ──────────────────────────────────────────────────────────────────
function renderTemplate(tpl, vars) {
  if (!tpl) return '';
  return tpl
    .replaceAll('{user}', vars.user)
    .replaceAll('{number}', String(vars.number))
    .replaceAll('{content}', vars.content)
    .replaceAll('{server}', vars.server)
    .replaceAll('{votes}', String(vars.votes));
}

function isStaff(member, settings) {
  if (!member) return false;
  if (
    member.permissions.has(PermissionFlagsBits.ManageGuild) ||
    member.permissions.has(PermissionFlagsBits.Administrator)
  ) {
    return true;
  }
  return !!(settings.permissions.management && member.roles.cache.has(settings.permissions.management));
}

function hexColor(hex) {
  const n = parseInt(String(hex || '').replace('#', ''), 16);
  return Number.isFinite(n) ? n : 0xf59e0b;
}

function logEmbed(guild, settings, { title, description, color }) {
  if (!settings.channels.logs) return;
  const ch = guild.channels.cache.get(settings.channels.logs);
  if (!ch || !ch.isTextBased()) return;
  ch.send({
    embeds: [
      new EmbedBuilder()
        .setColor(hexColor(color ?? settings.colors.pending))
        .setTitle(title)
        .setDescription(description)
        .setTimestamp(),
    ],
  }).catch(() => {});
}

// Build the public suggestion embed from the current record state
function buildSuggestionEmbed(guild, settings, record) {
  const anon = record.anonymous;
  const votes = record.votes ? record.votes.up.length : 0;
  const description =
    renderTemplate(settings.templates[record.status] || '', {
      user: anon ? 'مجهول' : `<@${record.authorId}>`,
      number: record.id,
      content: record.content,
      server: guild.name,
      votes,
    }) || record.content;

  const embed = new EmbedBuilder()
    .setColor(hexColor(settings.colors[record.status]))
    .setTitle(`${STATUS_EMOJI[record.status] || ''} اقتراح #${record.id}`)
    .setDescription(description)
    .setFooter({ text: `حالة الاقتراح: ${STATUS_AR[record.status]} • Dorx Suggestions` })
    .setTimestamp(record.createdAt ? new Date(record.createdAt) : new Date());
  if (record.imageUrl) embed.setImage(record.imageUrl);
  if (anon) {
    embed.setAuthor({ name: 'اقتراح مجهول' });
  } else {
    embed.setAuthor({
      name: record.authorTag || 'عضو',
      iconURL: record.avatar || undefined,
    });
  }
  return embed;
}

// Voting buttons (buttons mode) — labels carry the live counts.
// customIds are STATIC: the record is resolved from interaction.message.id
// (the suggestion embed itself), so rows build fine before the message exists.
function voteButtonsRow(settings, record) {
  const up = record.votes?.up?.length || 0;
  const down = record.votes?.down?.length || 0;
  const [upEmoji, downEmoji] = settings.voting.emojis;
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('sg:vote:up')
      .setLabel(`أوافق ${up}`)
      .setEmoji(upEmoji || '👍')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId('sg:vote:down')
      .setLabel(`أعارض ${down}`)
      .setEmoji(downEmoji || '👎')
      .setStyle(ButtonStyle.Danger),
  );
}

// Status select — management changes the suggestion state from it.
// Lives ONLY on the staff mirror card in the review channel; the public
// card in the suggestions channel never carries it.
function statusSelectRow(settings, record) {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId('sg:status')
      .setPlaceholder('تغيير حالة الاقتراح (للإدارة)')
      .addOptions(
        STATUSES.map((s) => ({
          label: STATUS_AR[s],
          value: s,
          emoji: STATUS_EMOJI[s],
          default: record.status === s,
        })),
      ),
  );
}

// Legacy (pre-V2) rows kept for old embed-based cards.
function voteRows(settings, record) {
  const rows = [];
  if (settings.voting.method === 'buttons') rows.push(voteButtonsRow(settings, record));
  rows.push(statusSelectRow(settings, record));
  return rows;
}

// ── Components V2 card builders ──────────────────────────────────────────────
// Both suggestion formats (normal + threads) render as a V2 container:
// header section (author + number) / separator / body / image / separator /
// footer, plus the action rows requested for that surface.
function isV2Message(msg) {
  try {
    return !!msg?.flags?.has?.(MessageFlags.IsComponentsV2);
  } catch {
    return false;
  }
}

function suggestionBodyText(guild, settings, record) {
  const votes = record.votes?.up?.length || 0;
  return (
    renderTemplate(settings.templates[record.status] || '', {
      user: record.anonymous ? 'مجهول' : `<@${record.authorId}>`,
      number: record.id,
      content: record.content,
      server: guild.name,
      votes,
    }) || record.content
  );
}

function buildSuggestionContainer(guild, settings, record, { withSelect = false, withVoteButtons = false } = {}) {
  const method = settings.type === 'threads' ? 'reactions' : settings.voting.method;
  const body = suggestionBodyText(guild, settings, record);
  const container = new ContainerBuilder().setAccentColor(hexColor(settings.colors[record.status]));

  // header — author + suggestion number, avatar thumbnail on the side
  const header = record.anonymous
    ? `### ${STATUS_EMOJI[record.status] || ''} اقتراح #${record.id}\n**اقتراح مجهول**`
    : `### ${STATUS_EMOJI[record.status] || ''} اقتراح #${record.id}\n**${record.authorTag || 'عضو'}**`;
  const section = new SectionBuilder().addTextDisplayComponents(
    new TextDisplayBuilder().setContent(header),
  );
  const thumbUrl = record.anonymous ? null : record.avatar;
  if (thumbUrl) section.setThumbnailAccessory(new ThumbnailBuilder().setURL(thumbUrl));
  container.addSectionComponents(section);

  container.addSeparatorComponents(
    new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
  );
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(body));

  if (record.imageUrl) {
    container.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(record.imageUrl)),
    );
  }

  container.addSeparatorComponents(
    new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
  );
  const footer = [
    `${STATUS_EMOJI[record.status] || ''} الحالة: **${STATUS_AR[record.status]}**`,
    `👍 **${record.votes?.up?.length || 0}**`,
    `<t:${Math.floor(new Date(record.createdAt || Date.now()).getTime() / 1000)}:R>`,
  ].join(' • ');
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${footer} • Dorx Suggestions`));

  const rows = [];
  if (withVoteButtons && method === 'buttons') rows.push(voteButtonsRow(settings, record));
  if (withSelect) rows.push(statusSelectRow(settings, record));
  for (const row of rows) container.addActionRowComponents(row);

  return container;
}

// V2 send/edit payloads for the two card surfaces.
function publicCardPayload(guild, settings, record) {
  return {
    flags: MessageFlags.IsComponentsV2,
    components: [buildSuggestionContainer(guild, settings, record, {
      withVoteButtons: true,
    })],
  };
}

function staffCardPayload(guild, settings, record) {
  return {
    flags: MessageFlags.IsComponentsV2,
    components: [buildSuggestionContainer(guild, settings, record, {
      withSelect: true,
    })],
  };
}

// Edit any suggestion card to its newest state — V2 cards get a V2 payload,
// legacy embed cards keep the old embed shape.
async function editSuggestionCard(msg, guild, settings, record, { staff = false } = {}) {
  if (!msg) return false;
  try {
    if (isV2Message(msg)) {
      await msg.edit(staff ? staffCardPayload(guild, settings, record) : publicCardPayload(guild, settings, record));
    } else {
      await msg.edit({ embeds: [buildSuggestionEmbed(guild, settings, record)], components: voteRows(settings, record) });
    }
    return true;
  } catch (err) {
    console.error('[Suggestions] card edit failed:', err.message);
    return false;
  }
}

async function addReactions(msg, settings) {
  if (settings.type !== 'threads' && settings.voting.method !== 'reactions') return;
  for (const emoji of settings.voting.emojis.slice(0, 5)) {
    await msg.react(emoji).catch(() => {});
  }
}

// Discussion thread. In the "threads" format every suggestion opens its own
// thread where the staff (suggestion managers) and the author discuss —
// staff accept/reject with the buttons in the intro message.
async function startThread(msg, record, guild, settings) {
  try {
    const thread = await msg.startThread({
      name: `اقتراح #${record.id}`,
      autoArchiveDuration: 1440,
    });
    record.threadId = thread.id;

    if (settings.type === 'threads') {
      const mentions = [
        record.anonymous ? '' : `<@${record.authorId}>`,
        settings.permissions.management ? `<@&${settings.permissions.management}>` : '',
      ].filter(Boolean).join(' ');
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('sg:decide:approved')
          .setLabel('قبول')
          .setEmoji('✅')
          .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
          .setCustomId('sg:decide:denied')
          .setLabel('رفض')
          .setEmoji('❌')
          .setStyle(ButtonStyle.Danger),
      );
      await thread
        .send({
          content:
            `${mentions ? mentions + ' ' : ''}📋 مناقشة الاقتراح **#${record.id}** — يمكنك التحدث هنا مع فريق الاقتراحات.\n` +
            `فريق الاقتراحات يقبّل أو يرفض من الأزرار أدناه.`,
          components: [row],
        })
        .catch(() => {});
    }
  } catch {
    record.threadId = null;
  }
}

// Publish a suggestion (from a direct submission or an approved review):
// V2 public card in the suggestions channel (NO status select there) + a
// staff mirror card in the review channel carrying the ONLY status select
// + optional discussion thread per the "threads" format.
/** Last failure reason from postSuggestion — surfaced to the acting staff
 *  member so "تعذر النشر" never stays a mystery again. */
let lastPostError = null;

/** Resolve a channel that may be missing from the READY-time cache (newly
 *  created channels, channels added to settings after boot, thread sync…). */
async function resolveGuildChannel(guild, id) {
  if (!id) return null;
  const cached = guild.channels.cache.get(id);
  if (cached) return cached;
  try {
    return await guild.channels.fetch(id);
  } catch {
    return null;
  }
}

async function postSuggestion(guild, settings, data, { authorId, authorTag, avatar, content, imageUrl }) {
  lastPostError = null;
  data.counter += 1;
  const record = {
    id: data.counter,
    messageId: null,
    staffMessageId: null,
    threadId: null,
    authorId,
    authorTag,
    avatar,
    anonymous: settings.features.anonymous,
    content,
    imageUrl: imageUrl || null,
    status: 'pending',
    votes: { up: [], down: [] },
    createdAt: new Date().toISOString(),
    thresholdNotified: false,
  };

  // Cache miss on freshly created channels used to silently fail every publish.
  const channel = await resolveGuildChannel(guild, settings.channels.suggestions);
  if (!channel || !channel.isTextBased()) {
    lastPostError = settings.channels.suggestions
      ? 'قناة الاقتراحات غير موجودة أو غير متاحة للبوت'
      : 'لم يتم تحديد قناة الاقتراحات في الإعدادات';
    console.error('[Suggestions] post aborted:', lastPostError);
    return null;
  }
  const perms = channel.permissionsFor?.(guild.members.me);
  if (perms && (!perms.has('ViewChannel') || !perms.has('SendMessages'))) {
    lastPostError = 'البوت يحتاج صلاحيتي عرض القناة وإرسال الرسائل في قناة الاقتراحات';
    console.error('[Suggestions] post aborted:', lastPostError);
    return null;
  }

  const msg = await channel
    .send(publicCardPayload(guild, settings, record))
    .catch((err) => {
      lastPostError = err?.message || 'فشل إرسال الرسالة';
      console.error('[Suggestions] post failed:', err?.message);
      return null;
    });
  if (!msg) return null;

  record.messageId = msg.id;
  data.suggestions[msg.id] = record;
  data.cooldowns[authorId] = Date.now();

  // staff mirror — the only surface with the status-change select
  const reviewChannel = settings.channels.review
    ? await resolveGuildChannel(guild, settings.channels.review)
    : null;
  if (reviewChannel?.isTextBased?.()) {
    const staffMsg = await reviewChannel
      .send(staffCardPayload(guild, settings, record))
      .catch((err) => {
        console.error('[Suggestions] staff mirror failed:', err?.message);
        return null;
      });
    record.staffMessageId = staffMsg?.id || null;
  }

  const wantThread = settings.type === 'threads' || settings.features.threads;
  if (wantThread) await startThread(msg, record, guild, settings).catch(() => {});
  await addReactions(msg, settings);

  logEmbed(guild, settings, {
    title: `اقتراح جديد #${record.id}`,
    description: record.anonymous
      ? 'اقتراح مجهول جديد تم نشره'
      : `من <@${authorId}> — ${record.content.slice(0, 120)}`,
    color: settings.colors.pending,
  });

  try {
    await saveData(guild.id, data);
  } catch (err) {
    // The card is already live — a storage hiccup (quota, timeout) must not
    // turn a published suggestion into a failure reply.
    console.error('[Suggestions] save after publish failed:', err?.message);
  }
  return record;
}

// Review-card mode: park the suggestion in the review channel first —
// Components V2 card with approve/deny buttons for the suggestion staff.
function buildReviewContainer(settings, review, { resolvedTitle = null, resolvedColor = null } = {}) {
  const color = resolvedColor ?? settings.colors.pending;
  const container = new ContainerBuilder().setAccentColor(hexColor(color));
  const section = new SectionBuilder().addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `### ${resolvedTitle || '🔎 اقتراح بانتظار المراجعة'}\n**${review.authorTag || 'عضو'}**`,
    ),
  );
  if (review.avatar) section.setThumbnailAccessory(new ThumbnailBuilder().setURL(review.avatar));
  container.addSectionComponents(section);

  container.addSeparatorComponents(
    new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
  );
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(review.content.slice(0, 4000)));

  if (review.imageUrl) {
    container.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(review.imageUrl)),
    );
  }

  container.addSeparatorComponents(
    new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
  );
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `-# صاحب الاقتراح: ${review.authorTag || 'عضو'} • <t:${Math.floor(new Date(review.createdAt || Date.now()).getTime() / 1000)}:R>`,
    ),
  );
  return container;
}

function reviewActionRows(review, { resolved = false } = {}) {
  if (resolved) return [];
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`sg:review:approve:${review.reviewId}`)
        .setLabel('نشر الاقتراح')
        .setEmoji('✅')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`sg:review:deny:${review.reviewId}`)
        .setLabel('رفض')
        .setEmoji('❌')
        .setStyle(ButtonStyle.Danger),
    ),
  ];
}

async function startReview(guild, settings, data, { authorId, authorTag, avatar, content, imageUrl }) {
  const reviewId = `r${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const record = {
    reviewId,
    authorId,
    authorTag,
    avatar,
    content,
    imageUrl: imageUrl || null,
    createdAt: new Date().toISOString(),
  };
  data.reviews[reviewId] = record;

  const reviewChannel = guild.channels.cache.get(settings.channels.review);
  if (!reviewChannel || !reviewChannel.isTextBased()) {
    delete data.reviews[reviewId];
    return false;
  }

  const container = buildReviewContainer(settings, record);
  container.addActionRowComponents(...reviewActionRows(record));

  await reviewChannel
    .send({ flags: MessageFlags.IsComponentsV2, components: [container] })
    .then((msg) => {
      // remember the card id so the DASHBOARD can resolve this review too
      // (it PATCHes this message when approving/denying remotely)
      record.messageId = msg.id;
    })
    .catch((err) => {
      console.error('[Suggestions] review post failed:', err.message);
      delete data.reviews[reviewId];
      return null;
    });

  await saveData(guild.id, data);
  return true;
}

// Recolor + retitle the review card after a decision. V2 cards are rebuilt
// from the stored review content; legacy embed cards keep the old path.
function finishReview(interaction, colorHex, text, bodyContent) {
  if (isV2Message(interaction.message)) {
    const container = new ContainerBuilder().setAccentColor(hexColor(colorHex));
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ${text}`));
    if (bodyContent) {
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(String(bodyContent).slice(0, 3500)),
      );
    }
    return interaction
      .update({ flags: MessageFlags.IsComponentsV2, components: [container] })
      .catch(() => {});
  }
  const embed = EmbedBuilder.from(interaction.message.embeds[0])
    .setColor(hexColor(colorHex))
    .setTitle(text)
    .setFooter({ text: `بواسطة ${interaction.member?.displayName || interaction.user.username}` });
  return interaction
    .update({ embeds: [embed], components: [] })
    .catch(() => {});
}

// Status change pipeline: recolor + re-render BOTH cards (public + staff
// mirror), lock, DM, log
async function changeStatus(interaction, guild, settings, data, record, newStatus) {
  const oldStatus = record.status;
  if (oldStatus === newStatus) {
    return interaction.reply({ content: '⚠️ الاقتراح بهذه الحالة بالفعل.', ephemeral: true }).catch(() => {});
  }
  record.status = newStatus;

  // public card in the suggestions channel
  const channel = guild.channels.cache.get(settings.channels.suggestions);
  const msg = record.messageId && channel
    ? await channel.messages.fetch(record.messageId).catch(() => null)
    : null;
  if (msg) await editSuggestionCard(msg, guild, settings, record);

  // staff mirror card in the review channel
  const reviewChannel = settings.channels.review
    ? await guild.channels.fetch(settings.channels.review).catch(() => null)
    : null;
  const staffMsg = record.staffMessageId && reviewChannel?.isTextBased?.()
    ? await reviewChannel.messages.fetch(record.staffMessageId).catch(() => null)
    : null;
  if (staffMsg) await editSuggestionCard(staffMsg, guild, settings, record, { staff: true });

  // Auto-locks
  const thread = record.threadId
    ? await guild.channels.fetch(record.threadId).catch(() => null)
    : null;
  if (thread && thread.isThread()) {
    if (newStatus === 'approved' && settings.autoActions.lockOnApprove) {
      await thread.setLocked(true).catch(() => {});
    } else if (newStatus === 'denied' && settings.autoActions.lockOnDeny) {
      await thread.setLocked(true).catch(() => {});
    }
  }

  // DM the author
  if (settings.features.dmUpdates && settings.notifications.onStatusChange && !record.anonymous) {
    const user = await interaction.client.users.fetch(record.authorId).catch(() => null);
    if (user) {
      const text = renderTemplate(settings.templates[newStatus] || '', {
        user: `<@${record.authorId}>`,
        number: record.id,
        content: record.content,
        server: guild.name,
        votes: record.votes?.up?.length || 0,
      }).replaceAll('<@' + record.authorId + '>', user.username);
      await user.send({ content: `📬 تحديث على اقتراحك في **${guild.name}**:\n${text}` }).catch(() => {});
    }
  }

  logEmbed(guild, settings, {
    title: `تغيّر حالة الاقتراح #${record.id}`,
    description: `${STATUS_EMOJI[oldStatus]} ${STATUS_AR[oldStatus]} ← ${STATUS_EMOJI[newStatus]} **${STATUS_AR[newStatus]}**\nبواسطة <@${interaction.user.id}>`,
    color: settings.colors[newStatus],
  });

  await saveData(guild.id, data);
  return interaction.reply({
    content: `✅ تم تغيير حالة الاقتراح #${record.id} إلى **${STATUS_AR[newStatus]}**.`,
    ephemeral: true,
  }).catch(() => {});
}

async function checkVoteThreshold(guild, settings, data, record) {
  if (record.thresholdNotified) return;
  if (!settings.notifications.onVoteThreshold) return;
  const up = record.votes?.up?.length || 0;
  if (up < settings.notifications.voteThreshold) return;
  record.thresholdNotified = true;
  logEmbed(guild, settings, {
    title: `🔥 الاقتراح #${record.id} وصل حد الأصوات`,
    description: `وصل إلى **${up}** تصويت مؤيد (الحد: ${settings.notifications.voteThreshold}).`,
    color: settings.colors.approved,
  });
  await saveData(guild.id, data);
}

// ── messageCreate hook ───────────────────────────────────────────────────────
async function rejectSubmission(message, text) {
  await message.delete().catch(() => {});
  const notice = await message.channel
    .send({ content: `⛔ ${text}` })
    .catch(() => null);
  if (notice) setTimeout(() => notice.delete().catch(() => {}), 8000);
}

async function handleMessage(message) {
  if (!message.guild || message.author.bot || message.webhookId) return;
  const guild = message.guild;
  const settings = await loadSettings(guild.id);
  if (!settings || !settings.enabled) return;
  if (settings.channels.suggestions !== message.channel.id) return;

  const member = message.member;
  const content = (message.content || '').trim();

  // 1) blacklisted user
  if (settings.blacklist.users.includes(message.author.id)) {
    return rejectSubmission(message, 'أنت محظور من إرسال الاقتراحات في هذا السيرفر.');
  }

  // 2) submission permission
  if (
    settings.permissions.submission &&
    member &&
    !member.roles.cache.has(settings.permissions.submission) &&
    !isStaff(member, settings)
  ) {
    return rejectSubmission(message, 'ليس لديك صلاحية إرسال الاقتراحات — الدور مطلوب.');
  }

  // 3) content length
  if (!content) {
    return rejectSubmission(message, 'اكتب نص الاقتراح داخل الرسالة.');
  }
  if (content.length < settings.limits.minLength) {
    return rejectSubmission(message, `الاقتراح قصير جداً — الحد الأدنى ${settings.limits.minLength} حرف.`);
  }
  if (content.length > settings.limits.maxLength) {
    return rejectSubmission(message, `الاقتراح طويل جداً — الحد الأقصى ${settings.limits.maxLength} حرف.`);
  }

  // 4) blacklisted words
  const lower = content.toLowerCase();
  if (settings.blacklist.words.some((w) => lower.includes(w.toLowerCase()))) {
    return rejectSubmission(message, 'اقتراحك يحتوي كلمة محظورة.');
  }

  // 5) images
  const image = message.attachments.find((a) => a.contentType?.startsWith('image/'));
  if (message.attachments.size > 0 && !settings.features.images) {
    return rejectSubmission(message, 'إرفاق الصور معطل في نظام الاقتراحات.');
  }

  // 6) cooldown (staff bypass)
  const data = await loadData(guild.id);
  if (
    settings.limits.cooldownHours > 0 &&
    !(member && isStaff(member, settings))
  ) {
    const last = data.cooldowns[message.author.id];
    if (typeof last === 'number') {
      const waitMs = settings.limits.cooldownHours * 3600e3 - (Date.now() - last);
      if (waitMs > 0) {
        const hours = Math.floor(waitMs / 3600e3);
        const minutes = Math.ceil((waitMs % 3600e3) / 60e3);
        return rejectSubmission(
          message,
          `انتظر قبل إرسال اقتراح جديد — المتبقي ${hours > 0 ? `${hours} ساعة ` : ''}${minutes} دقيقة.`,
        );
      }
    }
  }

  const author = {
    authorId: message.author.id,
    authorTag: message.author.username || message.author.tag,
    avatar: message.author.displayAvatarURL({ size: 128 }),
    content,
    imageUrl: settings.features.images ? image?.url || null : null,
  };

  const reviewChannelResolved = settings.channels.review
    ? await resolveGuildChannel(guild, settings.channels.review)
    : null;
  const reviewing =
    settings.features.review &&
    settings.channels.review &&
    reviewChannelResolved?.isTextBased?.();

  let ok;
  if (reviewing) {
    ok = await startReview(guild, settings, data, author);
    if (ok) {
      await message.delete().catch(() => {});
      const notice = await message.channel
        .send({ content: '📨 تم إرسال اقتراحك إلى طابور المراجعة، شكراً لك!' })
        .catch(() => null);
      if (notice) setTimeout(() => notice.delete().catch(() => {}), 8000);
      return;
    }
    // review channel unreachable → fall through to direct publish
  }

  const record = await postSuggestion(guild, settings, data, author);
  if (record) {
    await message.delete().catch(() => {});
  }
}

// Resolve a suggestion record from any of its message surfaces:
// public card id, staff mirror id, or (legacy) the map key itself.
function findRecord(data, messageId) {
  const direct = data.suggestions[messageId];
  if (direct) return direct;
  for (const rec of Object.values(data.suggestions)) {
    if (rec && rec.staffMessageId === messageId) return rec;
  }
  return null;
}

// ── interactionCreate hook (customIds: sg:vote / sg:status / sg:review / sg:decide) ──
async function handleInteraction(interaction) {
  if (!interaction.inGuild()) return;
  const [ns, action, arg, arg2] = interaction.customId.split(':');
  if (ns !== 'sg') return;

  const guild = interaction.guild;
  const settings = await loadSettings(guild.id);
  if (!settings || !settings.enabled) {
    return interaction
      .reply({ content: '⚠️ نظام الاقتراحات معطل حالياً.', ephemeral: true })
      .catch(() => {});
  }
  const data = await loadData(guild.id);
  const member = interaction.member;

  // ── Voting buttons ──
  if (action === 'vote') {
    if (settings.voting.method !== 'buttons') {
      return interaction.reply({ content: '⚠️ التصويت عبر الأزرار معطل.', ephemeral: true }).catch(() => {});
    }
    if (
      settings.permissions.voting &&
      member &&
      !member.roles.cache.has(settings.permissions.voting) &&
      !isStaff(member, settings)
    ) {
      return interaction.reply({ content: '⛔ ليس لديك صلاحية التصويت.', ephemeral: true }).catch(() => {});
    }
    // The public card IS the interaction message — resolve by its id
    const record = findRecord(data, interaction.message.id);
    if (!record) {
      return interaction.reply({ content: '⚠️ لم يتم العثور على هذا الاقتراح.', ephemeral: true }).catch(() => {});
    }
    record.votes ??= { up: [], down: [] };
    const side = arg === 'up' ? 'up' : 'down';
    const other = side === 'up' ? 'down' : 'up';
    if (record.votes[side].includes(interaction.user.id)) {
      record.votes[side] = record.votes[side].filter((id) => id !== interaction.user.id);
    } else {
      record.votes[side].push(interaction.user.id);
      record.votes[other] = record.votes[other].filter((id) => id !== interaction.user.id);
    }
    await saveData(guild.id, data);
    await editSuggestionCard(interaction.message, guild, settings, record);
    await checkVoteThreshold(guild, settings, data, record);
    return;
  }

  // ── Status select (management only) ──
  if (action === 'status') {
    if (!isStaff(member, settings)) {
      return interaction
        .reply({ content: '⛔ تغيير حالة الاقتراح متاح لفريق الإدارة فقط.', ephemeral: true })
        .catch(() => {});
    }
    const newStatus = interaction.values?.[0];
    if (!STATUSES.includes(newStatus)) {
      return interaction.reply({ content: '⚠️ حالة غير معروفة.', ephemeral: true }).catch(() => {});
    }
    const record = findRecord(data, interaction.message.id);
    if (!record) {
      return interaction.reply({ content: '⚠️ لم يتم العثور على هذا الاقتراح.', ephemeral: true }).catch(() => {});
    }
    return changeStatus(interaction, guild, settings, data, record, newStatus);
  }

  // ── Accept/reject from the suggestion thread (management only, "threads" format) ──
  if (action === 'decide') {
    if (!isStaff(member, settings)) {
      return interaction
        .reply({ content: '⛔ قرارات الاقتراحات متاحة لفريق الاقتراحات فقط.', ephemeral: true })
        .catch(() => {});
    }
    const newStatus = arg;
    if (!['approved', 'denied'].includes(newStatus)) {
      return interaction.reply({ content: '⚠️ قرار غير معروف.', ephemeral: true }).catch(() => {});
    }
    const record = Object.values(data.suggestions).find((r) => r && r.threadId === interaction.channelId);
    if (!record) {
      return interaction
        .reply({ content: '⚠️ لم يتم العثور على الاقتراح المرتبط بهذا الثريد.', ephemeral: true })
        .catch(() => {});
    }
    return changeStatus(interaction, guild, settings, data, record, newStatus);
  }

  // ── Review buttons (management only) ──
  // customId shapes: sg:review:approve:<reviewId> / sg:review:deny:<reviewId>
  if (action === 'review') {
    if (!isStaff(member, settings)) {
      return interaction
        .reply({ content: '⛔ مراجعة الاقتراحات متاحة لفريق الإدارة فقط.', ephemeral: true })
        .catch(() => {});
    }
    const reviewId = arg2;
    const review = data.reviews[reviewId];
    if (!review) {
      return interaction.reply({ content: '⚠️ انتهت صلاحية بطاقة المراجعة هذه.', ephemeral: true }).catch(() => {});
    }

    if (arg === 'deny') {
      delete data.reviews[reviewId];
      await saveData(guild.id, data);
      if (settings.features.dmUpdates) {
        const user = await interaction.client.users.fetch(review.authorId).catch(() => null);
        if (user) {
          await user
            .send({ content: `📬 تم رفض اقتراحك في **${guild.name}** من قبل فريق المراجعة.` })
            .catch(() => {});
        }
      }
      logEmbed(guild, settings, {
        title: 'رفض اقتراح قيد المراجعة',
        description: `بواسطة <@${interaction.user.id}>`,
        color: settings.colors.denied,
      });
      return finishReview(interaction, settings.colors.denied, '❌ تم رفض الاقتراح', review.content);
    }

    // approve → publish
    const record = await postSuggestion(guild, settings, data, {
      authorId: review.authorId,
      authorTag: review.authorTag,
      avatar: review.avatar,
      content: review.content,
      imageUrl: review.imageUrl,
    });
    if (!record) {
      // The review is kept so the staff can fix the channel/permissions and retry.
      return interaction
        .reply({
          content: `❌ تعذر النشر — ${lastPostError || 'تحقق من قناة الاقتراحات وصلاحيات البوت.'}`,
          ephemeral: true,
        })
        .catch(() => {});
    }
    delete data.reviews[reviewId];
    await saveData(guild.id, data);
    logEmbed(guild, settings, {
      title: `قبول اقتراح من المراجعة → #${record.id}`,
      description: `بواسطة <@${interaction.user.id}>`,
      color: settings.colors.approved,
    });
    if (isV2Message(interaction.message)) {
      const container = buildReviewContainer(settings, review, {
        resolvedTitle: `✅ تم نشر الاقتراح كاقتراح #${record.id}`,
        resolvedColor: settings.colors.approved,
      });
      return interaction
        .update({ flags: MessageFlags.IsComponentsV2, components: [container] })
        .catch(() => {});
    }
    const embed = EmbedBuilder.from(interaction.message.embeds[0])
      .setColor(hexColor(settings.colors.approved))
      .setTitle(`✅ تم نشر الاقتراح كاقتراح #${record.id}`)
      .setFooter({ text: `بواسطة ${interaction.member?.displayName || interaction.user.username}` });
    return interaction.update({ embeds: [embed], components: [] }).catch(() => {});
  }
}

// ── messageReactionAdd hook (reactions voting: permission + threshold) ──────
async function handleReactionAdd(reaction, user) {
  try {
    if (user?.bot) return;
    if (!reaction.message?.guild) return;
    if (reaction.partial) await reaction.fetch().catch(() => {});
    const guild = reaction.message.guild;
    const settings = await loadSettings(guild.id);
    if (!settings || !settings.enabled) return;
    if (settings.type !== 'threads' && settings.voting.method !== 'reactions') return;
    const record = (await loadData(guild.id)).suggestions[reaction.message.id];
    if (!record) return;

    // First configured emoji counts as the positive vote
    const positive = settings.voting.emojis[0];
    if (!positive || reaction.emoji.toString() !== positive) return;

    // Voting permission on reactions — remove unauthorized votes
    if (settings.permissions.voting && user?.id) {
      const member = await guild.members.fetch(user.id).catch(() => null);
      if (member && !member.roles.cache.has(settings.permissions.voting) && !isStaff(member, settings)) {
        await reaction.users.remove(user.id).catch(() => {});
        return;
      }
    }

    if (reaction.count >= settings.notifications.voteThreshold) {
      const data = await loadData(guild.id);
      const rec = data.suggestions[reaction.message.id];
      if (rec) await checkVoteThreshold(guild, settings, data, rec);
    }
  } catch (err) {
    console.error('[Suggestions] reactionAdd error:', err.message);
  }
}

module.exports = { handleMessage, handleInteraction, handleReactionAdd };
