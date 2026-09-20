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

/**
 * Resolve the actual document keys of a giveaway.
 *
 * Giveaways created from the bot use `${guildId}_${timestamp}` keys (the
 * messageId is only stored inside the record), so a key built from the
 * messageId never matches and deletions silently did nothing. This scans the
 * record values for a matching messageId instead, with the literal key as a
 * legacy fallback.
 */
async function resolveGiveawayKeys(
  guildId: string,
  messageId: string,
): Promise<{ activeKeys: string[]; endedKeys: string[]; records: Record<string, any>[] }> {
  const allActive = await loadActiveGiveaways();
  const allEnded = await loadEndedGiveaways();

  const matches = (v: any) =>
    v && String(v.messageId || "") === String(messageId) &&
    (!v.guildId || String(v.guildId) === String(guildId));

  const activeKeys = Object.entries(allActive)
    .filter(([k, v]) => k === gKey(guildId, messageId) || (k.startsWith(`${guildId}_`) && matches(v)))
    .map(([k]) => k);
  const endedKeys = Object.entries(allEnded)
    .filter(([k, v]) => k === gKey(guildId, messageId) || (k.startsWith(`${guildId}_`) && matches(v)))
    .map(([k]) => k);

  const records: Record<string, any>[] = [
    ...activeKeys.map((k) => allActive[k]),
    ...endedKeys.map((k) => allEnded[k]),
  ].filter(Boolean);

  return { activeKeys, endedKeys, records };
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

/** Recursively substitute `{placeholder}` tokens across a raw Components V2 tree. */
function applyTreePlaceholders(node: unknown, vars: Record<string, string>): unknown {
  if (typeof node === "string") {
    let out = node;
    for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(v);
    return out;
  }
  if (Array.isArray(node)) return node.map((n) => applyTreePlaceholders(n, vars));
  if (node && typeof node === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      out[k] = applyTreePlaceholders(v, vars);
    }
    return out;
  }
  return node;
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

  const vars: Record<string, string> = {
    prize: g.prize,
    winners: String(g.winnersCount),
    winners_count: String(g.winnersCount),
    endsAt: endsAtDiscord,
    ends_at_relative: `<t:${endsAtUnix}:R>`,
    ends_at_full: `<t:${endsAtUnix}:f>`,
    host,
    channel: guildName,
  };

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

  // Real Components V2 message when the dashboard authored a tree.
  if (tpl.mode === "v2" && tpl.componentsV2?.components?.length) {
    const tree = applyTreePlaceholders(
      JSON.parse(JSON.stringify(tpl.componentsV2)),
      vars,
    ) as { components: any[] };
    const container = tree.components.find((c) => c?.type === 17);
    if (container) {
      if (settings.features.pingEveryone) {
        container.components = [{ type: 10, content: "@everyone" }, ...(container.components || [])];
      }
      return {
        flags: 1 << 15,
        components: [container],
      };
    }
  }

  if (tpl.mode === "text_only") {
    const content = (tpl.content || "").trim();
    return {
      content: content
        ? `${ping}${renderGiveawayTemplate(content, {
            prize: g.prize,
            winners: g.winnersCount,
            endsAt: endsAtDiscord,
            host,
          })}`
        : `${ping}🎉 **${renderedTitle}**\n\n${renderedDesc}\n\n*${renderedFooter}*`,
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

        // Normalize a record of either schema (dashboard `endsAt` ISO string
        // or bot `endTime` ms epoch) into the shape the dashboard expects.
        const normalize = (v: any, k: string, status: "active" | "ended"): GiveawayRecord => ({
          id: v.messageId || k.split("_")[1],
          guildId: v.guildId || guildId,
          channelId: v.channelId,
          messageId: v.messageId || k.split("_")[1],
          prize: v.prize || "جائزة",
          winnersCount: v.winnersCount || v.winners || 1,
          endsAt:
            v.endsAt ||
            (v.endTime ? new Date(Number(v.endTime)).toISOString() : new Date().toISOString()),
          createdAt: v.createdAt || new Date().toISOString(),
          endedAt: v.endedAt,
          hostId: v.hostId || v.hostedBy,
          hostTag: v.hostTag,
          requiredRoleId: v.requiredRoleId || null,
          status,
          ...(status === "ended" ? { winners: v.winners || [] } : {}),
          participantsCount:
            v.participantsCount ??
            (Array.isArray(v.participants) ? v.participants.length : 0),
        });

        const activeList: GiveawayRecord[] = [];
        const driftedEnded: Array<[string, any]> = [];
        for (const [k, v] of Object.entries(allActive)) {
          if (k.startsWith(`${guildId}_`) && v) {
            // Giveaways the bot ended in place (ended: true, record left in the
            // active document) belong to the ended list, not the active one.
            if (v.ended === true) {
              driftedEnded.push([k, v]);
              continue;
            }
            activeList.push(normalize(v, k, "active"));
          }
        }
        activeList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        const endedList: GiveawayRecord[] = [];
        for (const [k, v] of Object.entries(allEnded)) {
          if (k.startsWith(`${guildId}_`) && v) {
            endedList.push(normalize(v, k, "ended"));
          }
        }
        for (const [k, v] of driftedEnded) {
          endedList.push(normalize({ ...v, endedAt: v.endedAt || (v.endTime ? new Date(Number(v.endTime)).toISOString() : undefined) }, k, "ended"));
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

        const { activeKeys, records } = await resolveGiveawayKeys(guildId, messageId);
        const g = records.find((r) => r);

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

        // Remove every matching record from the active document (handles both
        // dashboard keys and the bot's timestamp keys)
        const allActive = await loadActiveGiveaways();
        for (const k of activeKeys) {
          delete allActive[k];
        }
        await saveActiveGiveaways(allActive);

        // Move to ended document
        const endedRecord: GiveawayRecord = {
          ...g,
          status: "ended",
          endedAt: new Date().toISOString(),
          winners,
          participantsCount: entries.length,
        };

        const key = gKey(guildId, messageId);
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

        const { records } = await resolveGiveawayKeys(guildId, messageId);
        const g = records.find((r) => r);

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

        // Update the stored record's winners when it lives in the ended doc
        const { endedKeys } = await resolveGiveawayKeys(guildId, messageId);
        if (endedKeys.length > 0) {
          const allEnded = await loadEndedGiveaways();
          for (const k of endedKeys) {
            if (allEnded[k]) allEnded[k].winners = [newWinner];
          }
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
        const { activeKeys, endedKeys, records } = await resolveGiveawayKeys(
          guildId,
          messageId,
        );

        // Delete the Discord message of every matched record (best-effort)
        for (const r of records) {
          if (r?.channelId && r?.messageId) {
            try {
              await deleteMessage(r.channelId, r.messageId);
            } catch (e: any) {
              console.warn("[Giveaway] Failed to delete Discord message:", e.message);
            }
          }
        }
        if (records.length === 0) {
          // Nothing matched in the documents — record it and return success so
          // the dashboard entry disappears once the lists re-render.
          console.warn("[Giveaway] Delete: no matching records for", messageId);
        }

        // Remove every matching record (dashboard keys + bot timestamp keys)
        if (activeKeys.length > 0) {
          const allActive = await loadActiveGiveaways();
          for (const k of activeKeys) delete allActive[k];
          await saveActiveGiveaways(allActive);
        }
        if (endedKeys.length > 0) {
          const allEnded = await loadEndedGiveaways();
          for (const k of endedKeys) delete allEnded[k];
          await saveEndedGiveaways(allEnded);
        }

        await auditGuildAction(req, guildId, `Deleted giveaway: ${messageId}`, {
          activeKeys,
          endedKeys,
        });
        res.json({ success: true, deleted: activeKeys.length + endedKeys.length });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );
}
