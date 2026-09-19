import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { pgJsonDocuments } from "../db/postgres/repos/pg-json-document.repo.js";
import { auditGuildAction } from "../lib/audit.js";
import { resolveGuildPlan, isFeatureAllowed } from "../../shared/entitlements.js";
import { PremiumGatesService } from "../services/premium-gates.service.js";

export function registerBotProfileRoutes(app: Express): void {
  const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN || "";

  const loadBotProfiles = () => pgJsonDocuments.getOrDefault<Record<string, any>>("botprofile", "profiles", {});
  const saveBotProfiles = (data: any) => pgJsonDocuments.save("botprofile", "profiles", data);

  const updateBotGuildAvatar = async (guildId: string, avatar: string | null) => {
    if (!avatar) return;
    try {
      const r = await fetch(`https://discord.com/api/v10/guilds/${guildId}/members/@me`, {
        method: "PATCH",
        headers: { Authorization: `Bot ${BOT_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ avatar }),
      });
      if (!r.ok) { const data = await r.json() as any; console.error("[BotProfile] Discord guild avatar error:", data); throw new Error("guild avatar failed"); }
    } catch (e) { console.error("[BotProfile] Failed to update guild avatar:", e); throw e; }
  };

  app.get("/api/botprofile/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const profiles = await loadBotProfiles();
      res.json({ profile: profiles[guildId] || null });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  app.post("/api/botprofile/:guildId", requireAuth, requireGuildAccess, requireDashboardPermission("manage_botprofile"), async (req, res) => {
    try {
      const { guildId } = req.params;
      const { name, avatar, banner, tagline, description } = req.body;

      // Phase 4: gate bot customization on the plan's botCustomization entitlement (dark-launched).
      // Admin premium-gates override (page/feature freed) beats the plan entitlement.
      const plan = await resolveGuildPlan(guildId);
      const allowed = (await isFeatureAllowed(plan, "botCustomization"))
        || (await PremiumGatesService.isFreed("botprofile", "botprofile.page"));
      if (!allowed) {
        return res.status(403).json({
          error: "FEATURE_NOT_AVAILABLE",
          message: "Bot customization is not available on your plan. Upgrade to unlock this feature.",
        });
      }

      const profiles = await loadBotProfiles();
      const existing = profiles[guildId] || {};
      // "" clears the stored image, a truthy value sets it,
      // null/undefined leaves the stored value untouched.
      const resolveImg = (incoming: any, stored: string | null) =>
        incoming === "" ? null : incoming || stored || null;
      profiles[guildId] = {
        name: name || "Drox",
        avatar: resolveImg(avatar, existing.avatar),
        banner: resolveImg(banner, existing.banner),
        tagline: typeof tagline === "string" ? tagline : existing.tagline || "",
        description: typeof description === "string" ? description : existing.description || "",
        savedAt: new Date().toISOString(),
      };
      await saveBotProfiles(profiles);
      await auditGuildAction(req, guildId, "Updated botprofile module", { name, avatar });

      const errors: string[] = [];
      if (name) {
        try {
          await fetch(`https://discord.com/api/v10/guilds/${guildId}/members/@me`, {
            method: "PATCH",
            headers: { Authorization: `Bot ${BOT_TOKEN}`, "Content-Type": "application/json" },
            body: JSON.stringify({ nick: name }),
          });
        } catch { errors.push("nickname"); }
      }
      if (avatar) {
        try { await updateBotGuildAvatar(guildId, avatar); }
        catch { errors.push("avatar"); }
      }
      // Banner + tagline + description are PER-GUILD only (stored under
      // profiles[guildId] above): they behave exactly like the per-server
      // nickname/avatar — editing them in one guild never affects any other
      // guild. We intentionally do NOT push the banner to Discord's global
      // user profile (PATCH /users/@me), because that would change the
      // banner for every server the bot is in.
      res.json({ success: true, errors });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  const activeProfileCache: Record<string, { name: string; avatarUrl: string; timestamp: number }> = {};

  app.get("/api/botprofile/:guildId/active", requireAuth, requireGuildAccess, async (req, res) => {
    const { guildId } = req.params;
    const cache = activeProfileCache[guildId];
    const now = Date.now();

    if (cache && now - cache.timestamp < 20 * 60 * 1000) {
      return res.json(cache);
    }

    try {
      const r = await fetch(`https://discord.com/api/v10/guilds/${guildId}/members/@me`, {
        headers: { Authorization: `Bot ${BOT_TOKEN}` },
      });

      if (!r.ok) {
        const r2 = await fetch(`https://discord.com/api/v10/users/@me`, {
          headers: { Authorization: `Bot ${BOT_TOKEN}` },
        });
        if (!r2.ok) {
          throw new Error("Failed to fetch bot profile from Discord");
        }
        const user = await r2.json() as any;
        const displayName = user.global_name || user.username;
        const avatarUrl = user.avatar
          ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`
          : `https://cdn.discordapp.com/embed/avatars/0.png`;

        const result = { name: displayName, avatarUrl, timestamp: now };
        activeProfileCache[guildId] = result;
        return res.json(result);
      }

      const member = await r.json() as any;
      const userId = member.user.id;
      const globalUser = member.user;
      const displayName = member.nick || globalUser.global_name || globalUser.username;
      
      let avatarUrl = "";
      if (member.avatar) {
        avatarUrl = `https://cdn.discordapp.com/guilds/${guildId}/users/${userId}/avatars/${member.avatar}.png`;
      } else if (globalUser.avatar) {
        avatarUrl = `https://cdn.discordapp.com/avatars/${userId}/${globalUser.avatar}.png`;
      } else {
        avatarUrl = `https://cdn.discordapp.com/embed/avatars/0.png`;
      }

      const result = { name: displayName, avatarUrl, timestamp: now };
      activeProfileCache[guildId] = result;
      res.json(result);
    } catch (err: any) {
      if (cache) {
        return res.json(cache);
      }
      res.json({ name: "Vetox", avatarUrl: "https://cdn.discordapp.com/embed/avatars/0.png", timestamp: now });
    }
  });
}
