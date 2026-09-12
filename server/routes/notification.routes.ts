import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess, DISCORD_API_URL } from "./helpers.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";

export function registerNotificationRoutes(app: Express): void {
  // Search for channels/streamers (no DB — external API calls)
  app.get("/api/notifications/:platform/search", requireAuth, async (req: any, res: Response) => {
    const { platform } = req.params;
    const query = req.query.q as string;
    if (!query || query.length < 2) return res.json({ results: [], error: null });

    try {
      let results: any[] = [];

      if (platform === "youtube") {
        const key = process.env.YOUTUBE_API_KEY;
        if (!key) return res.json({ results: [], error: "YOUTUBE_API_KEY missing — أضف مفتاح YouTube API في .env" });
        const r = await fetch(
          `https://www.googleapis.com/youtube/v3/search?part=snippet&type=channel&q=${encodeURIComponent(query)}&key=${key}&maxResults=6`
        );
        if (!r.ok) return res.json({ results: [], error: `YouTube API error: ${r.status}` });
        const data: any = await r.json();
        if (data.items) {
          results = data.items.map((item: any) => ({
            id: item.snippet.channelId, name: item.snippet.channelTitle,
            avatar: item.snippet.thumbnails.default.url, handle: item.snippet.channelTitle,
            followerCount: 0, platform: "youtube",
          }));
          if (results.length > 0) {
            const ids = results.map((r: any) => r.id).join(",");
            const sr = await fetch(`https://www.googleapis.com/youtube/v3/channels?part=statistics&id=${ids}&key=${key}`);
            const sdata: any = await sr.json();
            if (sdata.items) {
              sdata.items.forEach((ch: any, i: number) => {
                if (results[i]) results[i].followerCount = parseInt(ch.statistics.subscriberCount || "0");
              });
            }
          }
        }
      } else if (platform === "twitch") {
        const clientId = process.env.TWITCH_CLIENT_ID;
        const token = process.env.TWITCH_ACCESS_TOKEN;
        if (!clientId || !token) return res.json({ results: [], error: "TWITCH_CLIENT_ID / TWITCH_ACCESS_TOKEN missing" });
        const r = await fetch(
          `https://api.twitch.tv/helix/search/channels?query=${encodeURIComponent(query)}&first=6`,
          { headers: { "Client-ID": clientId, Authorization: `Bearer ${token}` } }
        );
        if (!r.ok) return res.json({ results: [], error: `Twitch API error: ${r.status}` });
        const data: any = await r.json();
        if (data.data) {
          results = data.data.map((item: any) => ({
            id: item.id, name: item.display_name, avatar: item.thumbnail_url,
            handle: item.broadcaster_login, followerCount: 0, platform: "twitch",
          }));
        }
      } else if (platform === "kick") {
        return res.json({ results: [], error: "manual_entry", manualPlatform: "kick" });
      } else if (platform === "reddit") {
        // Public JSON search API — no key needed (User-Agent required).
        // Some datacenter IPs get blocked by Reddit; in that case fall back
        // to manual entry so tracking still works (r/subreddit handles).
        const r = await fetch(
          `https://www.reddit.com/search.json?q=${encodeURIComponent(query)}&type=sr&limit=6`,
          { headers: { "User-Agent": "DroxBot/1.0 (Discord notifications)" } },
        ).catch(() => null);
        if (!r || !r.ok) return res.json({ results: [], error: "manual_entry", manualPlatform: "reddit" });
        const data: any = await r.json();
        if (data?.data?.children) {
          results = data.data.children.map((c: any) => {
            const d = c.data || {};
            return {
              id: d.display_name ? d.display_name.replace(/^r\//, "") : d.id,
              name: `r/${(d.display_name || "").replace(/^r\//, "")}`,
              avatar: d.community_icon || d.icon_img || "",
              handle: (d.display_name || "").replace(/^r\//, ""),
              followerCount: d.subscribers || 0,
              platform: "reddit",
            };
          });
        }
      } else if (platform === "github") {
        // Public user/org search — rate-limited but keyless.
        const r = await fetch(
          `https://api.github.com/search/users?q=${encodeURIComponent(query)}&per_page=6`,
          { headers: { "User-Agent": "DroxBot", Accept: "application/vnd.github+json" } },
        );
        if (!r.ok) return res.json({ results: [], error: `GitHub API error: ${r.status}` });
        const data: any = await r.json();
        if (data?.items) {
          results = data.items.map((item: any) => ({
            id: item.login, name: item.login, avatar: item.avatar_url || "",
            handle: item.login, followerCount: 0, platform: "github",
          }));
        }
      } else if ([
        "tiktok", "x", "instagram", "facebook", "threads", "spotify",
        "soundcloud", "telegram", "rumble", "vimeo", "steam", "bilibili", "vk",
        "bluesky", "podcasts", "roblox",
      ].includes(platform)) {
        // Closed-API platforms: the UI switches to a manual handle input.
        return res.json({ results: [], error: "manual_entry", manualPlatform: platform });
      }

      res.json({ results, error: null });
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
