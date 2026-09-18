import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import {
  defaultGiveawaySettings,
  mergeGiveawaySettings,
  type GiveawaySettings,
  type GiveawayRecord,
} from "../../shared/config/giveaways-defaults.js";
import {
  sendMessage,
  editMessage,
  deleteMessage,
  addReaction,
  fetchReactionUsers,
  fetchMessage,
  sendDm,
  fetchGuild,
} from "../lib/discord-rest.js";

const SETTINGS_NS = "giveaways_settings";
const ACTIVE_DOC_NS = "giveaways";
const ACTIVE_DOC_ID = "active";
const ENDED_DOC_NS = "giveaways";
const ENDED_DOC_ID = "ended";

function gKey(guildId: string, messageId: string) {
  return `${guildId}_${messageId}`;
}

async function loadActiveGiveaways(): Promise<Record<string, any>> {
  return repos.jsonDocumentRepo.getOrDefault(ACTIVE_DOC_NS, ACTIVE_DOC_ID, {});
}

async function saveActiveGiveaways(data: Record<string, any>): Promise<void> {
  await repos.jsonDocumentRepo.save(ACTIVE_DOC_NS, ACTIVE_DOC_ID, data);
}

async function loadEndedGiveaways(): Promise<Record<string, any>> {
  return repos.jsonDocumentRepo.getOrDefault(ENDED_DOC_NS, ENDED_DOC_ID, {});
}

async function saveEndedGiveaways(data: Record<string, any>): Promise<void> {
  await repos.jsonDocumentRepo.save(ENDED_DOC_NS, ENDED_DOC_ID, data);
}

function hexColor(hex: string | undefined, fallback = 0x5865f2): number {
  const n = parseInt(String(hex || "").replace("#", ""), 16);
  return Number.isFinite(n) ? n : fallback;
}

function renderGiveawayTemplate(
  tpl: string,
  vars: { prize: string; winners: number; endsAt: string; host: string; channel?: string },
): string {
  if (!tpl) return "";
  return tpl
    .split("{prize}").join(vars.prize)
    .split("{winners}").join(String(vars.winners))
    .split("{endsAt}").join(vars.endsAt)
    .split("{host}").join(vars.host)
    .split("{channel}").join(vars.channel || "");
}

function buildGiveawayMessage(
  settings: GiveawaySettings,
  g: { prize: string; winnersCount: number; endsAt: string; hostTag?: string },
  guildName = "",
) {
  const tpl = settings.messageTemplate;
  const endsAtUnix = Math.floor(new Date(g.endsAt).getTime() / 1000);
  const endsAtDiscord = `<t:${endsAtUnix}:R> (<t:${endsAtUnix}:f>)`;
  const host = g.hostTag || "الإدارة";

  const renderedTitle = renderGiveawayTemplate(tpl.title, {
    prize: g.prize,
    winners: g.winnersCount,
    endsAt: endsAtDiscord,
    host,
  });

  const renderedDesc = renderGiveawayTemplate(tpl.description, {
    prize: g.prize,
    winners: g.winnersCount,
    endsAt: endsAtDiscord,
    host,
  });

  const renderedFooter = renderGiveawayTemplate(tpl.footerText, {
    prize: g.prize,
    winners: g.winnersCount,
    endsAt: endsAtDiscord,
    host,
  });

  const color = hexColor(tpl.color || settings.colors.active);
  const ping = settings.features.pingEveryone ? "@everyone\n" : "";

  if (tpl.mode === "text_only") {
    return {
      content: `${ping}🎉 **${renderedTitle}**\n\n${renderedDesc}\n\n*${renderedFooter}*`,
    };
  }

  if (tpl.mode === "image_only") {
    return {
      content: `${ping}🎉 **${renderedTitle}**\n${renderedDesc}`,
      embeds: tpl.imageUrl ? [{ image: { url: tpl.imageUrl } }] : [],
    };
  }

  // Classic or V2 embed
  const embed: Record<string, any> = {
    title: renderedTitle,
    description: renderedDesc,
    color,
    timestamp: g.endsAt,
    footer: { text: renderedFooter || `ينتهي في • ${guildName}` },
  };

  if (tpl.imageUrl) {
    embed.image = { url: tpl.imageUrl };
  }

  return {
    content: ping ? ping.trim() : undefined,
    embeds: [embed],
  };
}

