import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import { mergeSuggestionSettings } from "../../shared/config/suggestions-defaults.js";
import type { SuggestionSettings, SuggestionStatus } from "../../shared/config/suggestions-defaults.js";
import {
  buildSuggestionEmbedJson,
  voteRowsJson,
  renderTemplate,
  editMessage,
  sendMessage,
  addReaction,
  startThreadFromMessage,
  lockThread,
  sendDm,
  fetchGuild,
  fetchMessage,
  STATUS_AR,
  STATUS_EMOJI,
  type SuggestionRecord,
  type ReviewRecord,
} from "../lib/discord-rest.js";

// Suggestions system — settings + management. One jsonb document per guild
// stored through the shared jsonDocumentRepo (key "suggestions_settings"),
// same pattern as server logs config. Runtime records live under the
// "suggestions" key (written by the bot); the dashboard reads them here.
const SETTINGS_NS = "suggestions_settings";
const DATA_NS = "suggestions";

const VALID_STATUSES: SuggestionStatus[] = [
  "pending",
  "approved",
  "denied",
  "implemented",
  "considering",
];

async function loadData(guildId: string) {
  const raw =
    (await repos.jsonDocumentRepo.getOrDefault(DATA_NS, guildId, {})) || {};
  return {
    counter: typeof raw.counter === "number" ? raw.counter : 0,
    suggestions:
      raw.suggestions && typeof raw.suggestions === "object" ? raw.suggestions : {},
    reviews: raw.reviews && typeof raw.reviews === "object" ? raw.reviews : {},
    cooldowns:
      raw.cooldowns && typeof raw.cooldowns === "object" ? raw.cooldowns : {},
  };
}

function pruneData(data: {
  counter: number;
  suggestions: Record<string, SuggestionRecord>;
  reviews: Record<string, ReviewRecord>;
  cooldowns: Record<string, unknown>;
}) {
  const trimObj = (obj: any, cap: number) => {
    const keys = Object.keys(obj);
    if (keys.length <= cap) return obj;
    return Object.fromEntries(
      keys
        .sort((a, b) => (obj[a]?.createdAt || "").localeCompare(obj[b]?.createdAt || ""))
        .slice(-cap)
        .map((k) => [k, obj[k]]),
    );
  };
  data.suggestions = trimObj(data.suggestions, 200);
  data.reviews = trimObj(data.reviews, 100);
  return data;
}

