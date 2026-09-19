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
      } else {
        // Removed closed/blocked platforms (youtube, tiktok, x, instagram,
        // facebook, threads, reddit, spotify, soundcloud, rumble, vimeo,
        // github, bilibili, vk, twitch, roblox) can never deliver here.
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
