import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess, DISCORD_API_URL } from "./helpers.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";

/** Twitch app-access token cache (client-credentials flow, refreshed on expiry). */
let twitchToken: { value: string; exp: number } | null = null;
async function getTwitchToken(clientId: string, clientSecret: string): Promise<string> {
  if (twitchToken && twitchToken.exp > Date.now() + 60_000) return twitchToken.value;
  const r = await fetch("https://id.twitch.tv/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `client_id=${encodeURIComponent(clientId)}&client_secret=${encodeURIComponent(clientSecret)}&grant_type=client_credentials`,
  });
  if (!r.ok) throw new Error(`Twitch auth failed: ${r.status}`);
  const d: any = await r.json();
  twitchToken = { value: d.access_token, exp: Date.now() + (d.expires_in || 3600) * 1000 };
  return twitchToken.value;
}

/** Tolerant TikTok user extractor — RapidAPI providers shape responses
 *  differently (users[] / userLank[] / userList[] / data[] with type=1);
 *  walk every known shape and normalize. */
function extractTikTokUsers(payload: any): any[] {
  const out: any[] = [];
  const seen = new Set<string>();
  const pushUser = (u: any) => {
    if (!u || typeof u !== "object") return;
    const info = u.user_info || u.user || u;
    const handle = info.unique_id || info.uniqueId || info.secUid || info.unique_id_str;
    if (!handle || seen.has(String(handle))) return;
    seen.add(String(handle));
    const avatar =
      info.avatar_medium?.url_list?.[0] || info.avatar_thumb?.url_list?.[0] ||
      info.avatarLarger || info.avatarMedium || info.avatar || "";
    out.push({
      id: String(info.uid || info.id || handle),
      name: info.nickname || info.nickName || String(handle),
      avatar,
      handle: String(handle),
      followerCount: Number(info.follower_count || info.followerCount || 0),
      platform: "tiktok",
    });
  };
  const d = payload?.data ?? payload;
  for (const arrKey of ["users", "userLank", "userList", "data"]) {
    const arr = d?.[arrKey];
    if (!Array.isArray(arr)) continue;
    for (const it of arr) {
      if (it && typeof it === "object" && Array.isArray(it.userList)) {
        for (const inner of it.userList) pushUser(inner?.user_info ? inner : inner?.user_info ?? inner);
      } else if (it && typeof it === "object" && (it.user_info || it.user)) {
        pushUser(it);
      } else {
        pushUser(it);
      }
    }
    if (out.length > 0) break; // first matching shape wins
  }
  return out;
}

