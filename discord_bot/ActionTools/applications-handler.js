'use strict';

/**
 * Applications runtime.
 *
 * Model: one panel = one Discord message + N buttons. Every applicant-facing
 * setting (questions, eligibility, review routing, workflow actions, DMs) lives
 * on the BUTTON. Panels stored under the pre-buttons schema are migrated on read
 * by `mergeApplicationsConfig` into a single button with the fixed id
 * `btn_legacy`, which is also what the legacy-customId branch resolves to — so a
 * panel posted to Discord months ago still works against the new config.
 *
 * Rendering lives in `applications/render.js`, the workflow engine in
 * `applications/actions.js`, persistence in `applications/store.js`, and the
 * customId codec in `applications/ids.js`.
 */

const {
  ActionRowBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionFlagsBits,
  MessageFlags,
} = require('discord.js');
const { getRepos } = require('../services/db');
const {
  mergeApplicationsConfig,
  MAX_QUESTIONS_PER_BUTTON,
} = require('../../shared/config/applications-defaults');
const { dispatchLog } = require('../logs/dispatcher');
const { buildCustomId, parseCustomId, isApplicationsId } = require('./applications/ids');
const {
  buildPanelMessage,
  buildReviewContainers,
  buildDecisionContainer,
  countVotes,
  sendDmMessage,
} = require('./applications/render');
const { runActions } = require('./applications/actions');
const {
  loadSubmissions,
  readSubmission,
  updateSubmission,
  clearSubmission,
  blockUserOnButton,
  submissionKey,
} = require('./applications/store');

const configCache = new Map();

async function getGuildConfig(guildId) {
  if (configCache.has(guildId)) return configCache.get(guildId);
  try {
    const repos = getRepos();
    const stored = await repos.jsonDocumentRepo.getOrDefault('applications', guildId, {});
    const config = mergeApplicationsConfig(stored);
    configCache.set(guildId, config);
    return config;
  } catch (err) {
    console.error(`[Applications] Error loading config for guild ${guildId}:`, err.message);
    return mergeApplicationsConfig({});
  }
}

function invalidateApplicationsCache(guildId) {
  configCache.delete(guildId);
  console.log(`[Applications] Cache invalidated for guild: ${guildId}`);
}

const t = (locale, ar, en) => (locale === 'ar' ? ar : en);

/** Resolves `{panel, button}` from a decoded customId, or null with a reply sent. */
async function resolveTarget(interaction, parsed) {
  const config = await getGuildConfig(interaction.guildId);
  const panel = config.panels.find((p) => p.id === parsed.panelId);
  if (!panel) return null;
  const button = panel.buttons.find((b) => b.id === parsed.buttonId) || panel.buttons[0] || null;
  if (!button) return null;
  return { config, panel, button };
}

/** Placeholder values every DM / action message can use. */
function placeholderVars({ guild, panel, button, applicantId, managerId, reason }) {
  return {
    user: `<@${applicantId}>`,
    server: guild.name,
    panel: panel.name,
    button: button.label,
    manager: managerId ? `<@${managerId}>` : '',
    reason: reason || '',
  };
}

// ── Panel dispatch ──────────────────────────────────────────────────────────

/**
 * Posts (or re-posts) a panel. When the panel already has a `messageId` the
 * existing message is edited in place, so re-sending after an edit does not
 * leave a trail of dead panels in the channel.
 */
async function sendApplicationPanel(client, guildId, panel) {
  const guild = client.guilds.cache.get(guildId) || (await client.guilds.fetch(guildId).catch(() => null));
  if (!guild) throw new Error('Guild not found');

  const channel =
    guild.channels.cache.get(panel.channelId) ||
    (await guild.channels.fetch(panel.channelId).catch(() => null));
  if (!channel) throw new Error('Target channel not found in guild');

  const enabled = (panel.buttons || []).filter((b) => b && b.enabled !== false);
  if (!enabled.length) throw new Error('This panel has no enabled buttons');

  const payload = buildPanelMessage(panel, { server: guild.name, panel: panel.name });

  if (panel.messageId) {
    const existing = await channel.messages.fetch(panel.messageId).catch(() => null);
    if (existing) {
      await existing.edit(payload);
      return { messageId: existing.id, edited: true };
    }
  }

  const sent = await channel.send(payload);
  await persistMessageId(guildId, panel.id, sent.id);
  return { messageId: sent.id, edited: false };
}

