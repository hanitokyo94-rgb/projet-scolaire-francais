import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { pgJsonDocuments } from "../db/postgres/repos/pg-json-document.repo.js";
import { auditGuildAction } from "../lib/audit.js";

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
      const { name, avatar, banner } = req.body;
      const profiles = await loadBotProfiles();
      const existing = profiles[guildId] || {};
      profiles[guildId] = {
        name: name || "Drox",
        avatar: avatar || existing.avatar || null,
        banner: banner || existing.banner || null,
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
      res.json({ success: true, errors });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });
}
