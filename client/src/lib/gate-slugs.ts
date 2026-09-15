/**
 * Central URL-slug ↔ premium-gates page-id resolution.
 *
 * The sidebar, the direct-URL guard and the gates admin tab MUST all agree on
 * how a dashboard URL maps to a gateable page id — otherwise an admin lock
 * saved as "notifications" never blocks the per-platform nav entries
 * (youtube/kick/tiktok/…), or "Server Logs" and "Dashboard Logs" collide on
 * the same id. Keep every consumer on these helpers.
 */

/** Route slug → gates page id. */
export const SLUG_ALIASES: Record<string, string> = {
  suggestion: "suggestions",
  levels: "level",
  "server-logs": "logs",
  "auto-systems": "autosystems",
  // Notifications is routed per-platform but gated as ONE page — locking
  // "notifications" from the admin tab must block every platform entry.
  youtube: "notifications",
  kick: "notifications",
  tiktok: "notifications",
  twitch: "notifications",
  reddit: "notifications",
  bluesky: "notifications",
  steam: "notifications",
  podcasts: "notifications",
  roblox: "notifications",
  // Dashboard Logs (/logs) is NOT the gateable "Server Logs" (/server-logs)
  // page — remap it to a non-gateable id so the two never collide.
  logs: "dashboard-logs",
};

/** Normalize a raw route slug into its gates page id. */
export function cleanGateSlug(raw: string): string {
  return SLUG_ALIASES[raw] ?? raw;
}

/** Extract the raw page slug + ?tab= from a dashboard URL. */
export function splitUrlSlug(url: string): { raw: string; tab: string | null } {
  const path = url.split("?")[0];
  const raw = path.split("/").pop()?.replace(/\/$/, "") || "";
  const qs = url.split("?")[1];
  const tab = qs ? new URLSearchParams(qs).get("tab") : null;
  return { raw, tab };
}