/** Stores the posted message id on the STORED panel (not the merged one). */
async function persistMessageId(guildId, panelId, messageId) {
  try {
    const repos = getRepos();
    const stored = (await repos.jsonDocumentRepo.getOrDefault('applications', guildId, {})) || {};
    const panel = Array.isArray(stored.panels) ? stored.panels.find((p) => p?.id === panelId) : null;
    if (!panel) return;
    panel.messageId = messageId;
    await repos.jsonDocumentRepo.save('applications', guildId, stored);
    invalidateApplicationsCache(guildId);
  } catch (err) {
    console.error('[Applications] Failed to persist panel messageId:', err.message);
  }
}

// ── Interaction entry point ─────────────────────────────────────────────────

async function execute(interaction) {
  const { guild, customId } = interaction;
  if (!guild || !customId) return;

  const parsed = parseCustomId(customId);
  if (!parsed) return;

  const locale = guild.preferredLocale === 'ar' ? 'ar' : 'en';
  const target = await resolveTarget(interaction, parsed);
  if (!target) {
    return interaction.reply({
      content: t(locale, '❌ لم يتم العثور على إعدادات هذا التقديم.', '❌ This application no longer exists.'),
      ephemeral: true,
    });
  }

  const ctx = { ...target, parsed, locale };

  switch (parsed.action) {
    case 'apply':
      return handleApply(interaction, ctx);
    case 'modal':
      return handleModalSubmit(interaction, ctx);
    case 'accept':
    case 'deny':
      return handleDecision(interaction, ctx, parsed.action === 'accept');
    case 'reason':
      return handleReasonPrompt(interaction, ctx);
    case 'rmodal':
      return handleDecision(interaction, ctx, false, interaction.fields.getTextInputValue('reason_text'));
    case 'block':
      return handleBlock(interaction, ctx);
    case 'vote':
      return handleVote(interaction, ctx);
    default:
      return;
  }
}

// ── 1. Apply → eligibility → modal ──────────────────────────────────────────

