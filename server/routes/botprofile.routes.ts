import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import fs from "fs";
import path from "path";
import { auditGuildAction } from "../lib/audit.js";

export function registerBotProfileRoutes(app: Express): void {
  const BOT_PROFILE_PATH = path.join(process.cwd(), "discord_bot", "botprofile.json");
  const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN || "";

  const loadBotProfiles = () => {
    try {
      if (!fs.existsSync(BOT_PROFILE_PATH)) fs.writeFileSync(BOT_PROFILE_PATH, JSON.stringify({}, null, 2));
      return JSON.parse(fs.readFileSync(BOT_PROFILE_PATH, "utf8"));
    } catch { return {}; }
  };

  const saveBotProfiles = (data: any) => {
    fs.writeFileSync(BOT_PROFILE_PATH, JSON.stringify(data, null, 2));
  };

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

  app.get("/api/botprofile/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const profiles = loadBotProfiles();
      res.json({ profile: profiles[guildId] || null });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  app.post("/api/botprofile/:guildId", requireAuth, requireGuildAccess, requireDashboardPermission("manage_botprofile"), async (req, res) => {
    try {
      const { guildId } = req.params;
      const { name, avatar, banner } = req.body;
      const profiles = loadBotProfiles();
      const existing = profiles[guildId] || {};
      profiles[guildId] = {
        name: name || "Drox",
        avatar: avatar || existing.avatar || null,
        banner: banner || existing.banner || null,
        savedAt: new Date().toISOString(),
      };
      saveBotProfiles(profiles);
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
