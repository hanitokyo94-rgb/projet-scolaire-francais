'use strict';
// ─── Bot · lib/links.js ──────────────────────────────────────────────────────
// Deep links from Discord messages back to the dashboard's docs pages.
// Base URL resolution order:
//   DASHBOARD_URL / PUBLIC_URL (explicit) → origin of REDIRECT_URI /
//   VITE_DISCORD_REDIRECT_URI (OAuth callback origin = dashboard origin).

function dashboardBase() {
  const direct = process.env.DASHBOARD_URL || process.env.PUBLIC_URL;
  if (direct) return direct.replace(/\/$/, '');
  for (const envName of ['REDIRECT_URI', 'VITE_DISCORD_REDIRECT_URI']) {
    const cb = process.env[envName];
    if (!cb) continue;
    try {
      return new URL(cb).origin.replace(/\/$/, '');
    } catch { /* malformed — try next */ }
  }
  return '';
}

/** URL of a docs page, e.g. docsUrl('errors#err-505'). '' when unresolvable. */
function docsUrl(path) {
  const base = dashboardBase();
  if (!base) return '';
  return `${base}/docs${path ? `/${String(path).replace(/^\/+/, '')}` : ''}`;
}

module.exports = { dashboardBase, docsUrl };