async function handleApply(interaction, { panel, button, locale }) {
  const { guildId, user, member } = interaction;
  const deny = (ar, en) => interaction.reply({ content: t(locale, ar, en), ephemeral: true });

  if (button.enabled === false) {
    return deny('❌ هذا التقديم مغلق حالياً.', '❌ This application is currently closed.');
  }

  if (button.ignoredRoles?.length && member.roles.cache.some((r) => button.ignoredRoles.includes(r.id))) {
    return deny(
      '❌ غير مسموح لك بالتقديم بسبب امتلاكك لرتبة مستثناة.',
      '❌ You are not allowed to apply due to having an ignored role.',
    );
  }

  if (button.requiredRoles?.length && !member.roles.cache.some((r) => button.requiredRoles.includes(r.id))) {
    return deny(
      '❌ لا تملك الرتبة المطلوبة لكي تتمكن من التقديم.',
      '❌ You do not have the required role to apply.',
    );
  }

  if (button.blockedUsers?.includes(user.id)) {
    return deny(
      '🚫 تم حظرك من تقديم الطلبات في هذا القسم.',
      '🚫 You have been blocked from applying in this section.',
    );
  }

  const submissions = await loadSubmissions(guildId);
  const state = readSubmission(submissions, user.id, panel.id, button.id);

  if (state) {
    // maxPending 0 means unlimited concurrent submissions; anything else means
    // one pending submission at a time, which is what the dashboard's copy says.
    // A pending row WITHOUT a reviewMessageId is an orphan — the review post
    // never landed (bot permissions, deleted channel, the old content+V2 bug),
    // so blocking on it forever would wall the applicant out permanently. After
    // a short grace window (guards against two simultaneous submits) the stale
    // row is treated as retryable; the next submit overwrites it.
    const orphanPending =
      state.status === 'pending' &&
      !state.reviewMessageId &&
      Date.now() - (state.timestamp || 0) > 10 * 60 * 1000;
    if (
      state.status === 'pending' &&
      !orphanPending &&
      (button.maxPending ?? 1) > 0
    ) {
      return deny(
        '⏳ لديك طلب قيد المراجعة بالفعل لهذا القسم.',
        '⏳ You already have a pending application for this section.',
      );
    }
    if (state.status === 'accepted' && button.blockAfterAccept) {
      return deny(
        '✅ تم قبول طلبك سابقاً، ولا يمكنك إعادة التقديم.',
        '✅ Your application was already accepted, and re-applying is disabled.',
      );
    }
    if (state.status === 'rejected' && button.blockAfterReject) {
      return deny(
        '❌ تم رفض طلبك سابقاً، ولا يُسمح لك بإعادة التقديم.',
        '❌ Your application was denied, and re-applying is disabled.',
      );
    }

    const cooldown = button.cooldownMs || 0;
    if (cooldown > 0 && state.timestamp) {
      const readyAt = state.timestamp + cooldown;
      if (Date.now() < readyAt) {
        const stamp = `<t:${Math.floor(readyAt / 1000)}:R>`;
        return deny(
          `⏳ يمكنك إعادة التقديم ${stamp}.`,
          `⏳ You can apply again ${stamp}.`,
        );
      }
    }
  }

  if (!button.questions?.length) {
    return deny('❌ لا توجد أسئلة مضافة لهذا التقديم.', '❌ This application has no questions configured.');
  }

  const modal = new ModalBuilder()
    .setCustomId(buildCustomId('modal', panel.id, button.id))
    .setTitle((button.label || panel.name || 'Application').slice(0, 45));

  // Discord allows at most 5 text inputs per modal; the schema caps questions
  // at the same number, so this slice is belt-and-braces.
  modal.addComponents(
    button.questions.slice(0, MAX_QUESTIONS_PER_BUTTON).map((q) =>
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId(`q_${q.id}`)
          .setLabel((q.text || 'Question').slice(0, 45))
          .setStyle(q.type === 'long' ? TextInputStyle.Paragraph : TextInputStyle.Short)
          .setRequired(!!q.required),
      ),
    ),
  );

  await interaction.showModal(modal);
}

// ── 2. Modal submit → store → review post → onSubmit actions ────────────────

