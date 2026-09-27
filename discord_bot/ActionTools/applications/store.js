'use strict';

/**
 * Submission + config persistence for applications.
 *
 * Submissions live in one document per guild, shaped
 * `{ [userId]: { [panelId:buttonId]: submission } }`. Keys written before the
 * buttons model were `panelId` alone; `parseSubmissionKey` resolves those to
 * `btn_legacy`, the same id the schema migration gives the synthesized button,
 * so old rows keep matching live config without a data rewrite.
 */

const { getRepos } = require('../../services/db');
const {
  mergeApplicationsConfig,
  submissionKey,
  parseSubmissionKey,
  LEGACY_BUTTON_ID,
} = require('../../../shared/config/applications-defaults');

const SUBS = 'applications_submissions';
const CONFIG = 'applications';

async function loadSubmissions(guildId) {
  const repos = getRepos();
  return (await repos.jsonDocumentRepo.getOrDefault(SUBS, guildId, {})) || {};
}

async function saveSubmissions(guildId, submissions) {
  const repos = getRepos();
  await repos.jsonDocumentRepo.save(SUBS, guildId, submissions);
}

/**
 * Reads one user's submission for a button, falling back to the legacy
 * panel-only key so a user who applied before the migration is still seen as
 * having applied.
 */
function readSubmission(submissions, userId, panelId, buttonId) {
  const byKey = submissions?.[userId];
  if (!byKey) return null;
  const exact = byKey[submissionKey(panelId, buttonId)];
  if (exact) return exact;
  if (buttonId === LEGACY_BUTTON_ID && byKey[panelId]) return byKey[panelId];
  return null;
}

/** Every submission for a button, newest first, as `{ userId, sub }` pairs. */
function submissionsForButton(submissions, panelId, buttonId) {
  const out = [];
  for (const [userId, byKey] of Object.entries(submissions || {})) {
    if (!byKey || typeof byKey !== 'object') continue;
    for (const [key, sub] of Object.entries(byKey)) {
      if (!sub || typeof sub !== 'object') continue;
      const parsed = parseSubmissionKey(key);
      if (parsed.panelId !== panelId || parsed.buttonId !== buttonId) continue;
      out.push({ userId, key, sub });
    }
  }
  return out.sort((a, b) => (b.sub.timestamp || 0) - (a.sub.timestamp || 0));
}

/**
 * Read-modify-write of one submission. The mutator receives the current record
 * (or `null`) and returns the replacement; returning `null` leaves it untouched.
 * Re-reads the document first so two staff clicking Accept and Deny at nearly
 * the same moment do not clobber each other's whole guild document.
 */
async function updateSubmission(guildId, userId, panelId, buttonId, mutate) {
  const submissions = await loadSubmissions(guildId);
  const byKey = submissions[userId] || {};
  const key = submissionKey(panelId, buttonId);
  // Legacy rows keep their old key rather than being duplicated under the new one.
  const effectiveKey = byKey[key] === undefined && buttonId === LEGACY_BUTTON_ID && byKey[panelId]
    ? panelId
    : key;

  const next = mutate(byKey[effectiveKey] || null);
  if (!next) return null;

  byKey[effectiveKey] = next;
  submissions[userId] = byKey;
  await saveSubmissions(guildId, submissions);
  return next;
}

/**
 * Removes one submission entirely. Used to roll back the `pending` record a
 * submit writes before its review post is sent — if that send fails and the
 * record stayed, the applicant would be permanently blocked by maxPending
 * while nothing ever reached the reviewers.
 */
async function clearSubmission(guildId, userId, panelId, buttonId) {
  const submissions = await loadSubmissions(guildId);
  const byKey = submissions[userId];
  if (!byKey) return;

  delete byKey[submissionKey(panelId, buttonId)];
  if (!Object.keys(byKey).length) delete submissions[userId];
  await saveSubmissions(guildId, submissions);
}

/**
 * Appends a user to a button's block list, in the STORED document rather than
 * the merged one — writing back a merged config would persist every default the
 * normalizer filled in, quietly turning derived values into stored ones.
 */
async function blockUserOnButton(guildId, panelId, buttonId, userId) {
  const repos = getRepos();
  const stored = (await repos.jsonDocumentRepo.getOrDefault(CONFIG, guildId, {})) || {};
  const panels = Array.isArray(stored.panels) ? stored.panels : [];
  const panel = panels.find((p) => p?.id === panelId);
  if (!panel) return false;

  // A panel that predates the buttons model has no `buttons` array; the block
  // belongs on the panel itself so the migration carries it onto btn_legacy.
  const target = Array.isArray(panel.buttons)
    ? panel.buttons.find((b) => b?.id === buttonId)
    : panel;
  if (!target) return false;

  if (!Array.isArray(target.blockedUsers)) target.blockedUsers = [];
  if (!target.blockedUsers.includes(userId)) target.blockedUsers.push(userId);

  await repos.jsonDocumentRepo.save(CONFIG, guildId, stored);
  return true;
}

/**
 * Every guild that has an applications document, with its merged config —
 * the sweeper's work list. One namespace read rather than N per-guild reads.
 */
async function loadAllConfigs() {
  const repos = getRepos();
  const byGuild = (await repos.jsonDocumentRepo.getByNamespace(CONFIG)) || {};
  return Object.entries(byGuild).map(([guildId, stored]) => ({
    guildId,
    config: mergeApplicationsConfig(stored),
  }));
}

async function loadConfig(guildId) {
  const repos = getRepos();
  const stored = await repos.jsonDocumentRepo.getOrDefault(CONFIG, guildId, {});
  return mergeApplicationsConfig(stored);
}

module.exports = {
  loadSubmissions,
  saveSubmissions,
  readSubmission,
  submissionsForButton,
  updateSubmission,
  clearSubmission,
  blockUserOnButton,
  loadAllConfigs,
  loadConfig,
  submissionKey,
  parseSubmissionKey,
};