export function registerSuggestionsRoutes(app: Express): void {
  // Read per-guild suggestions settings
  app.get(
    "/api/suggestions/settings/:guildId",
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
        res.json(mergeSuggestionSettings(stored));
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  // Save per-guild suggestions settings
  app.post(
    "/api/suggestions/settings/update",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_suggestions"),
    async (req: Request, res: Response) => {
      try {
        const { guildId, settings } = req.body;
        if (!guildId) return res.status(400).json({ error: "Missing guildId" });

        const config = mergeSuggestionSettings({
          ...settings,
          updatedAt: new Date().toISOString(),
        });
        await repos.jsonDocumentRepo.save(SETTINGS_NS, guildId, config);

        await auditGuildAction(req, guildId, "Updated suggestions settings", config);
        res.json({ success: true, config });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  // ── Management data: published suggestions + pending reviews ─────────
  app.get(
    "/api/suggestions/data/:guildId",
    requireAuth,
    requireGuildAccess,
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const settings = mergeSuggestionSettings(
          await repos.jsonDocumentRepo.getOrDefault(SETTINGS_NS, guildId, {}),
        );
        const data = await loadData(guildId);
        const suggestions = Object.entries(
          data.suggestions as Record<string, SuggestionRecord>,
        )
          .map(([messageId, rec]) => ({ ...rec, messageId }))
          .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
        const reviews = Object.entries(
          data.reviews as Record<string, ReviewRecord>,
        )
          .map(([reviewId, rec]) => ({ ...rec, reviewId }))
          .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
        res.json({
          enabled: settings.enabled,
          counter: data.counter,
          suggestions,
          reviews,
        });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  // ── Change a suggestion's status from the dashboard ──────────────────
  // DB first, then mirror the bot's pipeline over REST: edit the public
  // embed IN PLACE (never a new message in the suggestions room), lock the
  // thread per auto-actions, DM the author, and write the audit line into
  // the configured LOG channel only.
  app.post(
    "/api/suggestions/status/update",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_suggestions"),
    async (req: Request, res: Response) => {
      try {
        const { guildId, messageId, status } = req.body as {
          guildId: string;
          messageId: string;
          status: SuggestionStatus;
        };
        if (!guildId || !messageId)
          return res.status(400).json({ error: "Missing guildId or messageId" });
        if (!VALID_STATUSES.includes(status))
          return res.status(400).json({ error: "Invalid status" });

        const settings = mergeSuggestionSettings(
          await repos.jsonDocumentRepo.getOrDefault(SETTINGS_NS, guildId, {}),
        );
        const data = await loadData(guildId);
        const record = (data.suggestions as Record<string, SuggestionRecord>)[
          messageId
        ];
        if (!record)
          return res.status(404).json({ error: "Suggestion not found" });

        const oldStatus = record.status;
        const actorId = (req.user as any)?.discordId || (req.user as any)?.id || "";
        const actorTag = (req.user as any)?.username || (req.user as any)?.display_name || "لوحة التحكم";
        record.status = status;
        await repos.jsonDocumentRepo.save(DATA_NS, guildId, pruneData(data as any));

        // Discord pipeline — each step best-effort, reported per-step.
        const discord = {
          embedEdited: false,
          threadLocked: false,
          dmSent: false,
          logged: false,
        };
        let guildName = "";
        try {
          guildName = (await fetchGuild(guildId))?.name || "";
        } catch { /* embed renders fine without the guild name */ }

        if (record.messageId && settings.channels.suggestions) {
          try {
            await editMessage(
              settings.channels.suggestions,
              record.messageId,
              {
                embeds: [buildSuggestionEmbedJson(guildName, settings, record)],
                components: voteRowsJson(settings, record),
              },
            );
            discord.embedEdited = true;
          } catch { /* reported below */ }
        }

        if (record.threadId) {
          const shouldLock =
            (status === "approved" && settings.autoActions.lockOnApprove) ||
            (status === "denied" && settings.autoActions.lockOnDeny);
          if (shouldLock) {
            try {
              await lockThread(record.threadId);
              discord.threadLocked = true;
            } catch { /* reported below */ }
          }
        }

        if (
          settings.features.dmUpdates &&
          settings.notifications.onStatusChange &&
          !record.anonymous
        ) {
          try {
            const text = renderTemplate(settings.templates?.[status] || "", {
              user: `<@${record.authorId}>`,
              number: record.id,
              content: record.content,
              server: guildName,
              votes: record.votes?.up?.length || 0,
            }).replaceAll(`<@${record.authorId}>`, record.authorTag || "عضو");
            await sendDm(
              record.authorId,
              `📬 تحديث على اقتراحك في **${guildName}**:\n${text}`,
            );
            discord.dmSent = true;
          } catch { /* reported below */ }
        }

        // Audit line — LOG channel ONLY (never the suggestions room).
        if (settings.channels.logs) {
          try {
            await sendMessage(settings.channels.logs, {
              embeds: [
                {
                  color: parseInt(
                    String(settings.colors?.[status] || "#F59E0B").replace("#", ""),
                    16,
                  ),
                  title: `تغيّر حالة الاقتراح #${record.id}`,
                  description:
                    `${STATUS_EMOJI[oldStatus]} ${STATUS_AR[oldStatus]} ← ${STATUS_EMOJI[status]} **${STATUS_AR[status]}**\n` +
                    `بواسطة <@${actorId}> من لوحة التحكم`,
                  timestamp: new Date().toISOString(),
                },
              ],
            });
            discord.logged = true;
          } catch { /* reported below */ }
        }

        await auditGuildAction(req, guildId, `Suggestion #${record.id} status → ${status}`, {
          messageId,
          oldStatus,
          newStatus: status,
          actorTag,
          discord,
        });

        res.json({ success: true, record, discord, oldStatus });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  // ── Resolve a review-queue card from the dashboard ───────────────────
  // approve → publish the suggestion (mirror of the bot's postSuggestion),
  // deny → reject it. The review card in the review channel is recolored
  // and its buttons are removed; the audit line goes to the LOG channel.
  app.post(
    "/api/suggestions/review/resolve",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_suggestions"),
    async (req: Request, res: Response) => {
      try {
        const { guildId, reviewId, action } = req.body as {
          guildId: string;
          reviewId: string;
          action: "approve" | "deny";
        };
        if (!guildId || !reviewId || !["approve", "deny"].includes(action))
          return res.status(400).json({ error: "Missing or invalid parameters" });

        const settings = mergeSuggestionSettings(
          await repos.jsonDocumentRepo.getOrDefault(SETTINGS_NS, guildId, {}),
        );
        const data = await loadData(guildId);
        const review = (data.reviews as Record<string, ReviewRecord>)[reviewId];
        if (!review) return res.status(404).json({ error: "Review not found" });

        const actorId = (req.user as any)?.discordId || (req.user as any)?.id || "";
        const discord = { published: false, cardUpdated: false, dmSent: false, logged: false };
        let guildName = "";
        try {
          guildName = (await fetchGuild(guildId))?.name || "";
        } catch { /* ok */ }

        if (action === "deny") {
          delete (data.reviews as Record<string, ReviewRecord>)[reviewId];
          await repos.jsonDocumentRepo.save(DATA_NS, guildId, pruneData(data as any));

          if (review.messageId && settings.channels.review) {
            try {
              const original = await fetchMessage(
                settings.channels.review,
                review.messageId,
              ).catch(() => null);
              await editMessage(settings.channels.review, review.messageId, {
                embeds: [
                  {
                    color: parseInt(String(settings.colors?.denied || "#EF4444").replace("#", ""), 16),
                    title: "❌ تم رفض الاقتراح",
                    description: original?.embeds?.[0]?.description || review.content.slice(0, 4000),
                    footer: { text: `بواسطة ${actorId ? "لوحة التحكم" : "لوحة التحكم"}` },
                    timestamp: new Date().toISOString(),
                  },
                ],
                components: [],
              });
              discord.cardUpdated = true;
            } catch { /* reported below */ }
          }

          if (settings.features.dmUpdates) {
            try {
              await sendDm(
                review.authorId,
                `📬 تم رفض اقتراحك في **${guildName}** من قبل فريق المراجعة.`,
              );
              discord.dmSent = true;
            } catch { /* ok */ }
          }

          if (settings.channels.logs) {
            try {
              await sendMessage(settings.channels.logs, {
                embeds: [
                  {
                    color: parseInt(String(settings.colors?.denied || "#EF4444").replace("#", ""), 16),
                    title: "رفض اقتراح قيد المراجعة",
                    description: `بواسطة <@${actorId}> من لوحة التحكم`,
                    timestamp: new Date().toISOString(),
                  },
                ],
              });
              discord.logged = true;
            } catch { /* ok */ }
          }

          await auditGuildAction(req, guildId, "Review denied from dashboard", { reviewId });
          return res.json({ success: true, action, discord });
        }

        // ── approve → publish ──
        data.counter += 1;
        const record: SuggestionRecord = {
          id: data.counter,
          messageId: null,
          threadId: null,
          authorId: review.authorId,
          authorTag: review.authorTag,
          avatar: review.avatar,
          anonymous: settings.features.anonymous,
          content: review.content,
          imageUrl: review.imageUrl,
          status: "pending",
          votes: { up: [], down: [] },
          createdAt: new Date().toISOString(),
          thresholdNotified: false,
        };

        let published = false;
        if (settings.channels.suggestions) {
          try {
            const msg = await sendMessage(settings.channels.suggestions, {
              embeds: [buildSuggestionEmbedJson(guildName, settings, record)],
              components: voteRowsJson(settings, record),
            });
            record.messageId = msg.id;
            published = true;
            discord.published = true;

            if (settings.features.threads) {
              try {
                const thread = await startThreadFromMessage(
                  settings.channels.suggestions,
                  msg.id,
                  `اقتراح #${record.id}`,
                );
                record.threadId = thread?.id || null;
              } catch {
                record.threadId = null;
              }
            }
            if (settings.voting.method === "reactions") {
              for (const emoji of (settings.voting.emojis || []).slice(0, 5)) {
                await addReaction(settings.channels.suggestions, msg.id, emoji).catch(() => {});
              }
            }
          } catch { /* published stays false */ }
        }

        if (!published) {
          // roll the counter back so numbering stays dense
          data.counter -= 1;
          await repos.jsonDocumentRepo.save(DATA_NS, guildId, pruneData(data as any));
          return res
            .status(502)
            .json({ error: "تعذر النشر — تحقق من قناة الاقتراحات وصلاحيات البوت" });
        }

        (data.suggestions as Record<string, SuggestionRecord>)[record.messageId!] = record;
        delete (data.reviews as Record<string, ReviewRecord>)[reviewId];
        await repos.jsonDocumentRepo.save(DATA_NS, guildId, pruneData(data as any));

        if (review.messageId && settings.channels.review) {
          try {
            const original = await fetchMessage(
              settings.channels.review,
              review.messageId,
            ).catch(() => null);
            await editMessage(settings.channels.review, review.messageId, {
              embeds: [
                {
                  color: parseInt(String(settings.colors?.approved || "#22C55E").replace("#", ""), 16),
                  title: `✅ تم نشر الاقتراح كاقتراح #${record.id}`,
                  description: original?.embeds?.[0]?.description || review.content.slice(0, 4000),
                  footer: { text: "بواسطة لوحة التحكم" },
                  timestamp: new Date().toISOString(),
                },
              ],
              components: [],
            });
            discord.cardUpdated = true;
          } catch { /* ok */ }
        }

        if (settings.channels.logs) {
          try {
            await sendMessage(settings.channels.logs, {
              embeds: [
                {
                  color: parseInt(String(settings.colors?.approved || "#22C55E").replace("#", ""), 16),
                  title: `قبول اقتراح من المراجعة → #${record.id}`,
                  description: `بواسطة <@${actorId}> من لوحة التحكم`,
                  timestamp: new Date().toISOString(),
                },
              ],
            });
            discord.logged = true;
          } catch { /* ok */ }
        }

        await auditGuildAction(req, guildId, `Review approved → suggestion #${record.id}`, {
          reviewId,
          messageId: record.messageId,
        });
        res.json({ success: true, action, record, discord });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );
}