async function handleModalSubmit(interaction, { panel, button, locale }) {
  const { guild, guildId, user } = interaction;

  const reviewChannelId = button.reviewChannelId;
  const reviewChannel = reviewChannelId
    ? guild.channels.cache.get(reviewChannelId) || (await guild.channels.fetch(reviewChannelId).catch(() => null))
    : null;

  if (!reviewChannel || typeof reviewChannel.send !== 'function') {
    return interaction.reply({
      content: t(
        locale,
        '❌ قناة مراجعة التقديمات غير صالحة أو لم يتم تحديدها من قبل الإدارة.',
        '❌ The review channel is missing or invalid. Ask an admin to configure it.',
      ),
      ephemeral: true,
    });
  }

  // Fail BEFORE writing the pending record when the bot simply cannot speak in
  // the review channel — the applicant gets a real answer instead of an eternal
  // "thinking" state followed by a stuck submission.
  const me = guild.members.me;
  if (
    me &&
    !reviewChannel
      .permissionsFor(me)
      .has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])
  ) {
    return interaction.reply({
      content: t(
        locale,
        '❌ البوت لا يملك صلاحية الإرسال في قناة المراجعة. اطلب من الإدارة منحه صلاحية العرض والإرسال هناك.',
        '❌ The bot cannot send messages in the review channel. Ask an admin to grant it View & Send permissions there.',
      ),
      ephemeral: true,
    });
  }

  const answers = button.questions.slice(0, MAX_QUESTIONS_PER_BUTTON).map((q) => {
    let val = '';
    try {
      val = interaction.fields.getTextInputValue(`q_${q.id}`);
    } catch {
      /* an optional field left blank */
    }
    return { question: q.text, answer: val || t(locale, 'لا يوجد', 'None') };
  });

  await interaction.deferReply({ ephemeral: true });

  // Snapshot the previous record so a failed send can roll the store back —
  // the pending row must only survive if the review post actually landed,
  // or maxPending walls the applicant out with nothing ever delivered.
  const previous = readSubmission(await loadSubmissions(guildId), user.id, panel.id, button.id);

  try {
    // Identity + names are denormalized onto the record so the dashboard's
    // Submissions tab renders a row without an extra Discord API lookup.
    await updateSubmission(guildId, user.id, panel.id, button.id, () => ({
      status: 'pending',
      timestamp: Date.now(),
      username: user.tag || user.username,
      displayName: interaction.member?.displayName || user.username,
      avatar: user.avatar || null,
      panelName: panel.name,
      buttonLabel: button.label,
      answers,
      votes: {},
    }));

    // Reviewer pings travel INSIDE the container. Discord rejects any payload
    // that mixes `content` with IS_COMPONENTS_V2 (400 Invalid Form Body), and
    // that rejection used to kill every submission with reviewer roles set.
    const containers = buildReviewContainers({
      panel,
      button,
      applicant: user,
      member: interaction.member,
      answers,
      locale,
      dashboardUrl: dashboardSubmissionsUrl(guildId),
      votes: {},
      mentions: Array.isArray(button.reviewerRoles) ? button.reviewerRoles : [],
    });

    const reviewMessage = await reviewChannel.send({
      components: containers,
      flags: MessageFlags.IsComponentsV2,
      ...(button.reviewerRoles?.length
        ? { allowedMentions: { roles: button.reviewerRoles } }
        : {}),
    });

    if (button.addThread && typeof reviewMessage.startThread === 'function') {
      await reviewMessage
        .startThread({
          name: `${user.username} — ${button.label || panel.name}`.slice(0, 90),
          autoArchiveDuration: 1440,
        })
        .catch(() => {
          /* thread creation needs a permission the bot may not have here */
        });
    }

    await updateSubmission(guildId, user.id, panel.id, button.id, (sub) =>
      sub ? { ...sub, reviewChannelId: reviewChannel.id, reviewMessageId: reviewMessage.id } : null,
    );

    const vars = placeholderVars({ guild, panel, button, applicantId: user.id });
    await sendDmMessage(user, button.dmOnSubmit, vars);

    await runActions(
      {
        guild,
        member: interaction.member,
        user,
        panel,
        button,
        stage: 'submit',
        vars,
        blockUser: (id) => blockUserOnButton(guildId, panel.id, button.id, id).then(() => invalidateApplicationsCache(guildId)),
      },
      button.onSubmit,
    );

    await interaction.editReply({
      content: t(
        locale,
        '✅ تم إرسال طلبك بنجاح! سيتم مراجعته من قبل الإدارة وسوف تتلقى رسالة خاصة بالقرار قريباً.',
        '✅ Your application has been submitted. Staff will review it and you will receive a DM with the decision.',
      ),
    });
  } catch (err) {
    console.error('[Applications] Review post failed:', err.message);

    // Roll the store back: restore the previous record, or drop the orphan
    // entirely so the applicant can simply retry.
    try {
      if (previous) {
        await updateSubmission(guildId, user.id, panel.id, button.id, () => previous);
      } else {
        await clearSubmission(guildId, user.id, panel.id, button.id);
      }
    } catch (rollbackErr) {
      console.error('[Applications] Rollback failed:', rollbackErr.message);
    }

    // The interaction is already deferred here, so `reply` would throw and the
    // error would vanish — editReply is what actually reaches the applicant.
    await interaction.editReply({
      content: t(
        locale,
        '❌ تعذر إرسال التقديم إلى قناة المراجعة. حاول مرة أخرى، وإذا استمرت المشكلة فأبلغ الإدارة.',
        '❌ Could not deliver your application to the review channel. Please try again, or contact an admin if it persists.',
      ),
    }).catch(() => {});
  }
}

