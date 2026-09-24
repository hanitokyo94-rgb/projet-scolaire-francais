import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess, DISCORD_API_URL } from "./helpers.js";
import { getDiscordToken, fetchUserGuilds, fetchBotGuildIds } from "../lib/auth.js";
import { rateLimiter } from "../middleware/rate-limiter.js";
import { fetchGuildOwnerId } from "../lib/dashboard-permissions.js";
import { dashboardPermissionsRepo } from "../db/postgres/repos/pg-dashboard-permissions.repo.js";

const guildDetailLimiter = rateLimiter({ windowMs: 60_000, maxRequests: 60, keyPrefix: "guild-detail" });

/* ── resilient Discord GET for guild reference data (roles/channels/emojis) ──
 * The dashboard dropdowns break loudly when these fail: bursts of page loads
 * hit Discord without any cache, a single 429/5xx blanks the selects, and a
 * 403 (bot removed from the guild) surfaced as a generic message. So:
 *   · 30s in-memory cache per URL (absorbs bursts + rate limits)
 *   · one retry after 400ms for 429/5xx/network errors
 *   · 403/404 → clear actionable Arabic message, never cached */
const guildRefCache = new Map<string, { at: number; data: unknown }>();
const GUILD_REF_TTL = 30_000;

async function discordGuildRefGet(url: string): Promise<{ ok: boolean; status: number; message: string; data: unknown }> {
  const cached = guildRefCache.get(url);
  if (cached && Date.now() - cached.at < GUILD_REF_TTL)
    return { ok: true, status: 200, message: "", data: cached.data };

  let lastStatus = 0;
  let lastBody = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) {
        const data = await res.json();
        guildRefCache.set(url, { at: Date.now(), data });
        return { ok: true, status: 200, message: "", data };
      }
      lastStatus = res.status;
      lastBody = (await res.text().catch(() => "")).slice(0, 160);
      // 403/401/404 are definitive (bot not in guild / no access) — no retry.
      if (res.status !== 429 && res.status < 500) break;
    } catch (err: any) {
      lastStatus = 502;
      lastBody = err?.message || "network error";
    }
    if (attempt === 0) await new Promise((r) => setTimeout(r, 400));
  }
  const message =
    lastStatus === 403 || lastStatus === 404
      ? "البوت غير موجود في هذا السيرفر — أضِفه أولاً ثم أعد المحاولة"
      : lastStatus === 401
        ? "تعذر التحقق من البوت — أعد تشغيله من لوحة التحكم"
        : `ديسكورد رفض الطلب مؤقتاً (${lastStatus}) — أعد المحاولة بعد لحظات`;
  console.error(`[GuildRef] ${url} → ${lastStatus} ${lastBody}`);
  return { ok: false, status: lastStatus === 403 || lastStatus === 404 ? 403 : 502, message, data: null };
}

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
          try {
            const [userGuilds, botGuildIds] = await Promise.all([
              fetchUserGuilds(discordToken),
              fetchBotGuildIds()
            ]);
            guilds = userGuilds
              .filter((g: any) => (BigInt(g.permissions) & BigInt(0x8)) === BigInt(0x8))
              .map((g: any) => ({ id: g.id, name: g.name, icon: g.icon, owner: g.owner, hasBot: botGuildIds.includes(g.id) }));
          } catch (err) {
            console.error("Error fetching Discord guilds:", err);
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
    } catch (error: any) {
      console.error(`[GuildDetail] Error fetching guild ${req.params?.guildId}:`, error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Header "Admins" strip data source. Accepts an optional ?scope=<perm> —
  // when present, ONLY users who can actually view that dashboard page are
  // returned (guild owner + Discord administrators + members granted the
  // scope through dashboard roles, directly or via a Discord role). Bots are
  // always excluded — the strip shows humans only.
  app.get("/api/guilds/:guildId/admins", requireAuth, requireGuildAccess, async (req: any, res: Response) => {
    try {
      const { guildId } = req.params;
      const scope = typeof req.query.scope === "string" && req.query.scope ? req.query.scope : null;
      if (guildId === "default_server") {
        return res.json([
          { id: "1", username: "AdminUser1", avatar: null },
          { id: "2", username: "AdminUser2", avatar: null }
        ]);
      }

      // Fetch roles
      const rolesRes = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/roles`, {
        headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }
      });
      const roles = rolesRes.ok ? await rolesRes.json() : [];

      // Fetch members (limit 1000)
      const membersRes = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/members?limit=1000`, {
        headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }
      });
      const members = membersRes.ok ? await membersRes.json() : [];

      // Fetch owner ID
      const ownerId = await fetchGuildOwnerId(guildId);

      const adminRoleIds = new Set(
        roles
          .filter((r: any) => (BigInt(r.permissions) & BigInt(0x8)) === BigInt(0x8))
          .map((r: any) => r.id)
      );

      // Scope-mode: resolve which Discord users / roles hold the requested
      // dashboard scope through the delegated permission system.
      let scopeUserIds = new Set<string>();
      let scopeDiscordRoleIds = new Set<string>();
      if (scope) {
        try {
          const [dashRoles, assignments] = await Promise.all([
            dashboardPermissionsRepo.getRolesForGuild(guildId),
            dashboardPermissionsRepo.getAssignmentsForGuild(guildId),
          ]);
          const dashRoleIds = new Set(
            dashRoles.filter((r) => r.permissions.includes(scope)).map((r) => r.id)
          );
          for (const a of assignments) {
            if (!dashRoleIds.has(a.dashboardRoleId)) continue;
            if (a.discordUserId) scopeUserIds.add(a.discordUserId);
            if (a.discordRoleId) scopeDiscordRoleIds.add(a.discordRoleId);
          }
        } catch (scopeErr) {
          // Delegated lookup is an enhancement — fall back to the plain
          // owner/admin list rather than failing the whole request.
          console.error(`[GuildAdmins] scope lookup failed for ${guildId}:`, scopeErr);
        }
      }

      const adminsList = Array.isArray(members) ? members.filter((m: any) => {
        // Bots (and system users) never appear in the admins strip.
        if (!m.user || m.user.bot || m.user.system) return false;
        const isOwner = ownerId && m.user.id === ownerId;
        const hasAdminRole = Array.isArray(m.roles) && m.roles.some((roleId: string) => adminRoleIds.has(roleId));
        if (scope) {
          const hasScopeAccess =
            scopeUserIds.has(m.user.id) ||
            (Array.isArray(m.roles) && m.roles.some((roleId: string) => scopeDiscordRoleIds.has(roleId)));
          // Full-access actors (owner / Discord administrators) can view every
          // page; delegated members join only when they hold this scope.
          return isOwner || hasAdminRole || hasScopeAccess;
        }
        return isOwner || hasAdminRole;
      }).map((m: any) => ({
        id: m.user.id,
        username: m.user.username,
        avatar: m.user.avatar ? `https://cdn.discordapp.com/avatars/${m.user.id}/${m.user.avatar}.png` : null
      })) : [];

      res.json(adminsList);
    } catch (error: any) {
      console.error(`[GuildAdmins] Error fetching admins for guild ${req.params?.guildId}:`, error);
      res.status(500).json({ error: "Internal server error" });
    }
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
      const result = await discordGuildRefGet(`${DISCORD_API_URL}/guilds/${guildId}/roles`);
      if (!result.ok) return res.status(result.status).json({ error: result.message });
      const roles = result.data as any[];
      // Sort by position descending (highest first, as Discord displays)
      roles.sort((a: any, b: any) => (b.position || 0) - (a.position || 0));
      res.json(roles);
    } catch (error: any) {
      console.error(`[GuildRoles] Error fetching roles for guild ${req.params?.guildId}:`, error);
      res.status(500).json({ error: "Internal server error" });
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
      const result = await discordGuildRefGet(`${DISCORD_API_URL}/guilds/${guildId}/channels`);
      if (!result.ok) return res.status(result.status).json({ error: result.message });
      const channels = result.data as any[];
      // Sort by position ascending (categories type=4 first, then their children)
      channels.sort((a: any, b: any) => {
        // Categories (type 4) come before non-categories with same position
        if (a.type === 4 && b.type !== 4) return -1;
        if (a.type !== 4 && b.type === 4) return 1;
        // Otherwise sort by position
        return (a.position || 0) - (b.position || 0);
      });
      res.json(channels);
    } catch (error: any) {
      console.error(`[GuildChannels] Error fetching channels for guild ${req.params?.guildId}:`, error);
      res.status(500).json({ error: "Internal server error" });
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
      const result = await discordGuildRefGet(`${DISCORD_API_URL}/guilds/${guildId}/emojis`);
      if (!result.ok) return res.status(result.status).json({ error: result.message });
      res.json(result.data);
    } catch (error: any) {
      console.error(`[GuildEmojis] Error fetching emojis for guild ${req.params?.guildId}:`, error);
      res.status(500).json({ error: "Internal server error" });
    }
  });
}
