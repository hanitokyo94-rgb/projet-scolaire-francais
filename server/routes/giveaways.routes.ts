import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import {
  defaultGiveawaySettings,
  mergeGiveawaySettings,
  normalizeEntryMode,
  resolveEffectiveRequirements,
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
  fetchGuildMember,
  fetchGuildInvites,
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

function formatRequirementsMarkdown(reqs?: {
  minInvites?: number;
  minAccountAgeDays?: number;
  minServerDays?: number;
  requiredRoleId?: string | null;
}) {
  if (!reqs) return "";
  const lines: string[] = [];
  if (reqs.minInvites && reqs.minInvites > 0) {
    lines.push(`• ✉️ **الدعوات المطلوبة:** ${reqs.minInvites} دعوة أو أكثر`);
  }
  if (reqs.minAccountAgeDays && reqs.minAccountAgeDays > 0) {
    lines.push(`• ⏳ **عمر الحساب:** ${reqs.minAccountAgeDays} يوم على الأقل`);
  }
  if (reqs.minServerDays && reqs.minServerDays > 0) {
    lines.push(`• 🛡️ **التواجد في السيرفر:** ${reqs.minServerDays} يوم على الأقل`);
  }
  if (reqs.requiredRoleId) {
    lines.push(`• 🎖️ **الرتبة المطلوبة:** <@&${reqs.requiredRoleId}>`);
  }
  if (lines.length === 0) return "";
  return `\n\n📋 **شروط المشاركة في السحب:**\n${lines.join("\n")}`;
}

async function verifyCandidateEligibility(
  guildId: string,
  userId: string,
  requirements?: {
    minInvites?: number;
    minAccountAgeDays?: number;
    minServerDays?: number;
    requiredRoleId?: string | null;
  },
): Promise<{ eligible: boolean; reason?: string }> {
  if (!requirements) return { eligible: true };

  // 1. Account age check via snowflake
  if (requirements.minAccountAgeDays && requirements.minAccountAgeDays > 0) {
    try {
      const snowflake = BigInt(userId);
      const createdTs = Number((snowflake >> 22n) + 1420070400000n);
      const ageDays = (Date.now() - createdTs) / (1000 * 60 * 60 * 24);
      if (ageDays < requirements.minAccountAgeDays) {
        return {
          eligible: false,
          reason: `عمر الحساب بالديسكورد (${Math.floor(ageDays)} يوم) أقل من المطلوب (${requirements.minAccountAgeDays} يوم)`,
        };
      }
    } catch {}
  }

  // 2. Member join duration and role
  let member: any = null;
  try {
    member = await fetchGuildMember(guildId, userId);
  } catch {
    return { eligible: false, reason: "العضو لم يعد موجوداً في السيرفر" };
  }

  if (requirements.minServerDays && requirements.minServerDays > 0) {
    const joinedTs = member.joined_at ? new Date(member.joined_at).getTime() : Date.now();
    const serverDays = (Date.now() - joinedTs) / (1000 * 60 * 60 * 24);
    if (serverDays < requirements.minServerDays) {
      return {
        eligible: false,
        reason: `مدة التواجد بالسيرفر (${Math.floor(serverDays)} يوم) أقل من المطلوب (${requirements.minServerDays} يوم)`,
      };
    }
  }

  if (requirements.requiredRoleId) {
    const roles: string[] = Array.isArray(member.roles) ? member.roles : [];
    if (!roles.includes(requirements.requiredRoleId)) {
      return {
        eligible: false,
        reason: `لا يمتلك الرتبة المطلوبة <@&${requirements.requiredRoleId}>`,
      };
    }
  }

  // 3. Invites check
  if (requirements.minInvites && requirements.minInvites > 0) {
    let userInvites = 0;
    try {
      const invites = await fetchGuildInvites(guildId);
      if (Array.isArray(invites)) {
        userInvites = invites
          .filter((inv) => inv.inviter?.id === userId)
          .reduce((acc, cur) => acc + (cur.uses || 0), 0);
      }
    } catch {}

    if (userInvites < requirements.minInvites) {
      return {
        eligible: false,
        reason: `عدد الدعوات (${userInvites}) أقل من المطلوب (${requirements.minInvites} دعوة)`,
      };
    }
  }

  return { eligible: true };
}

/**
 * Parse a stored emoji (unicode or custom `<a?:name:id>` string from the
 * dashboard EmojiPicker) into Discord REST's `{ name, id }` shape — a custom
 * emoji string stuffed into `name` breaks the send.
 */
function parseEmojiField(emoji?: string | null): { name?: string; id?: string } | undefined {
  const v = (emoji || "").trim();
  if (!v) return undefined;
  const m = v.match(/^<a?:(.+?):(\d+)>$/);
  if (m) return { name: m[1], id: m[2] };
  return { name: v };
}

function buildGiveawayMessage(
  settings: GiveawaySettings,
  g: {
    prize: string;
    winnersCount: number;
    endsAt: string;
    hostTag?: string;
    requirements?: any;
    entryMode?: "reaction" | "button";
    participantsCount?: number;
  },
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

  let renderedDesc = renderGiveawayTemplate(tpl.description, {
    prize: g.prize,
    winners: g.winnersCount,
    endsAt: endsAtDiscord,
    host,
  });

  const reqsText = formatRequirementsMarkdown(g.requirements);
  if (reqsText) {
    renderedDesc += reqsText;
  }

  const renderedFooter = renderGiveawayTemplate(tpl.footerText, {
    prize: g.prize,
    winners: g.winnersCount,
    endsAt: endsAtDiscord,
    host,
  });

  const color = hexColor(tpl.color || settings.colors.active);
  const ping = settings.features.pingEveryone ? "@everyone\n" : "";

  // Entry button components — shown when the (normalized) entryMode is
  // 'button'. Legacy stored 'both' resolves to 'button' via normalizeEntryMode.
  // Fully customizable from the dashboard SetupTab (label / color / emoji).
  const buttonComponents =
    normalizeEntryMode(g.entryMode, "reaction") === "button"
      ? [
          {
            type: 1,
            components: [
              {
                type: 2,
                custom_id: "giveaway_entry",
                style:
                  ({ Primary: 1, Secondary: 2, Success: 3, Danger: 4 } as Record<string, number>)[
                    (settings.defaults as any).buttonColor
                  ] ?? 1,
                label: `${(settings.defaults as any).buttonLabel || "شارك في السحب"} (${g.participantsCount ?? 0})`,
                emoji: parseEmojiField(settings.defaults.emoji) ?? { name: "🎉" },
              },
              {
                type: 2,
                custom_id: "giveaway_participants",
                style: 2,
                label: `المشاركون (${g.participantsCount ?? 0})`,
                emoji: { name: "👥" },
              },
            ],
          },
        ]
      : [];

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
        components: [container, ...buttonComponents],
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
          })}${reqsText}`
        : `${ping}🎉 **${renderedTitle}**\n\n${renderedDesc}\n\n*${renderedFooter}*`,
      components: buttonComponents.length ? buttonComponents : undefined,
    };
  }

  if (tpl.mode === "image_only") {
    return {
      content: `${ping}🎉 **${renderedTitle}**\n${renderedDesc}`,
      embeds: tpl.imageUrl ? [{ image: { url: tpl.imageUrl } }] : [],
      components: buttonComponents.length ? buttonComponents : undefined,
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
    components: buttonComponents.length ? buttonComponents : undefined,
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
          requiredRoleId: v.requiredRoleId || v.requirements?.requiredRoleId || null,
          entryMode: normalizeEntryMode(v.entryMode, "reaction"),
          requirements: v.requirements,
          autoRerollIneligible: v.autoRerollIneligible !== undefined ? v.autoRerollIneligible : true,
          disqualified: v.disqualified || [],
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
          entryMode,
          requirements,
          autoRerollIneligible = true,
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

        // Entry mode: explicit request wins; otherwise honor the guild's
        // SetupTab default (previously hardcoded to "reaction", which ignored
        // the "Button only" setting — the root of the mode-mismatch bug).
        const resolvedEntryMode = normalizeEntryMode(
          entryMode ?? settings.defaults.entryMode,
          normalizeEntryMode(settings.defaults.entryMode, "reaction"),
        );

        // Merge requirements
        const mergedReqs: any = { ...(requirements || {}) };
        if (requiredRoleId && !mergedReqs.requiredRoleId) {
          mergedReqs.requiredRoleId = requiredRoleId;
        }

        const payload = buildGiveawayMessage(
          settings,
          {
            prize,
            winnersCount: winners,
            endsAt,
            hostTag,
            requirements: Object.keys(mergedReqs).length > 0 ? mergedReqs : undefined,
            entryMode: resolvedEntryMode,
          },
          guildName,
        );

        // Send public message to Discord
        const discordMsg = await sendMessage(channelId, payload);
        if (!discordMsg?.id) {
          throw new Error("Failed to post giveaway message to Discord channel");
        }

        // Add reaction emoji unless the giveaway is button-only
        if (resolvedEntryMode !== "button") {
          const emoji = settings.defaults.emoji || "🎉";
          try {
            await addReaction(channelId, discordMsg.id, emoji);
          } catch (e: any) {
            console.warn("[Giveaway] Failed to add reaction:", e.message);
          }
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
          requiredRoleId: mergedReqs.requiredRoleId || null,
          entryMode: resolvedEntryMode,
          requirements: Object.keys(mergedReqs).length > 0 ? mergedReqs : undefined,
          autoRerollIneligible: Boolean(autoRerollIneligible),
          status: "active",
        };

        allActive[key] = {
          ...record,
          winners: winners, // bot compat
        };
        await saveActiveGiveaways(allActive);

        // Schedule the end timer inside the bot process (fire-and-forget) so
        // the giveaway ends on time without needing a bot restart — the bot's
        // initGiveaways only runs at boot.
        const botProcess = (global as any).botProcess;
        if (botProcess?.send) {
          try {
            botProcess.send({
              type: "GIVEAWAY_TIMER",
              guildId,
              messageId: discordMsg.id,
              endTime: new Date(endsAt).getTime(),
            });
          } catch (e: any) {
            console.warn("[Giveaway] Failed to send GIVEAWAY_TIMER IPC:", e.message);
          }
        }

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
        const seenIds = new Set<string>();

        // Collect candidates from button participants
        if (Array.isArray(g.participants)) {
          for (const uid of g.participants) {
            if (uid && !seenIds.has(uid)) {
              seenIds.add(uid);
              entries.push({ id: uid, username: `<@${uid}>` });
            }
          }
        }

        // Collect candidates from reactions — NEVER for button-only giveaways
        // (stray reactions must not create entries when entryMode is button).
        const effectiveMode = normalizeEntryMode(g.entryMode, normalizeEntryMode(settings.defaults.entryMode, "reaction"));
        if (effectiveMode !== "button") {
          try {
            const rawUsers = await fetchReactionUsers(g.channelId, messageId, emoji, 100);
            for (const u of rawUsers) {
              if (!u.bot && !seenIds.has(u.id)) {
                seenIds.add(u.id);
                entries.push({
                  id: u.id,
                  username: u.username,
                  avatar: u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png` : undefined,
                });
              }
            }
          } catch (e: any) {
            console.warn("[Giveaway] Failed to fetch reaction users:", e.message);
          }
        }

        const targetWinnersCount = Math.min(g.winnersCount || g.winners || 1, entries.length);
        // Effective requirements: per-giveaway wins, else guild-wide SetupTab
        // protections + the global required entry role.
        const reqs = resolveEffectiveRequirements(g, settings);
        const autoReroll = g.autoRerollIneligible !== undefined
          ? g.autoRerollIneligible
          : (settings.features?.autoRerollIneligible ?? true);

        const pool = [...entries].sort(() => Math.random() - 0.5);
        const winners: Array<{ id: string; username: string; avatar?: string }> = [];
        const disqualified: Array<{ id: string; username: string; reason: string }> = [];

        while (pool.length > 0 && winners.length < targetWinnersCount) {
          const candidate = pool.shift()!;
          const check = await verifyCandidateEligibility(guildId, candidate.id, reqs);
          if (check.eligible) {
            winners.push(candidate);
          } else {
            disqualified.push({
              id: candidate.id,
              username: candidate.username,
              reason: check.reason || "عدم استيفاء الشروط",
            });
            // Admin chose not to auto reroll: do NOT pick an alternative replacement automatically
            if (!autoReroll) {
              break;
            }
          }
        }

        const winnerMentions = winners.length > 0
          ? winners.map((w) => `<@${w.id}>`).join(", ")
          : "لا يوجد فائزون مؤهلون";

        // Build ended description with disqualified notes
        let endedDesc = `🎁 **الجائزة:** ${g.prize}\n👥 **الفائزون:** ${winnerMentions}\n📊 **عدد المشاركين:** ${entries.length}`;
        if (disqualified.length > 0) {
          const disqSummary = disqualified.map((d) => `• ${d.username}: ${d.reason}`).join("\n");
          if (autoReroll) {
            endedDesc += `\n\n⚠️ **أعضاء تم استبعادهم لعدم استيفاء الشروط (تم اختيار بديل تلقائياً):**\n${disqSummary}`;
          } else {
            endedDesc += `\n\n⚠️ **تم استبعاد عضو لعدم استيفاء الشروط:**\n${disqSummary}\n-# 💡 يمكن للإدارة إعادة السحب لاختيار فائز جديد.`;
          }
        }

        // Edit original message to ended state — match the message's ACTUAL
        // format (editing a V2 message with embeds, or an embed message with a
        // V2 container, throws MESSAGE_CANNOT_USE_LEGACY_FIELDS...).
        try {
          const rawMsg = await fetchMessage(g.channelId, messageId).catch(() => null);
          const isV2Message = Boolean(rawMsg?.flags && Number(rawMsg.flags & (1 << 15)) !== 0);
          if (isV2Message) {
            // Raw REST payload for a Components V2 container (type 17)
            await editMessage(g.channelId, messageId, {
              components: [{
                type: 17,
                accent_color: hexColor(settings.colors.ended, 0x71717a),
                components: [
                  { type: 10, content: `🎊 **انتهى السحب على: ${g.prize}!**` },
                  { type: 14, spacing: 1, divider: true },
                  { type: 10, content: endedDesc },
                  { type: 14, spacing: 1, divider: true },
                  { type: 10, content: "-# 🏁 انتهت الهدية رسمياً!" },
                ],
              }],
              flags: 1 << 15,
            });
          } else {
            await editMessage(g.channelId, messageId, {
              embeds: [{
                title: `🎊 انتهى السحب على: ${g.prize}!`,
                description: endedDesc,
                color: hexColor(settings.colors.ended, 0x71717a),
                timestamp: new Date().toISOString(),
                footer: { text: "انتهى السحب • دوركس بوت" },
              }],
              components: [],
            });
          }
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
          } else if (disqualified.length > 0 && !autoReroll) {
            await sendMessage(
              g.channelId,
              `⚠️ **انتهى السحب دون فائز مؤهل:** تم استبعاد المتسابق لعدم استيفاء الشروط. يمكن للإدارة إعادة السحب بالزر أدناه أو طلب ذلك من دروكس.`,
            );
          } else {
            await sendMessage(
              g.channelId,
              `😔 **للأسف لم يشارك أحد مؤهل في السحب على ${g.prize}**`,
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

        // Remove every matching record from the active document
        const allActive = await loadActiveGiveaways();
        for (const k of activeKeys) {
          delete allActive[k];
        }
        await saveActiveGiveaways(allActive);

        // Move to ended document
        const endedRecord: GiveawayRecord = {
          id: g.messageId || g.id || messageId,
          guildId: g.guildId || guildId,
          channelId: g.channelId,
          messageId: g.messageId || messageId,
          prize: g.prize || "جائزة",
          winnersCount: g.winnersCount || g.winners || 1,
          endsAt: g.endsAt || new Date().toISOString(),
          createdAt: g.createdAt || new Date().toISOString(),
          hostId: g.hostId || g.hostedBy,
          hostTag: g.hostTag,
          requiredRoleId: g.requiredRoleId || null,
          entryMode: normalizeEntryMode(g.entryMode, "reaction"),
          requirements: g.requirements,
          autoRerollIneligible: g.autoRerollIneligible !== undefined ? g.autoRerollIneligible : true,
          ...g,
          status: "ended",
          endedAt: new Date().toISOString(),
          winners,
          disqualified,
          participantsCount: entries.length,
        };

        const key = gKey(guildId, messageId);
        const allEnded = await loadEndedGiveaways();
        allEnded[key] = endedRecord;
        await saveEndedGiveaways(allEnded);

        await auditGuildAction(req, guildId, `Ended giveaway: ${g.prize}`, endedRecord);
        res.json({ success: true, record: endedRecord, winners, disqualified });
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
        const { guildId, messageId, autoRerollIneligible } = req.body;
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
        let entries: Array<{ id: string; username: string; avatar?: string }> = [];
        const seenIds = new Set<string>();

        if (Array.isArray(g.participants)) {
          for (const uid of g.participants) {
            if (uid && !seenIds.has(uid)) {
              seenIds.add(uid);
              entries.push({ id: uid, username: `<@${uid}>` });
            }
          }
        }

        try {
          const rawUsers = await fetchReactionUsers(g.channelId, messageId, emoji, 100);
          for (const u of rawUsers) {
            if (!u.bot && !seenIds.has(u.id)) {
              seenIds.add(u.id);
              entries.push({
                id: u.id,
                username: u.username,
                avatar: u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png` : undefined,
              });
            }
          }
        } catch {}

        // Exclude already won members
        const prevWinnerIds = (g.winners || []).map((w: any) => w.id);
        const eligiblePool = entries.filter((e) => !prevWinnerIds.includes(e.id)).sort(() => Math.random() - 0.5);

        if (!eligiblePool.length) {
          return res.status(400).json({ error: "لا يوجد متسابقون إضافيون لإعادة السحب" });
        }

        const reqs = g.requirements || (g.requiredRoleId ? { requiredRoleId: g.requiredRoleId } : undefined);
        const autoReroll = autoRerollIneligible !== undefined
          ? Boolean(autoRerollIneligible)
          : (g.autoRerollIneligible !== undefined ? g.autoRerollIneligible : true);

        let newWinner: { id: string; username: string; avatar?: string } | null = null;
        let lastDisqualified: any = null;

        while (eligiblePool.length > 0) {
          const candidate = eligiblePool.shift()!;
          const check = await verifyCandidateEligibility(guildId, candidate.id, reqs);
          if (check.eligible) {
            newWinner = candidate;
            break;
          } else {
            lastDisqualified = { ...candidate, reason: check.reason };
            if (!autoReroll) {
              break;
            }
          }
        }

        if (!newWinner) {
          if (lastDisqualified) {
            return res.status(400).json({
              error: `تعذر اختيار فائز: لم يستوفِ المتسابق الشروط (${lastDisqualified.reason})`,
            });
          }
          return res.status(400).json({ error: "لا يوجد متسابقون مؤهلون للشروط" });
        }

        // Post announcement
        try {
          await sendMessage(
            g.channelId,
            `🎲 **إعادة السحب!** الفائز الجديد بـ **${g.prize}** هو <@${newWinner.id}>! 🎉`,
          );
        } catch (e: any) {
          console.warn("[Giveaway] Failed to send reroll message:", e.message);
        }

        // Update stored record in ended doc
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