export function registerGiveawaysRoutes(app: Express): void {
  // ── 1. GET Settings ───────────────────────────────────────────────────
  app.get(
    "/api/giveaways/settings/:guildId",
    requireAuth,
    requireGuildAccess,
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const stored = await repos.jsonDocumentRepo.getOrDefault(
          SETTINGS_NS,
          guildId,
          {},
        );
        res.json(mergeGiveawaySettings(stored));
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  // ── 2. POST Settings Update ───────────────────────────────────────────
  app.post(
    "/api/giveaways/settings/update",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_giveaways"),
    async (req: Request, res: Response) => {
      try {
        const { guildId, settings } = req.body;
        if (!guildId) return res.status(400).json({ error: "Missing guildId" });

        const config = mergeGiveawaySettings({
          ...settings,
          updatedAt: new Date().toISOString(),
        });
        await repos.jsonDocumentRepo.save(SETTINGS_NS, guildId, config);

        await auditGuildAction(req, guildId, "Updated giveaway settings", config);
        res.json({ success: true, config });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  // ── 3. GET Overview / Data ────────────────────────────────────────────
  app.get(
    "/api/giveaways/data/:guildId",
    requireAuth,
    requireGuildAccess,
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const settings = mergeGiveawaySettings(
          await repos.jsonDocumentRepo.getOrDefault(SETTINGS_NS, guildId, {}),
        );

        const allActive = await loadActiveGiveaways();
        const allEnded = await loadEndedGiveaways();

        const activeList: GiveawayRecord[] = [];
        for (const [k, v] of Object.entries(allActive)) {
          if (k.startsWith(`${guildId}_`) && v) {
            activeList.push({
              id: v.messageId || k.split("_")[1],
              guildId: v.guildId || guildId,
              channelId: v.channelId,
              messageId: v.messageId || k.split("_")[1],
              prize: v.prize || "جائزة",
              winnersCount: v.winnersCount || v.winners || 1,
              endsAt: v.endsAt || new Date().toISOString(),
              createdAt: v.createdAt || new Date().toISOString(),
              hostId: v.hostId,
              hostTag: v.hostTag,
              requiredRoleId: v.requiredRoleId || null,
              status: "active",
              participantsCount: v.participantsCount || 0,
            });
          }
        }
        activeList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        const endedList: GiveawayRecord[] = [];
        for (const [k, v] of Object.entries(allEnded)) {
          if (k.startsWith(`${guildId}_`) && v) {
            endedList.push({
              id: v.messageId || k.split("_")[1],
              guildId: v.guildId || guildId,
              channelId: v.channelId,
              messageId: v.messageId || k.split("_")[1],
              prize: v.prize || "جائزة",
              winnersCount: v.winnersCount || v.winners || 1,
              endsAt: v.endsAt || new Date().toISOString(),
              createdAt: v.createdAt || new Date().toISOString(),
              endedAt: v.endedAt,
              hostId: v.hostId,
              hostTag: v.hostTag,
              requiredRoleId: v.requiredRoleId || null,
              status: "ended",
              winners: v.winners || [],
              participantsCount: v.participantsCount || 0,
            });
          }
        }
        endedList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        const totalWinnersCount = endedList.reduce(
          (acc, cur) => acc + (Array.isArray(cur.winners) ? cur.winners.length : cur.winnersCount || 0),
          0,
        );

        res.json({
          enabled: settings.enabled,
          settings,
          active: activeList,
          ended: endedList,
          stats: {
            total: activeList.length + endedList.length,
            active: activeList.length,
            ended: endedList.length,
            winners: totalWinnersCount,
          },
        });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  // ── 4. POST Start Giveaway ────────────────────────────────────────────
  app.post(
    "/api/giveaways/start",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_giveaways"),
    async (req: Request, res: Response) => {
      try {
        const {
          guildId,
          channelId,
          prize,
          durationMinutes = 60,
          winnersCount = 1,
          requiredRoleId,
        } = req.body;

        if (!guildId || !channelId || !prize) {
          return res.status(400).json({ error: "Missing required fields (guildId, channelId, prize)" });
        }

        const settings = mergeGiveawaySettings(
          await repos.jsonDocumentRepo.getOrDefault(SETTINGS_NS, guildId, {}),
        );

        let guildName = "";
        try {
          const g = await fetchGuild(guildId);
          guildName = g.name;
        } catch {}

        const duration = Math.max(1, Number(durationMinutes) || 60);
        const winners = Math.max(1, Number(winnersCount) || 1);
        const endsAt = new Date(Date.now() + duration * 60 * 1000).toISOString();

        const user = (req as any).user;
        const hostTag = user?.username || user?.tag || "Dashboard";
        const hostId = user?.discordId || user?.id;

        const payload = buildGiveawayMessage(
          settings,
          {
            prize,
            winnersCount: winners,
            endsAt,
            hostTag,
          },
          guildName,
        );

        // Send public message to Discord
        const discordMsg = await sendMessage(channelId, payload);
        if (!discordMsg?.id) {
          throw new Error("Failed to post giveaway message to Discord channel");
        }

        // Add reaction emoji
        const emoji = settings.defaults.emoji || "🎉";
        try {
          await addReaction(channelId, discordMsg.id, emoji);
        } catch (e: any) {
          console.warn("[Giveaway] Failed to add reaction:", e.message);
        }

        const key = gKey(guildId, discordMsg.id);
        const allActive = await loadActiveGiveaways();

        const record: GiveawayRecord = {
          id: discordMsg.id,
          guildId,
          channelId,
          messageId: discordMsg.id,
          prize,
          winnersCount: winners,
          endsAt,
          createdAt: new Date().toISOString(),
          hostId,
          hostTag,
          requiredRoleId: requiredRoleId || null,
          status: "active",
        };

        allActive[key] = {
          ...record,
          winners: winners, // bot compat
        };
        await saveActiveGiveaways(allActive);

        await auditGuildAction(req, guildId, `Started giveaway: ${prize}`, record);
        res.json({ success: true, giveaway: record });
      } catch (error: any) {
        console.error("[Giveaways] start error:", error);
        res.status(500).json({ error: error.message });
      }
    },
  );

  // ── 5. POST End Giveaway Early / Pick Winners ──────────────────────────
  app.post(
    "/api/giveaways/end",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_giveaways"),
    async (req: Request, res: Response) => {
      try {
        const { guildId, messageId } = req.body;
        if (!guildId || !messageId) {
          return res.status(400).json({ error: "Missing guildId or messageId" });
        }

        const key = gKey(guildId, messageId);
        const allActive = await loadActiveGiveaways();
        const g = allActive[key];

        if (!g) {
          return res.status(404).json({ error: "Giveaway not found or already ended" });
        }

        const settings = mergeGiveawaySettings(
          await repos.jsonDocumentRepo.getOrDefault(SETTINGS_NS, guildId, {}),
        );

        const emoji = settings.defaults.emoji || "🎉";
        let entries: Array<{ id: string; username: string; avatar?: string }> = [];

        try {
          const rawUsers = await fetchReactionUsers(g.channelId, messageId, emoji, 100);
          entries = rawUsers
            .filter((u) => !u.bot)
            .map((u) => ({
              id: u.id,
              username: u.username,
              avatar: u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png` : undefined,
            }));
        } catch (e: any) {
          console.warn("[Giveaway] Failed to fetch reaction users:", e.message);
        }

        const targetWinnersCount = Math.min(g.winnersCount || g.winners || 1, entries.length);
        const winners: Array<{ id: string; username: string; avatar?: string }> = [];

        const pool = [...entries];
        for (let i = 0; i < targetWinnersCount; i++) {
          if (pool.length === 0) break;
          const idx = Math.floor(Math.random() * pool.length);
          winners.push(pool.splice(idx, 1)[0]);
        }

        const winnerMentions = winners.length > 0
          ? winners.map((w) => `<@${w.id}>`).join(", ")
          : "لا يوجد فائزون";

        // Edit original message to ended state
        const endedEmbed = {
          title: `🎊 انتهى السحب على: ${g.prize}!`,
          description: `🎁 **الجائزة:** ${g.prize}\n👥 **الفائزون:** ${winnerMentions}\n📊 **عدد المشاركين:** ${entries.length}`,
          color: hexColor(settings.colors.ended, 0x71717a),
          timestamp: new Date().toISOString(),
          footer: { text: "انتهى السحب • دوركس بوت" },
        };

        try {
          await editMessage(g.channelId, messageId, {
            content: `🎊 **انتهى السحب!** 🎊\n**الجائزة:** ${g.prize}\n**الفائزون:** ${winnerMentions}`,
            embeds: [endedEmbed],
          });
        } catch (e: any) {
          console.warn("[Giveaway] Failed to edit giveaway message:", e.message);
        }

        // Post announcement in channel
        try {
          if (winners.length > 0) {
            await sendMessage(
              g.channelId,
              `🎉 **ألف مبروك للفائزين!** ${winnerMentions} فزتم بـ **${g.prize}**! 🎁`,
            );
          } else {
            await sendMessage(
              g.channelId,
              `😔 **للأسف لم يشارك أحد في السحب على ${g.prize}**`,
            );
          }
        } catch (e: any) {
          console.warn("[Giveaway] Failed to send winners message:", e.message);
        }

        // If configured, post to logs channel
        if (settings.channels.logs && settings.channels.logs !== g.channelId) {
          try {
            await sendMessage(settings.channels.logs, {
              embeds: [
                {
                  title: `🏆 نتائج السحب: ${g.prize}`,
                  description: `**القناة:** <#${g.channelId}>\n**الفائزون:** ${winnerMentions}\n**المشاركون:** ${entries.length}`,
                  color: hexColor(settings.colors.ended, 0x71717a),
                  timestamp: new Date().toISOString(),
                },
              ],
            });
          } catch {}
        }

        // DM winners if enabled
        if (settings.features.dmWinners && winners.length > 0) {
          for (const w of winners) {
            try {
              await sendDm(
                w.id,
                `🎉 **تهانينا!** لقد فزت في السحب على **${g.prize}** في السيرفر! تواصل مع الإدارة لاستلام جائزتك.`,
              );
            } catch {}
          }
        }

        // Move to ended document
        const endedRecord: GiveawayRecord = {
          ...g,
          status: "ended",
          endedAt: new Date().toISOString(),
          winners,
          participantsCount: entries.length,
        };

        delete allActive[key];
        await saveActiveGiveaways(allActive);

        const allEnded = await loadEndedGiveaways();
        allEnded[key] = endedRecord;
        await saveEndedGiveaways(allEnded);

        await auditGuildAction(req, guildId, `Ended giveaway early: ${g.prize}`, endedRecord);
        res.json({ success: true, record: endedRecord, winners });
      } catch (error: any) {
        console.error("[Giveaways] end error:", error);
        res.status(500).json({ error: error.message });
      }
    },
  );

  // ── 6. POST Reroll Winner ─────────────────────────────────────────────
  app.post(
    "/api/giveaways/reroll",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_giveaways"),
    async (req: Request, res: Response) => {
      try {
        const { guildId, messageId } = req.body;
        if (!guildId || !messageId) {
          return res.status(400).json({ error: "Missing guildId or messageId" });
        }

        const key = gKey(guildId, messageId);
        const allEnded = await loadEndedGiveaways();
        const allActive = await loadActiveGiveaways();
        const g = allEnded[key] || allActive[key];

        if (!g) {
          return res.status(404).json({ error: "Giveaway record not found" });
        }

        const settings = mergeGiveawaySettings(
          await repos.jsonDocumentRepo.getOrDefault(SETTINGS_NS, guildId, {}),
        );

        const emoji = settings.defaults.emoji || "🎉";
        const rawUsers = await fetchReactionUsers(g.channelId, messageId, emoji, 100);
        const entries = rawUsers
          .filter((u) => !u.bot)
          .map((u) => ({
            id: u.id,
            username: u.username,
            avatar: u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png` : undefined,
          }));

        if (!entries.length) {
          return res.status(400).json({ error: "لا يوجد متسابقون لإعادة السحب" });
        }

        const newWinner = entries[Math.floor(Math.random() * entries.length)];

        // Post announcement
        try {
          await sendMessage(
            g.channelId,
            `🎲 **إعادة السحب!** الفائز الجديد بـ **${g.prize}** هو <@${newWinner.id}>! 🎉`,
          );
        } catch (e: any) {
          console.warn("[Giveaway] Failed to send reroll message:", e.message);
        }

        // Update record if in ended
        if (allEnded[key]) {
          allEnded[key].winners = [newWinner];
          await saveEndedGiveaways(allEnded);
        }

        await auditGuildAction(req, guildId, `Rerolled giveaway: ${g.prize}`, { newWinner });
        res.json({ success: true, newWinner });
      } catch (error: any) {
        console.error("[Giveaways] reroll error:", error);
        res.status(500).json({ error: error.message });
      }
    },
  );

  // ── 7. DELETE Giveaway ────────────────────────────────────────────────
  app.delete(
    "/api/giveaways/:guildId/:messageId",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_giveaways"),
    async (req: Request, res: Response) => {
      try {
        const { guildId, messageId } = req.params;
        const key = gKey(guildId, messageId);

        const allActive = await loadActiveGiveaways();
        const allEnded = await loadEndedGiveaways();
        const target = allActive[key] || allEnded[key];

        if (target?.channelId && messageId) {
          try {
            await deleteMessage(target.channelId, messageId);
          } catch (e: any) {
            console.warn("[Giveaway] Failed to delete Discord message:", e.message);
          }
        }

        delete allActive[key];
        await saveActiveGiveaways(allActive);

        delete allEnded[key];
        await saveEndedGiveaways(allEnded);

        await auditGuildAction(req, guildId, `Deleted giveaway: ${messageId}`);
        res.json({ success: true });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );
}
