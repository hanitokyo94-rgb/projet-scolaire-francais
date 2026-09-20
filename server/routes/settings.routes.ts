import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess, getDiscordToken } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { requireGlobalAdmin } from "../middleware/require-admin.js";
import { fetchUserGuilds } from "../lib/auth.js";
import { repos } from "../../shared/repos/registry.js";

export function registerSettingsRoutes(app: Express): void {
  app.get("/api/settings/get", requireAuth, async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader?.split(" ")[1];
      if (!token) return res.status(401).json({ error: "Unauthorized" });

      const discordToken = await getDiscordToken(token);
      if (!discordToken) return res.status(403).json({ error: "Forbidden - No Discord token" });

      const userGuilds = await fetchUserGuilds(discordToken);
      const adminGuildIds = new Set(
        userGuilds
          .filter((g: any) => (BigInt(g.permissions) & BigInt(0x8)) === BigInt(0x8))
          .map((g: any) => g.id)
      );

      const all = await repos.guildSettingsRepo.getAll();
      const filtered: Record<string, any> = {};

      // SECURITY: Only return settings for guilds that the user has admin access to
      // or "default_server" if it exists.
      for (const [gid, settings] of Object.entries(all)) {
        if (adminGuildIds.has(gid) || gid === "default_server") {
          filtered[gid] = settings;
        }
      }
      res.json(filtered);
    } catch (error: any) {
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/settings/update", requireAuth as any, requireGuildAccess as any, requireDashboardPermission("manage_server_setup") as any, async (req: Request, res: Response) => {
    const { guildId, ...data } = req.body;
    try {
      if (!guildId) return res.status(400).json({ error: "guildId is required" });
      const existing = await repos.guildSettingsRepo.getByGuildId(guildId) as any || {};
      const updated = {
        ...existing,
        ...data,
        guildId,
      };
      await repos.guildSettingsRepo.save(guildId, updated);
      // Tell the bot instantly (prefix etc.) — the 30s TTL cache is the fallback.
      try {
        const botProcess = (global as any).botProcess;
        botProcess?.send?.({ type: "SERVER_SETUP_UPDATE", guildId });
      } catch { /* bot not running — TTL covers it */ }
      res.json({ success: true, settings: updated });
    } catch (error: any) {
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // SECURITY: Restrict settings export to global admins only
  app.get("/api/settings/export", requireAuth, requireGlobalAdmin as any, async (req: Request, res: Response) => {
    try {
      const all = await repos.guildSettingsRepo.getAll();
      res.json(all);
    } catch (error: any) {
      res.status(500).json({ error: "Internal server error" });
    }
  });
}
