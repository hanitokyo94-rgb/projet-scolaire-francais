'use strict';
// ─── Bot · utils/notice-cooldown.js ──────────────────────────────────────────
// Per-key cooldown for system notices (credits exhausted, daily limit...).
// Prevents the same notice from firing repeatedly and turning into spam when
// many messages trigger the same state in a short window.

const WINDOW_MS_DEFAULT = 10 * 60 * 1000; // 10 minutes
const MAX_ENTRIES = 1000;

const lastSent = new Map();

/**
 * Returns true when a notice for `key` may be sent now (and arms the cooldown).
 * Returns false while the previous notice for the same key is still fresh.
 */
function shouldSendNotice(key, windowMs = WINDOW_MS_DEFAULT) {
  if (!key) return true;
  const now = Date.now();
  const prev = lastSent.get(key) || 0;
  if (now - prev < windowMs) return false;
  // Opportunistic prune so the map can never grow unbounded.
  if (lastSent.size > MAX_ENTRIES) {
    for (const [k, ts] of lastSent) {
      if (now - ts > windowMs) lastSent.delete(k);
    }
  }
  lastSent.set(key, now);
  return true;
}

/** Test-only: forget all cooldown state. */
function resetNoticeCooldowns() {
  lastSent.clear();
}

module.exports = { shouldSendNotice, resetNoticeCooldowns, WINDOW_MS_DEFAULT };
