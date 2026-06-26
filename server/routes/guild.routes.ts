import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess, DISCORD_API_URL } from "./helpers.js";
import { getDiscordToken } from "../lib/auth.js";
import { rateLimiter } from "../middleware/rate-limiter.js";

const guildDetailLimiter = rateLimiter({ windowMs: 60_000, maxRequests: 60, keyPrefix: "guild-detail" });

const guildsCache = new Map<string, { data: any[]; expiresAt: number }>();
const GUILDS_CACHE_TTL = 15_000;

interface GuildData {
  id: string; name: string; icon?: string; owner: boolean;
}

interface DiscordGuild extends GuildData {
  owner_id: string; permissions: number;
}

export function registerGuildRoutes(app: Express): void {
  app.get("/api/public/bot-guilds", async (_req: Request, res: Response) => {
    try {
      const token = process.env.DISCORD_BOT_TOKEN;
      if (!token) return res.json([]);
      const response = await fetch(`${DISCORD_API_URL}/users/@me/guilds?with_counts=true`, {
        headers: { Authorization: `Bot ${token}` },
      });
      if (!response.ok) return res.json([]);
      const guilds: any[] = await response.json();
      const result = guilds
        .filter((g) => (g.approximate_member_count || 0) >= 300)
        .sort((a, b) => (b.approximate_member_count || 0) - (a.approximate_member_count || 0))
        .map((g) => ({
          id: g.id, name: g.name,
          icon: g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png` : null,
          memberCount: g.approximate_member_count || 0,
        }));
      res.json(result);
    } catch { res.json([]); }
  });

  app.get("/api/guilds", requireAuth, async (req: any, res: Response) => {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader?.split(" ")[1];
      let guilds: GuildData[] = [];
      if (token) {
        const discordToken = await getDiscordToken(token);
        if (discordToken) {
          const cached = guildsCache.get(discordToken);
          if (cached && cached.expiresAt > Date.now()) return res.json(cached.data);
          try {
            const [guildsRes, botGuildsRes] = await Promise.all([
              fetch(`${DISCORD_API_URL}/users/@me/guilds`, { headers: { Authorization: `Bearer ${discordToken}` } }),
              fetch(`${DISCORD_API_URL}/users/@me/guilds`, { headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` } })
            ]);
            if (guildsRes.ok) {
              const userGuilds = await guildsRes.json() as DiscordGuild[];
              let botGuildIds: string[] = [];
              if (botGuildsRes.ok) {
                const botGuilds = await botGuildsRes.json();
                botGuildIds = botGuilds.map((g: any) => g.id);
              }
              guilds = userGuilds
                .filter((g) => (BigInt(g.permissions) & BigInt(0x8)) === BigInt(0x8))
                .map((g) => ({ id: g.id, name: g.name, icon: g.icon, owner: g.owner, hasBot: botGuildIds.includes(g.id) }));
              guildsCache.set(discordToken, { data: guilds, expiresAt: Date.now() + GUILDS_CACHE_TTL });
            }
          } catch (err) {
            console.error("Error fetching Discord guilds:", err);
            // On network error: serve stale cache if available
            const stale = guildsCache.get(discordToken);
            if (stale) return res.json(stale.data);
            // No cache to fall back to — tell client to retry later
            return res.status(503).json({ error: "Failed to fetch guilds", retryAfter: 30 });
          }
        }
      }
      res.json(guilds);
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  app.get("/api/guilds/:guildId", requireAuth, requireGuildAccess, guildDetailLimiter, async (req: any, res: Response) => {
    try {
      const { guildId } = req.params;
      if (guildId === "default_server") {
        return res.json({
          roles: [
            { id: "1", name: "Admin" },
            { id: "2", name: "Member" }
          ],
          members: [
            { id: "1", username: "MockUser1", avatar: null },
            { id: "2", username: "MockUser2", avatar: null }
          ]
        });
      }
      const authHeader = req.headers.authorization;
      const token = authHeader?.split(" ")[1];
      const discordToken = await getDiscordToken(token!);

      if (!discordToken) return res.status(401).json({ error: "No discord token" });

      // Fetch roles
      const rolesRes = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/roles`, {
        headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }
      });
      const roles = rolesRes.ok ? await rolesRes.json() : [];

      // Fetch members (limited for performance)
      const membersRes = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/members?limit=1000`, {
        headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }
      });
      const members = membersRes.ok ? await membersRes.json() : [];
      
      console.log(`Fetched ${roles.length} roles and ${members.length} members for guild ${guildId}`);

      res.json({
        roles: roles.map((r: any) => ({ id: r.id, name: r.name })),
        members: Array.isArray(members) ? members.map((m: any) => ({ 
          id: m.user.id, 
          username: m.user.username,
          avatar: m.user.avatar ? `https://cdn.discordapp.com/avatars/${m.user.id}/${m.user.avatar}.png` : null
        })) : []
      });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  app.get("/api/guilds/:guildId/roles", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      if (guildId === "default_server") {
        return res.json([
          { id: "1", name: "Admin" },
          { id: "2", name: "Member" }
        ]);
      }
      const response = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/roles`, {
        headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }
      });
      if (response.ok) {
        const roles = await response.json();
        // Sort by position descending (highest first, as Discord displays)
        roles.sort((a: any, b: any) => (b.position || 0) - (a.position || 0));
        res.json(roles);
      }
      else {
        const text = await response.text();
        console.error(`[GuildRoles] Failed to fetch roles for guild ${guildId}: Status ${response.status}, Body: ${text}`);
        res.status(response.status).json({ error: "Failed to fetch roles", details: text });
      }
    } catch (error: any) {
      console.error(`[GuildRoles] Error fetching roles for guild ${req.params?.guildId}:`, error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/guilds/:guildId/channels", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      if (guildId === "default_server") {
        return res.json([
          { id: "1", name: "general", type: 0 },
          { id: "2", name: "welcome", type: 0 },
          { id: "3", name: "announcements", type: 5 }
        ]);
      }
      const response = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/channels`, {
        headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }
      });
      if (response.ok) {
        const channels = await response.json();
        // Sort by position ascending (categories type=4 first, then their children)
        channels.sort((a: any, b: any) => {
          // Categories (type 4) come before non-categories with same position
          if (a.type === 4 && b.type !== 4) return -1;
          if (a.type !== 4 && b.type === 4) return 1;
          // Otherwise sort by position
          return (a.position || 0) - (b.position || 0);
        });
        res.json(channels);
      }
      else {
        const text = await response.text();
        console.error(`[GuildChannels] Failed to fetch channels for guild ${guildId}: Status ${response.status}, Body: ${text}`);
        res.status(response.status).json({ error: "Failed to fetch channels", details: text });
      }
    } catch (error: any) {
      console.error(`[GuildChannels] Error fetching channels for guild ${req.params?.guildId}:`, error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/guilds/:guildId/emojis", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      if (guildId === "default_server") {
        return res.json([
          { id: "1", name: "smile" }
        ]);
      }
      const response = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/emojis`, {
        headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }
      });
      if (response.ok) { res.json(await response.json()); }
      else {
        const text = await response.text();
        console.error(`[GuildEmojis] Failed to fetch emojis for guild ${guildId}: Status ${response.status}, Body: ${text}`);
        res.status(response.status).json({ error: "Failed to fetch emojis", details: text });
      }
    } catch (error: any) {
      console.error(`[GuildEmojis] Error fetching emojis for guild ${req.params?.guildId}:`, error);
      res.status(500).json({ error: error.message });
    }
  });
}
