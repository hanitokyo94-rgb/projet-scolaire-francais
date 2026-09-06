import type { Express } from "express";
import { requireAuth, requireGuildAccess, DISCORD_API_URL } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import { mergeTempVoiceConfig } from "../../shared/config/temp-voice-defaults.js";

export function registerTempVoiceRoutes(app: Express): void {
  // Read per-guild temp voice config (merged onto defaults so shape is complete)
  app.get("/api/tempvoice/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const stored = await repos.tempVoiceConfigRepo.getByGuildId(guildId);
      res.json(mergeTempVoiceConfig(stored));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Save per-guild temp voice config + notify the running bot via IPC
  app.post(
    "/api/tempvoice/update",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_tempvoice"),
    async (req, res) => {
      try {
        const { guildId, settings } = req.body;
        if (!guildId) return res.status(400).json({ error: "Missing guildId" });

        const config = mergeTempVoiceConfig({ ...settings, updatedAt: new Date().toISOString() });
        await repos.tempVoiceConfigRepo.save(guildId, config);

        const botProcess = (global as any).botProcess;
        if (botProcess) {
          botProcess.send({ type: "TEMP_VOICE_UPDATE", guildId, config });
        }

        await auditGuildAction(req, guildId, "Updated temp voice module", config);
        res.json({ success: true, config });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );

  // Create temporary voice channel (and category if needed) in Discord + bind to config
  app.post(
    "/api/tempvoice/create-channel",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_tempvoice"),
    async (req, res) => {
      try {
        const { guildId, channelName, categoryName, categoryId } = req.body;
        if (!guildId) return res.status(400).json({ error: "Missing guildId" });

        const token = process.env.DISCORD_BOT_TOKEN;
        if (!token) {
          return res.status(500).json({ error: "DISCORD_BOT_TOKEN is not configured" });
        }

        let targetCategoryId: string | null = categoryId || null;

        // 1. If no categoryId provided, create a new category in Discord
        if (!targetCategoryId) {
          const catName = (categoryName || "TempVoice").trim();
          const catRes = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/channels`, {
            method: "POST",
            headers: {
              Authorization: `Bot ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              name: catName,
              type: 4, // GuildCategory
            }),
          });

          if (!catRes.ok) {
            const errData: any = await catRes.json().catch(() => ({}));
            if (errData.code === 50013) {
              return res.status(403).json({
                error: "البوت لا يمتلك صلاحية Manage Channels (إدارة القنوات) في سيرفر ديسكورد",
              });
            }
            return res.status(catRes.status).json({
              error: errData.message || "Failed to create category in Discord",
            });
          }

          const createdCategory: any = await catRes.json();
          targetCategoryId = createdCategory.id;
        }

        // 2. Create the Voice Channel under the resolved category
        const vName = (channelName || "Join To Create").trim();
        const vcRes = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/channels`, {
          method: "POST",
          headers: {
            Authorization: `Bot ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name: vName,
            type: 2, // GuildVoice
            parent_id: targetCategoryId,
          }),
        });

        if (!vcRes.ok) {
          const errData: any = await vcRes.json().catch(() => ({}));
          if (errData.code === 50013) {
            return res.status(403).json({
              error: "البوت لا يمتلك صلاحية Manage Channels (إدارة القنوات) في سيرفر ديسكورد",
            });
          }
          return res.status(vcRes.status).json({
            error: errData.message || "Failed to create voice channel in Discord",
          });
        }

        const createdChannel: any = await vcRes.json();

        // 3. Update & persist TempVoiceConfig
        const stored = await repos.tempVoiceConfigRepo.getByGuildId(guildId);
        const config = mergeTempVoiceConfig({
          ...stored,
          enabled: true,
          joinToCreateChannelId: createdChannel.id,
          categoryId: targetCategoryId,
          updatedAt: new Date().toISOString(),
        });
        await repos.tempVoiceConfigRepo.save(guildId, config);

        // 4. Notify bot process via IPC
        const botProcess = (global as any).botProcess;
        if (botProcess) {
          botProcess.send({ type: "TEMP_VOICE_UPDATE", guildId, config });
        }

        await auditGuildAction(req, guildId, "Created and configured temp voice channel", {
          channelId: createdChannel.id,
          categoryId: targetCategoryId,
        });

        res.json({
          success: true,
          channel: createdChannel,
          categoryId: targetCategoryId,
          config,
        });
      } catch (error: any) {
        console.error("[TempVoice create-channel error]:", error);
        res.status(500).json({ error: error.message || "Internal server error" });
      }
    }
  );

  // Delete / unbind temporary voice channel
  app.post(
    "/api/tempvoice/delete-channel",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_tempvoice"),
    async (req, res) => {
      try {
        const { guildId, deleteFromDiscord } = req.body;
        if (!guildId) return res.status(400).json({ error: "Missing guildId" });

        const token = process.env.DISCORD_BOT_TOKEN;
        const stored = await repos.tempVoiceConfigRepo.getByGuildId(guildId);
        const oldChannelId = stored?.joinToCreateChannelId;

        // Optionally delete the voice channel from Discord
        if (deleteFromDiscord && oldChannelId && token) {
          await fetch(`${DISCORD_API_URL}/channels/${oldChannelId}`, {
            method: "DELETE",
            headers: { Authorization: `Bot ${token}` },
          }).catch((err) => console.warn("[TempVoice] Failed to delete Discord channel:", err));
        }

        const config = mergeTempVoiceConfig({
          ...stored,
          joinToCreateChannelId: "",
          updatedAt: new Date().toISOString(),
        });
        await repos.tempVoiceConfigRepo.save(guildId, config);

        const botProcess = (global as any).botProcess;
        if (botProcess) {
          botProcess.send({ type: "TEMP_VOICE_UPDATE", guildId, config });
        }

        await auditGuildAction(req, guildId, "Removed temp voice channel", {
          channelId: oldChannelId,
        });

        res.json({ success: true, config });
      } catch (error: any) {
        res.status(500).json({ error: error.message || "Internal server error" });
      }
    }
  );
}
