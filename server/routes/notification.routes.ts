import type { Express, Request, Response } from "express";
import { requireAuth, DISCORD_API_URL } from "./helpers.js";
import fs from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "discord_bot");

function getConfigPath(guildId: string, platform: string) {
  return path.join(DATA_DIR, `notifications_${guildId}_${platform}.json`);
}

function loadConfig(guildId: string, platform: string): any[] {
  const fp = getConfigPath(guildId, platform);
  if (!fs.existsSync(fp)) return [];
  try { return JSON.parse(fs.readFileSync(fp, "utf-8")); }
  catch { return []; }
}

function saveConfig(guildId: string, platform: string, data: any[]) {
  fs.writeFileSync(getConfigPath(guildId, platform), JSON.stringify(data, null, 2));
}

export function registerNotificationRoutes(app: Express): void {
  // Search for channels/streamers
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
            id: item.snippet.channelId,
            name: item.snippet.channelTitle,
            avatar: item.snippet.thumbnails.default.url,
            handle: item.snippet.channelTitle,
            followerCount: 0,
            platform: "youtube",
          }));
          if (results.length > 0) {
            const ids = results.map((r: any) => r.id).join(",");
            const sr = await fetch(
              `https://www.googleapis.com/youtube/v3/channels?part=statistics&id=${ids}&key=${key}`
            );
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
        if (!clientId || !token) return res.json({ results: [], error: "TWITCH_CLIENT_ID / TWITCH_ACCESS_TOKEN missing — أضف مفاتيح Twitch API في .env" });
        const r = await fetch(
          `https://api.twitch.tv/helix/search/channels?query=${encodeURIComponent(query)}&first=6`,
          { headers: { "Client-ID": clientId, Authorization: `Bearer ${token}` } }
        );
        if (!r.ok) return res.json({ results: [], error: `Twitch API error: ${r.status}` });
        const data: any = await r.json();
        if (data.data) {
          results = data.data.map((item: any) => ({
            id: item.id,
            name: item.display_name,
            avatar: item.thumbnail_url,
            handle: item.broadcaster_login,
            followerCount: 0,
            platform: "twitch",
          }));
        }
      } else if (platform === "kick") {
        try {
          const r = await fetch(`https://kick.com/api/v2/channels?q=${encodeURIComponent(query)}&page=1&per_page=6`, {
            headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" },
          });
          if (!r.ok) return res.json({ results: [], error: `Kick API error: ${r.status}` });
          const data: any = await r.json();
          if (data.data) {
            results = data.data.map((item: any) => ({
              id: String(item.id || item.user_id),
              name: item.user?.name || item.name || "",
              avatar: item.user?.profile_pic || item?.avatar || "",
              handle: item.slug || item.user?.slug || "",
              followerCount: item.followers_count || item.channel?.followers_count || 0,
              platform: "kick",
            }));
          }
        } catch (e: any) {
          return res.json({ results: [], error: `Kick API failed: ${e?.message || "network error"}` });
        }
      } else if (platform === "tiktok") {
        return res.json({ results: [], error: "TikTok search غير متاح حالياً — استخدم YouTube/Twitch/Kick" });
      }

      res.json({ results, error: null });
    } catch (err: any) {
      console.error(`Search error for ${platform}:`, err);
      res.json({ results: [], error: err?.message || "Search failed" });
    }
  });

  // Get all tracked streamers for a guild + platform
  app.get("/api/notifications/:guildId/:platform", requireAuth, async (req: any, res: Response) => {
    const { guildId, platform } = req.params;
    res.json(loadConfig(guildId, platform));
  });

  // Add a streamer to track
  app.post("/api/notifications/:guildId/:platform", requireAuth, async (req: any, res: Response) => {
    const { guildId, platform } = req.params;
    const configs = loadConfig(guildId, platform);
    const newEntry = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      ...req.body,
      platform,
      createdAt: new Date().toISOString(),
    };
    configs.push(newEntry);
    saveConfig(guildId, platform, configs);
    res.json(newEntry);
  });

  // Update a tracked streamer
  app.put("/api/notifications/:guildId/:platform/:entryId", requireAuth, async (req: any, res: Response) => {
    const { guildId, platform, entryId } = req.params;
    const configs = loadConfig(guildId, platform);
    const idx = configs.findIndex((c: any) => c.id === entryId);
    if (idx === -1) return res.status(404).json({ message: "Not found" });
    configs[idx] = { ...configs[idx], ...req.body, id: entryId, platform };
    saveConfig(guildId, platform, configs);
    res.json(configs[idx]);
  });

  // Delete a tracked streamer
  app.delete("/api/notifications/:guildId/:platform/:entryId", requireAuth, async (req: any, res: Response) => {
    const { guildId, platform, entryId } = req.params;
    let configs = loadConfig(guildId, platform);
    configs = configs.filter((c: any) => c.id !== entryId);
    saveConfig(guildId, platform, configs);
    res.json({ success: true });
  });
}