// ── 3. Staff decisions ──────────────────────────────────────────────────────

/** Administrator, or a member holding one of the button's reviewer roles. */
function isReviewer(member, button) {
  if (member.permissions.has(PermissionFlagsBits.Administrator)) return true;
  const roles = button.reviewerRoles || [];
  return roles.length > 0 && member.roles.cache.some((r) => roles.includes(r.id));
}

async function handleReasonPrompt(interaction, { panel, button, parsed, locale }) {
  if (!isReviewer(interaction.member, button)) {
    return interaction.reply({
      content: t(locale, '❌ ليس لديك صلاحية اتخاذ قرار بشأن هذا التقديم.', '❌ You cannot decide on this application.'),
      ephemeral: true,
    });
  }

  const modal = new ModalBuilder()
    .setCustomId(buildCustomId('rmodal', panel.id, button.id, parsed.applicantId))
    .setTitle(t(locale, 'سبب الرفض', 'Denial reason'));

  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('reason_text')
        .setLabel(t(locale, 'اكتب سبب الرفض هنا', 'Enter the denial reason'))
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true),
    ),
  );

  await interaction.showModal(modal);
}

/**
 * Every side effect of a decision, with no `interaction` in sight: claim the
 * record, DM the applicant, run the stage's workflow actions, write the audit
 * log. The manual buttons, the reason modal, the voting threshold and the
 * auto-deny sweeper all call this, so their behaviour cannot drift apart.
 *
 * Returns `false` when the submission was no longer pending — the caller decides
 * whether that deserves a message.
 */
async function applyDecision({
  client,
  guild,
  panel,
  button,
  applicantId,
  accepted,
  decision,
  reason,
  deciderId,
}) {
  const guildId = guild.id;
  const discordClient = client || guild?.client;
  const isAccepted =
    accepted === true ||
    accepted === 'true' ||
    decision === 'approved' ||
    decision === 'accept' ||
    decision === 'accepted';

  // Claim in the DB FIRST. Two staff clicking at once then means the second one
  // is a no-op rather than a second round of roles and DMs.
  let claimed = false;
  await updateSubmission(guildId, applicantId, panel.id, button.id, (sub) => {
    if (!sub || sub.status !== 'pending') return null;
    claimed = true;
    return {
      ...sub,
      status: isAccepted ? 'accepted' : 'rejected',
      decidedAt: Date.now(),
      decidedBy: deciderId || null,
      ...(reason ? { reason } : {}),
    };
  });
  if (!claimed) return false;

  const applicantUser =
    discordClient?.users?.cache?.get(applicantId) ||
    (await discordClient?.users?.fetch(applicantId).catch(() => null));
  const applicantMember =
    guild.members?.cache?.get(applicantId) ||
    (await guild.members?.fetch(applicantId).catch(() => null));

  const vars = placeholderVars({ guild, panel, button, applicantId, managerId: deciderId, reason });

  if (applicantUser) {
    await sendDmMessage(applicantUser, isAccepted ? button.dmOnAccept : button.dmOnDeny, vars);
  }

  const actionResults = await runActions(
    {
      guild,
      member: applicantMember,
      user: applicantUser,
      applicantId,
      panel,
      button,
      stage: isAccepted ? 'accept' : 'deny',
      vars,
      blockUser: (id) =>
        blockUserOnButton(guildId, panel.id, button.id, id).then(() => invalidateApplicationsCache(guildId)),
    },
    isAccepted ? button.onAccept : button.onDeny,
  );

  try {
    dispatchLog({
      guild,
      category: 'server',
      event: 'applicationLog',
      client: discordClient,
      payload: {
        title: `${isAccepted ? '✅ Accepted' : '❌ Denied'} application: ${panel.name} / ${button.label}`,
        description:
          `**Reviewer:** ${deciderId ? `<@${deciderId}>` : 'Automatic'}\n**Applicant:** <@${applicantId}>` +
          (reason ? `\n**Reason:** ${reason}` : ''),
        color: isAccepted ? 0x57f287 : 0xed4245,
      },
    });
  } catch (err) {
    console.error('dispatchLog error:', err.message);
  }

  return {
    success: true,
    claimed: true,
    accepted: isAccepted,
    actionResults,
    roleError: actionResults?.errors?.length ? actionResults.errors.join(' | ') : null,
  };
}

