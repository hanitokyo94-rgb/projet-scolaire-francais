import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import {
  mergeColorRolesSettings,
  defaultColorRolesSettings,
} from "../../shared/config/color-roles-defaults.js";
import { sendMessage, fetchGuild } from "../lib/discord-rest.js";

// Color Roles system — per-guild settings + real panel publishing.
// Settings: one jsonb document per guild (key "color_roles_settings").
// Panel send: composes the live palette into an embed + color buttons and
// posts it to the chosen channel with the bot token (REST), so the Send
// button does something real in Discord.
const NS = "color_roles_settings";

export function registerColorsRoutes(app: Express): void {
  app.get(
    "/api/colors/settings/:guildId",
    requireAuth,
    requireGuildAccess,
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const stored = await repos.jsonDocumentRepo.getOrDefault(NS, guildId, {});
        res.json(mergeColorRolesSettings(stored));
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  app.post(
    "/api/colors/settings/update",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_colors"),
    async (req: Request, res: Response) => {
      try {
        const { guildId, settings } = req.body;
        if (!guildId) return res.status(400).json({ error: "Missing guildId" });
        const config = mergeColorRolesSettings({
          ...settings,
          updatedAt: new Date().toISOString(),
        });
        await repos.jsonDocumentRepo.save(NS, guildId, config);
        await auditGuildAction(req, guildId, "Updated color roles settings", config);
        res.json({ success: true, config });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  // Send the color panel to a channel — a REAL Discord message built from
  // the live settings (embed + up-to-25 color buttons in rows of 5).
  app.post(
    "/api/colors/panel/send",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_colors"),
    async (req: Request, res: Response) => {
      try {
        const { guildId, channelId } = req.body as {
          guildId: string;
          channelId: string;
        };
        if (!guildId || !channelId)
          return res.status(400).json({ error: "Missing guildId or channelId" });

        const config = mergeColorRolesSettings(
          await repos.jsonDocumentRepo.getOrDefault(NS, guildId, {}),
        );
        if (!config.enabled)
          return res.status(400).json({ error: "نظام الألوان معطل — فعّله من الأعلى أولاً" });
        if (config.customColors.length === 0)
          return res.status(400).json({ error: "لا توجد ألوان في اللوحة المخصصة" });

        let guildName = "السيرفر";
        try {
          guildName = (await fetchGuild(guildId))?.name || guildName;
        } catch { /* ok */ }

        const title =
          config.image.title || "ألوان السيرفر";
        const embed: Record<string, any> = {
          color: parseInt(String(config.image.titleColor || "#F59E0B").replace("#", ""), 16),
          title: `🎨 ${title}`,
          description: config.panel.message || undefined,
          footer: { text: `${guildName} • Dorx Color Roles` },
          timestamp: new Date().toISOString(),
        };
        if (config.image.backgroundType !== "transparent" && config.image.imageUrl) {
          if (config.image.backgroundType === "full_image") {
            embed.image = { url: config.image.imageUrl };
          } else {
            embed.thumbnail = { url: config.image.imageUrl };
          }
        }

        const rows: any[] = [];
        if (config.panel.type === "buttons") {
          const colors = config.customColors.slice(0, 25);
          for (let i = 0; i < colors.length; i += 5) {
            rows.push({
              type: 1,
              components: colors.slice(i, i + 5).map((hex, j) => ({
                type: 2,
                style: 2,
                custom_id: `cr:pick:${i + j + 1}`,
                label: `لون ${i + j + 1}`,
                emoji: { name: "🎨" },
              })),
            });
          }
        } else {
          embed.description = `${config.panel.message || ""}\n\nتفاعل بالرمز المناسب للون الذي تريده.`.trim();
        }

        const msg = await sendMessage(channelId, {
          embeds: [embed],
          ...(rows.length ? { components: rows } : {}),
        });
        await auditGuildAction(req, guildId, "Color panel sent", { channelId, messageId: msg?.id });
        res.json({ success: true, messageId: msg?.id });
      } catch (error: any) {
        res.status(502).json({ error: `تعذر إرسال اللوحة: ${error.message}` });
      }
    },
  );
}
