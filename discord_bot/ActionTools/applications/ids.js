'use strict';

/**
 * Applications customId codec.
 *
 * Ids are `|`-delimited, NOT `_`-delimited: panel ids look like `panel_ab12cd`
 * and button ids like `btn_ef34gh`, so the old `lastIndexOf('_')` split was
 * already ambiguous and breaks outright once a buttonId joins the string.
 *
 *   app|apply |<panelId>|<buttonId>
 *   app|modal |<panelId>|<buttonId>
 *   app|accept|<panelId>|<buttonId>|<applicantId>
 *   app|deny  |<panelId>|<buttonId>|<applicantId>
 *   app|reason|<panelId>|<buttonId>|<applicantId>
 *   app|rmodal|<panelId>|<buttonId>|<applicantId>
 *   app|block |<panelId>|<buttonId>|<applicantId>
 *   app|vote  |<panelId>|<buttonId>|<applicantId>|<up|down>
 *
 * Worst case is ~75 chars, inside Discord's 100-char customId budget.
 *
 * Panels posted before this scheme carry `app_apply_<panelId>` and friends.
 * `parseCustomId` still decodes those, resolving them to LEGACY_BUTTON_ID —
 * which is exactly the id the schema migration gives the synthesized button, so
 * a message posted months ago keeps working against the new config.
 */

const { LEGACY_BUTTON_ID } = require('../../../shared/config/applications-defaults');

const SEP = '|';
const PREFIX = 'app';

/** Legacy prefix → action. Order matters: `app_reason_modal_` before `app_reason_`. */
const LEGACY_PREFIXES = [
  ['app_reason_modal_', 'rmodal'],
  ['app_apply_', 'apply'],
  ['app_modal_', 'modal'],
  ['app_accept_', 'accept'],
  ['app_reject_', 'deny'],
  ['app_reason_', 'reason'],
  ['app_block_', 'block'],
];

/** Actions whose legacy form carried a trailing `_<applicantId>`. */
const LEGACY_WITH_APPLICANT = new Set(['accept', 'deny', 'reason', 'rmodal', 'block']);

function buildCustomId(action, panelId, buttonId, applicantId, extra) {
  const parts = [PREFIX, action, panelId, buttonId];
  if (applicantId) parts.push(applicantId);
  if (extra) parts.push(extra);
  return parts.join(SEP);
}

/**
 * Decodes any applications customId, current or legacy.
 * Returns `null` when the id does not belong to this system.
 */
function parseCustomId(customId) {
  if (typeof customId !== 'string' || !customId.startsWith('app')) return null;

  if (customId.startsWith(`${PREFIX}${SEP}`)) {
    const [, action, panelId, buttonId, applicantId, extra] = customId.split(SEP);
    if (!action || !panelId) return null;
    return {
      action,
      panelId,
      buttonId: buttonId || LEGACY_BUTTON_ID,
      applicantId: applicantId || null,
      extra: extra || null,
      legacy: false,
    };
  }

  const hit = LEGACY_PREFIXES.find((p) => customId.startsWith(p[0]));
  if (!hit) return null;
  const [prefix, action] = hit;
  const rest = customId.slice(prefix.length);

  if (!LEGACY_WITH_APPLICANT.has(action)) {
    return { action, panelId: rest, buttonId: LEGACY_BUTTON_ID, applicantId: null, extra: null, legacy: true };
  }

  // Legacy ids ended with `_<applicantId>`; the applicant id is a numeric
  // snowflake, so the LAST underscore is the right split even though the panel
  // id contains underscores of its own.
  const i = rest.lastIndexOf('_');
  if (i === -1) return null;
  return {
    action,
    panelId: rest.slice(0, i),
    buttonId: LEGACY_BUTTON_ID,
    applicantId: rest.slice(i + 1),
    extra: null,
    legacy: true,
  };
}

/** True for any customId this system owns — used by the interaction router. */
const isApplicationsId = (customId) => parseCustomId(customId) !== null;

module.exports = { buildCustomId, parseCustomId, isApplicationsId, LEGACY_BUTTON_ID };
