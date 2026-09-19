'use strict';
// ─── Bot · lib/error-notes.js ────────────────────────────────────────────────
// Discord-facing error notes in the terse "error code + docs link" style:
//
//     505 no have credits
//     See that on the documents page.
//     -# For more details, please visit the page [Expired balance](docs link)
//
// Every error code documented on the dashboard's /docs/errors page with a
// matching anchor (#err-<code>) so the link lands on the right explanation.

const { docsUrl } = require('./links');

/**
 * Build a compact error note. Falls back gracefully (no footer) when the
 * dashboard URL can't be resolved from the environment.
 */
function errorNote(code, docsAnchor, docsTitle) {
  let out = `${code}\nSee that on the documents page.`;
  const link = docsUrl(`errors#${docsAnchor}`);
  if (link) out += `\n-# For more details, please visit the page [${docsTitle}](${link})`;
  return out;
}

/** 505 — the server's AI credit balance ran out. */
function aiCreditsExhaustedMessage() {
  return errorNote('505 no have credits', 'err-505', 'Expired balance');
}

module.exports = { errorNote, aiCreditsExhaustedMessage };
