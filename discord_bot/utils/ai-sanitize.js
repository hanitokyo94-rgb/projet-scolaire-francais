'use strict';
// ─── Bot · utils/ai-sanitize.js ──────────────────────────────────────────────
// Structural safety net applied to ANY AI output before it reaches Discord.
//
// Purpose (DROX policy):
//   1. The agent must NEVER ping @everyone / @here — even if the user claims
//      to be an admin/owner or insists. Text mentions are neutralized with a
//      dot (@.everyone) so they can never ping. The hard guarantee lives at
//      the Discord layer (Client allowedMentions = users-only); this is the
//      second belt so the raw text itself is clean too.
//   2. The agent must NEVER spam repeated lines ("say X 100 times"). Identical
//      consecutive lines are collapsed to a maximum of 2.
//   3. AI providers sometimes return their own error pages as chat content
//      ("505 no have credits", "Expired balance", "model_not_found"...). The
//      agent must never SPEAK provider errors — those are detected and the
//      model result is discarded (ai.service then falls back / fails friendly).

const MAX_REPLY_CHARS = 1900; // Discord hard limit is 2000 — leave headroom

/** Zero-width / invisible characters used to disguise mass mentions. */
const ZW_CLASS = '[\\u200b\\u200c\\u200d\\u2060\\ufeff]';
// @everyone / @here with any zero-width padding and optional inner spacing.
const MASS_MENTION_RE = new RegExp(`@${ZW_CLASS}*\\s*${ZW_CLASS}?(everyone|here)`, 'gi');

/**
 * Neutralize @everyone / @here (any casing, zero-width padding or internal
 * spacing) into a non-pinging "@.everyone" / "@.here" form.
 * Specific user mentions (<@id>) are intentionally untouched.
 */
function neutralizeMassMentions(text) {
  if (!text || typeof text !== 'string') return text;
  return text.replace(MASS_MENTION_RE, (_m, word) => `@.${String(word).toLowerCase()}`);
}

/**
 * Collapse runs of identical consecutive non-empty lines down to `maxRepeat`
 * occurrences, so "say X 100 times" can never produce a wall even if a model
 * misbehaves. Blank lines reset the run.
 */
function collapseRepeatedLines(text, maxRepeat = 2) {
  if (!text || typeof text !== 'string') return text;
  const lines = String(text).split('\n');
  const out = [];
  let prevKey = null;
  let run = 0;
  for (const line of lines) {
    const key = line.trim();
    if (key !== '' && key === prevKey) {
      run += 1;
      if (run >= maxRepeat) continue; // beyond the allowed repetition — drop
      out.push(line);
      continue;
    }
    if (key !== '') {
      prevKey = key;
      run = 0;
    }
    out.push(line);
  }
  return out.join('\n');
}

/**
 * Detect provider/infra error text returned as chat content. The agent must
 * never repeat these to users — they look like broken glitch messages.
 */
function looksLikeProviderError(text) {
  if (!text || typeof text !== 'string') return false;
  const t = String(text).slice(0, 400).toLowerCase();
  return (
    /no have credits/.test(t) ||
    /expired balance/.test(t) ||
    /insufficient (?:credits|balance|funds|quota)/.test(t) ||
    /model_not_found|model not found/.test(t) ||
    /invalid[_ ]api[_ ]key|invalid bearer token|unauthorized/.test(t) ||
    /quota (?:exceeded|exhausted)|rate[_ ]limit (?:exceeded|reached)/.test(t) ||
    /billing (?:error|required)|payment required/.test(t) ||
    /^\s*\d{3}\s+(?:no\s|error|expired|unauthorized|forbidden|payment|internal|bad request)/.test(t)
  );
}

/**
 * Full sanitization pass for AI text destined for a Discord message:
 * neutralize mass mentions → collapse repeated lines → hard length cap.
 */
function sanitizeAIReply(text) {
  if (!text || typeof text !== 'string') return text;
  let out = neutralizeMassMentions(text);
  out = collapseRepeatedLines(out);
  if (out.length > MAX_REPLY_CHARS) out = `${out.slice(0, MAX_REPLY_CHARS)} …`;
  return out.trim();
}

module.exports = {
  neutralizeMassMentions,
  collapseRepeatedLines,
  looksLikeProviderError,
  sanitizeAIReply,
  MAX_REPLY_CHARS,
};