export function registerNotificationRoutes(app: Express): void {
  // Search for channels/streamers (no DB — external API calls)
  app.get("/api/notifications/:platform/search", requireAuth, async (req: any, res: Response) => {
    const { platform } = req.params;
    const query = req.query.q as string;
    if (!query || query.length < 2) return res.json({ results: [], error: null });

    try {
      let results: any[] = [];

      // Platforms with a verified live API path. Everything else is rejected —
      // those providers are closed/blocked from this server and could never
      // deliver a notification, so we don't let users create dead feeds.
      if (platform === "kick") {
        // Kick has no public search API — the UI falls back to manual handle entry.
        return res.json({ results: [], error: "manual_entry", manualPlatform: "kick" });
      } else if (platform === "telegram") {
        // Telegram channel previews come from t.me/s/<channel> — no search API.
        return res.json({ results: [], error: "manual_entry", manualPlatform: "telegram" });
      } else if (platform === "bluesky") {
        // Public Bluesky AppView — keyless actor search.
        const handle = query.replace(/^@/, "").trim();
        const r = await fetch(
          `https://public.api.bsky.app/xrpc/app.bsky.actor.searchActors?q=${encodeURIComponent(handle)}&limit=6`,
          { headers: { "User-Agent": "DroxBot/1.0 (Discord notifications)" } },
        );
        if (!r.ok) return res.json({ results: [], error: `Bluesky API error: ${r.status}` });
        const data: any = await r.json();
        results = (data.actors || []).map((a: any) => ({
          id: a.handle, name: a.displayName || a.handle, avatar: a.avatar || "",
          handle: a.handle, followerCount: a.followersCount || 0, platform: "bluesky",
        }));
      } else if (platform === "podcasts") {
        // iTunes Search API — keyless podcast lookup.
        const r = await fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=podcast&limit=6`,
          { headers: { "User-Agent": "DroxBot/1.0 (Discord notifications)" } },
        );
        if (!r.ok) return res.json({ results: [], error: `iTunes API error: ${r.status}` });
        const data: any = await r.json();
        results = (data.results || []).map((p: any) => ({
          id: String(p.collectionId), name: p.collectionName || p.trackName,
          avatar: (p.artworkUrl100 || "").replace("100x100", "300x300"),
          handle: p.artistName || "", followerCount: 0, platform: "podcasts",
        }));
      } else if (platform === "steam") {
        // Steam store search — keyless app lookup (checker uses app news RSS).
        const r = await fetch(
          `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(query)}&cc=us&l=en&limit=6`,
          { headers: { "User-Agent": "DroxBot/1.0 (Discord notifications)" } },
        );
        if (!r.ok) return res.json({ results: [], error: `Steam API error: ${r.status}` });
        const data: any = await r.json();
        results = (data.items || []).map((g: any) => ({
          id: String(g.id), name: g.name, avatar: g.tiny_image || "",
          handle: String(g.id), followerCount: 0, platform: "steam",
        }));
      } else if (platform === "youtube") {
        // YouTube Data API v3 — search is enabled the moment YOUTUBE_API_KEY
        // is set in .env (delivery of new uploads works keyless via channel RSS).
        const key = (process.env.YOUTUBE_API_KEY || "").trim();
        if (!key) return res.json({ results: [], error: "needs_api_key", manualPlatform: "youtube" });
        const s = await fetch(
          `https://www.googleapis.com/youtube/v3/search?part=snippet&type=channel&q=${encodeURIComponent(query)}&maxResults=6&key=${key}`,
          { headers: { "User-Agent": "DroxBot/1.0 (Discord notifications)" } },
        );
        if (!s.ok) return res.json({ results: [], error: s.status === 403 ? "api_key_invalid" : `YouTube API error: ${s.status}` });
        const sd: any = await s.json();
        const ids = ((sd.items || []).map((i: any) => i?.id?.channelId).filter(Boolean));
        const stats: Record<string, any> = {};
        if (ids.length > 0) {
          const c = await fetch(
            `https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&id=${ids.join(",")}&key=${key}`,
            { headers: { "User-Agent": "DroxBot/1.0 (Discord notifications)" } },
          );
          if (c.ok) for (const it of ((await c.json()).items || [])) stats[it.id] = it;
        }
        results = (sd.items || []).filter((i: any) => i?.id?.channelId).map((i: any) => {
          const ch = stats[i.id.channelId];
          return {
            id: i.id.channelId,
            name: ch?.snippet?.title || i.snippet?.title || i.id.channelId,
            avatar: ch?.snippet?.thumbnails?.medium?.url || i.snippet?.thumbnails?.medium?.url || "",
            handle: String(ch?.snippet?.customUrl || i.snippet?.customUrl || i.id.channelId).replace(/^@/, ""),
            followerCount: Number(ch?.statistics?.subscriberCount || 0),
            platform: "youtube",
          };
        });
      } else if (platform === "twitch") {
        // Twitch Helix — enabled when TWITCH_CLIENT_ID + TWITCH_CLIENT_SECRET
        // are set in .env (app-access token cached in memory).
        const cid = (process.env.TWITCH_CLIENT_ID || "").trim();
        const sec = (process.env.TWITCH_CLIENT_SECRET || "").trim();
        if (!cid || !sec) return res.json({ results: [], error: "needs_api_key", manualPlatform: "twitch" });
        const token = await getTwitchToken(cid, sec);
        const r = await fetch(
          `https://api.twitch.tv/helix/search/channels?query=${encodeURIComponent(query)}&first=6`,
          { headers: { "Client-Id": cid, Authorization: `Bearer ${token}`, "User-Agent": "DroxBot/1.0 (Discord notifications)" } },
        );
        if (!r.ok) return res.json({ results: [], error: `Twitch API error: ${r.status}` });
        const data: any = await r.json();
        results = (data.data || []).map((c: any) => ({
          id: c.id, name: c.display_name || c.broadcaster_login,
          avatar: String(c.thumbnail_url || "").replace("{width}", "100").replace("{height}", "100"),
          handle: c.broadcaster_login, followerCount: 0, platform: "twitch",
        }));
      } else if (platform === "tiktok") {
        // TikTok — RapidAPI-compatible provider (TIKTOK_API_KEY + optional
        // TIKTOK_API_BASE / TIKTOK_API_HOST). Search is enabled when the key
        // is present; manual handle entry always works (delivery needs the key).
        const key = (process.env.TIKTOK_API_KEY || "").trim();
        if (!key) return res.json({ results: [], error: "needs_api_key", manualPlatform: "tiktok" });
        const base = (process.env.TIKTOK_API_BASE || "https://tiktok-scraper7.p.rapidapi.com").replace(/\/$/, "");
        const host = process.env.TIKTOK_API_HOST || base.replace(/^https?:\/\//, "");
        const r = await fetch(
          `${base}/user/search?keywords=${encodeURIComponent(query)}&count=6`,
          { headers: { "x-rapidapi-key": key, "x-rapidapi-host": host, "User-Agent": "DroxBot/1.0 (Discord notifications)" } },
        );
        if (!r.ok) return res.json({ results: [], error: r.status === 403 ? "api_key_invalid" : `TikTok API error: ${r.status}` });
        const data: any = await r.json();
        results = extractTikTokUsers(data).slice(0, 6);
      } else {
        // Removed closed/blocked platforms (x, instagram, facebook, threads,
        // reddit, spotify, soundcloud, rumble, vimeo, github, bilibili, vk,
        // roblox) can never deliver here.
        return res.json({ results: [], error: "unsupported_platform", manualPlatform: null });
      }
    } catch (err: any) {
      res.json({ results: [], error: err?.message || "Search failed" });
    }
  });

  // Get all tracked streamers for a guild + platform
  app.get("/api/notifications/:guildId/:platform", requireAuth, requireGuildAccess, async (req: any, res: Response) => {
    const { guildId, platform } = req.params;
    try {
      const all = await repos.streamingSubscriptionRepo.getByGuildId(guildId) as Array<Record<string, unknown>>;
      res.json(all.filter((s) => s.platform === platform));
    } catch { res.json([]); }
  });

  // Add a streamer to track
  app.post("/api/notifications/:guildId/:platform", requireAuth, requireGuildAccess, requireDashboardPermission("manage_notifications"), async (req: any, res: Response) => {
    const { guildId, platform } = req.params;
    const newEntry = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      ...req.body, guildId, platform,
      createdAt: new Date().toISOString(),
    };
    try {
      await repos.streamingSubscriptionRepo.save(newEntry);
      await auditGuildAction(req, guildId, `Added stream notification (${platform})`, newEntry);
      res.json(newEntry);
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  // Update a tracked streamer
  app.put("/api/notifications/:guildId/:platform/:entryId", requireAuth, requireGuildAccess, requireDashboardPermission("manage_notifications"), async (req: any, res: Response) => {
    const { guildId, platform, entryId } = req.params;
    try {
      const all = await repos.streamingSubscriptionRepo.getByGuildId(guildId) as Array<Record<string, unknown>>;
      const existing = all.find((s) => s.id === entryId && s.platform === platform);
      if (!existing) return res.status(404).json({ message: "Not found" });
      const updated = { ...existing, ...req.body, id: entryId, platform, guildId };
      await repos.streamingSubscriptionRepo.remove(entryId);
      await repos.streamingSubscriptionRepo.save(updated);
      await auditGuildAction(req, guildId, `Updated stream notification (${platform})`, updated, existing);
      res.json(updated);
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  // Delete a tracked streamer
  app.delete("/api/notifications/:guildId/:platform/:entryId", requireAuth, requireGuildAccess, requireDashboardPermission("manage_notifications"), async (req: any, res: Response) => {
    const { guildId, platform, entryId } = req.params;
    try {
      await repos.streamingSubscriptionRepo.remove(entryId);
      await auditGuildAction(req, guildId, `Deleted stream notification (${platform})`, { entryId });
      res.json({ success: true });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });
}
