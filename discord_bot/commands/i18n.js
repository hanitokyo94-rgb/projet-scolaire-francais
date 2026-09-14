'use strict';
// ─── Commands · i18n.js ──────────────────────────────────────────────────────
// Tiny bilingual helper for command responses. Guild language comes from the
// shared guild_settings repo (same source the dashboard uses) with a short
// TTL cache so a burst of commands doesn't hammer Postgres.

const LANG_CACHE = new Map();
const LANG_TTL_MS = 30_000;

/** Pick the string matching the guild language. `ar` falls back to `en`. */
function t(lang, en, ar) {
  return lang === 'ar' && typeof ar === 'string' ? ar : en;
}

/** Bilingual pair helper: [en, ar] → resolved string. */
function bi(lang, pair) {
  return t(lang, pair?.[0], pair?.[1]);
}

async function getGuildLang(repos, guildId) {
  if (!repos || !guildId) return 'ar';
  const cached = LANG_CACHE.get(guildId);
  if (cached && cached.expiresAt > Date.now()) return cached.lang;
  let lang = 'ar';
  try {
    const settings = await repos.guildSettingsRepo?.getByGuildId(guildId);
    if (settings && (settings.language === 'en' || settings.language === 'ar')) lang = settings.language;
  } catch {
    // DB unavailable — keep the default (the bot's primary audience is Arabic).
  }
  LANG_CACHE.set(guildId, { lang, expiresAt: Date.now() + LANG_TTL_MS });
  return lang;
}

function invalidateGuildLang(guildId) {
  LANG_CACHE.delete(guildId);
}

module.exports = { t, bi, getGuildLang, invalidateGuildLang };