/** Interaction wrapper around `applyDecision`: permissions in, message edit out. */
async function handleDecision(interaction, ctx, accepted, reason, options = {}) {
  const { panel, button, parsed, locale } = ctx;
  const { guild, client, user: actor } = interaction;
  const applicantId = parsed.applicantId;
  if (!applicantId) return;

  if (!options.skipPermissionCheck && !isReviewer(interaction.member, button)) {
    return interaction.reply({
      content: t(locale, '❌ ليس لديك صلاحية اتخاذ قرار بشأن هذا التقديم.', '❌ You cannot decide on this application.'),
      ephemeral: true,
    });
  }

  if (!interaction.deferred && !interaction.replied) await interaction.deferUpdate();

  const decided = await applyDecision({
    client,
    guild,
    panel,
    button,
    applicantId,
    accepted,
    reason,
    deciderId: actor.id,
  });

  if (!decided) {
    return interaction
      .followUp({
        content: t(locale, 'ℹ️ تم اتخاذ قرار بشأن هذا التقديم بالفعل.', 'ℹ️ This application was already decided.'),
        ephemeral: true,
      })
      .catch(() => {});
  }

  const container = buildDecisionContainer(interaction.message, {
    accepted,
    deciderId: actor.id,
    reason,
    locale,
  });
  try {
    await interaction.editReply({ components: [container], flags: MessageFlags.IsComponentsV2 });
  } catch (editErr) {
    // If Discord rejected flags or legacy fields during edit, retry with components only
    await interaction.editReply({ components: [container] }).catch(() => {});
  }

  if (decided.roleError) {
    await interaction
      .followUp({
        content: t(
          locale,
          `⚠️ تم تسجيل القرار، لكن حدث تنبيه أثناء تطبيق الإجراءات:\n\`${decided.roleError}\``,
          `⚠️ Decision recorded, but an issue occurred while applying actions:\n\`${decided.roleError}\``,
        ),
        ephemeral: true,
      })
      .catch(() => {});
  }
}

async function handleBlock(interaction, { panel, button, parsed, locale }) {
  const { guildId } = interaction;
  if (!isReviewer(interaction.member, button)) {
    return interaction.reply({
      content: t(locale, '❌ ليس لديك صلاحية اتخاذ قرار بشأن هذا التقديم.', '❌ You cannot decide on this application.'),
      ephemeral: true,
    });
  }

  const ok = await blockUserOnButton(guildId, panel.id, button.id, parsed.applicantId);
  invalidateApplicationsCache(guildId);

  return interaction.reply({
    content: ok
      ? t(locale, `🚫 تم حظر <@${parsed.applicantId}> من التقديم.`, `🚫 Blocked <@${parsed.applicantId}> from applying.`)
      : t(locale, '❌ تعذر حفظ الحظر.', '❌ Could not save the block.'),
    ephemeral: true,
  });
}

// ── 4. Staff voting ─────────────────────────────────────────────────────────

/**
 * Records one reviewer's vote and re-renders the tally. Reaching
 * `requiredVotes` on either side runs the same decision path a manual button
 * does — including the pending-status claim, so a vote landing at the same
 * moment as a manual click cannot double-apply.
 */
async function handleVote(interaction, ctx) {
  const { panel, button, parsed, locale } = ctx;
  const { guildId, user: voter } = interaction;

  if (!button.voting?.enabled) {
    return interaction.reply({
      content: t(locale, '❌ التصويت غير مفعل لهذا التقديم.', '❌ Voting is not enabled for this application.'),
      ephemeral: true,
    });
  }

  const allowed =
    interaction.member.permissions.has(PermissionFlagsBits.Administrator) ||
    (button.voting.voterRoles?.length
      ? interaction.member.roles.cache.some((r) => button.voting.voterRoles.includes(r.id))
      : isReviewer(interaction.member, button));

  if (!allowed) {
    return interaction.reply({
      content: t(locale, '❌ ليس لديك صلاحية التصويت على هذا التقديم.', '❌ You cannot vote on this application.'),
      ephemeral: true,
    });
  }

  const choice = parsed.extra === 'down' ? 'down' : 'up';
  let votes = {};
  let stillPending = false;

  await updateSubmission(guildId, parsed.applicantId, panel.id, button.id, (sub) => {
    if (!sub || sub.status !== 'pending') return null;
    stillPending = true;
    const next = { ...(sub.votes || {}) };
    // Clicking your current vote again withdraws it.
    if (next[voter.id] === choice) delete next[voter.id];
    else next[voter.id] = choice;
    votes = next;
    return { ...sub, votes: next };
  });

  if (!stillPending) {
    return interaction.reply({
      content: t(locale, 'ℹ️ تم اتخاذ قرار بشأن هذا التقديم بالفعل.', 'ℹ️ This application was already decided.'),
      ephemeral: true,
    });
  }

  const tally = countVotes(votes);
  const required = Math.max(1, button.voting.requiredVotes || 3);

  if (tally.up >= required || tally.down >= required) {
    return handleDecision(interaction, ctx, tally.up >= required, undefined, {
      skipPermissionCheck: true,
    });
  }

  // Below threshold: refresh the counts on the buttons without touching the text.
  await interaction.deferUpdate();
  const applicant =
    interaction.client.users.cache.get(parsed.applicantId) ||
    (await interaction.client.users.fetch(parsed.applicantId).catch(() => null));
  const submissions = await loadSubmissions(guildId);
  const sub = readSubmission(submissions, parsed.applicantId, panel.id, button.id);

  if (!applicant || !sub) return;

  const containers = buildReviewContainers({
    panel,
    button,
    applicant,
    member: null,
    answers: sub.answers || [],
    locale,
    dashboardUrl: dashboardSubmissionsUrl(guildId),
    votes,
    mentions: Array.isArray(button.reviewerRoles) ? button.reviewerRoles : [],
  });
  try {
    await interaction.editReply({ components: containers, flags: MessageFlags.IsComponentsV2 });
  } catch (editErr) {
    await interaction.editReply({ components: containers }).catch(() => {});
  }
}

/** Deep link to the guild's Submissions tab, used by `overflow: "compact"`. */
function dashboardSubmissionsUrl(guildId) {
  const base = process.env.DASHBOARD_URL || process.env.PUBLIC_URL || '';
  return base ? `${base.replace(/\/$/, '')}/server/${guildId}/applications?tab=submissions` : '';
}

module.exports = {
  invalidateApplicationsCache,
  sendApplicationPanel,
  execute,
  isApplicationsId,
  // used by the auto-deny sweeper, which has no interaction to work from
  applyDecision,
  getGuildConfig,
  submissionKey,
};
