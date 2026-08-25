import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import {
  mergeApplicationsConfig,
  parseSubmissionKey,
  submissionKey,
  countButtons,
  MAX_BUTTONS_PER_PANEL,
} from "../../shared/config/applications-defaults.js";
import { resolveGuildPlan, isWithinPanelLimit, getLimit } from "../../shared/entitlements.js";
import { validateComponentsV2Message } from "../../shared/config/components-v2.js";

const DISCORD_API = "https://discord.com/api/v10";

type SubmissionStatus = "pending" | "accepted" | "rejected";

interface StoredSubmission {
  status?: string;
  timestamp?: number;
  reason?: string;
  answers?: { question?: string; answer?: string }[];
  username?: string;
  displayName?: string;
  avatar?: string | null;
  panelName?: string;
  buttonLabel?: string;
}

interface FlatSubmission {
  userId: string;
  panelId: string;
  panelName: string;
  buttonId: string;
  buttonLabel: string;
  status: SubmissionStatus;
  timestamp: number;
  reason?: string;
  answers: { question: string; answer: string }[];
  username?: string;
  displayName?: string;
  avatarUrl?: string;
}

const STATUSES: SubmissionStatus[] = ["pending", "accepted", "rejected"];
const normalizeStatus = (s: unknown): SubmissionStatus =>
  s === "accepted" || s === "rejected" ? s : "pending";

/**
 * Discord user cache for enriching legacy submission rows that were stored
 * before the bot began denormalizing `username`/`avatar` onto the record.
 * Module-level with a 5 minute TTL — only ever holds `{username, avatar}`.
 */
const userCache = new Map<string, { at: number; username?: string; avatar?: string | null }>();
const USER_TTL = 5 * 60 * 1000;

async function resolveDiscordUser(userId: string): Promise<{ username?: string; avatar?: string | null } | null> {
  const hit = userCache.get(userId);
  if (hit && Date.now() - hit.at < USER_TTL) return { username: hit.username, avatar: hit.avatar };
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) return null;
  try {
    const r = await fetch(`${DISCORD_API}/users/${userId}`, {
      headers: { Authorization: `Bot ${token}` },
    });
    if (!r.ok) return null;
    const u = (await r.json()) as { username?: string; avatar?: string | null };
    userCache.set(userId, { at: Date.now(), username: u.username, avatar: u.avatar });
    return { username: u.username, avatar: u.avatar };
  } catch {
    return null;
  }
}

const avatarUrl = (userId: string, hash?: string | null): string | undefined =>
  hash ? `https://cdn.discordapp.com/avatars/${userId}/${hash}.png?size=64` : undefined;

/**
 * Flattens the `{ [userId]: { [panelId:buttonId]: submission } }` document
 * written by `discord_bot/ActionTools/applications-handler.js` into a sortable
 * row list, joining each row's `panelName` from the live config (falling back to
 * the denormalized name, then a placeholder, since deleting a panel leaves its
 * submissions behind).
 *
 * Keys written before the buttons model were `panelId` alone; `parseSubmissionKey`
 * resolves those to `btn_legacy`, which is exactly the id the migration gives the
 * synthesised button — so old rows join against the live config unchanged.
 */
function flattenSubmissions(
  raw: Record<string, Record<string, StoredSubmission>>,
  panelNames: Map<string, string>,
  buttonLabels: Map<string, string>,
): FlatSubmission[] {
  const rows: FlatSubmission[] = [];
  for (const [userId, byKey] of Object.entries(raw || {})) {
    if (!byKey || typeof byKey !== "object") continue;
    for (const [key, sub] of Object.entries(byKey)) {
      if (!sub || typeof sub !== "object") continue;
      const { panelId, buttonId } = parseSubmissionKey(key);
      rows.push({
        userId,
        panelId,
        panelName: panelNames.get(panelId) || sub.panelName || "",
        buttonId,
        buttonLabel: buttonLabels.get(submissionKey(panelId, buttonId)) || sub.buttonLabel || "",
        status: normalizeStatus(sub.status),
        timestamp: typeof sub.timestamp === "number" ? sub.timestamp : 0,
        reason: sub.reason,
        answers: Array.isArray(sub.answers)
          ? sub.answers.map((a) => ({ question: a?.question || "", answer: a?.answer || "" }))
          : [],
        username: sub.username,
        displayName: sub.displayName,
        avatarUrl: avatarUrl(userId, sub.avatar),
      });
    }
  }
  return rows;
}

function filterSubmissions(
  rows: FlatSubmission[],
  opts: { panelId?: string; status?: string; q?: string },
): FlatSubmission[] {
  let out = rows;
  if (opts.panelId && opts.panelId !== "all") out = out.filter((r) => r.panelId === opts.panelId);
  if (opts.q) {
    const q = opts.q.toLowerCase();
    out = out.filter(
      (r) =>
        r.userId.includes(q) ||
        (r.username || "").toLowerCase().includes(q) ||
        (r.displayName || "").toLowerCase().includes(q) ||
        (r.panelName || "").toLowerCase().includes(q) ||
        r.answers.some(
          (a) => a.question.toLowerCase().includes(q) || a.answer.toLowerCase().includes(q),
        ),
    );
  }
  if (opts.status && opts.status !== "all") out = out.filter((r) => r.status === opts.status);
  return out;
}

/**
 * Reads config + submissions once and returns both, plus a panelId→name map and a
 * `panelId:buttonId`→label map. The button map is keyed by the composite so two
 * panels can each have a button called "Apply" without colliding.
 */
async function loadApplicationsData(guildId: string) {
  const [storedCfg, storedSubs] = await Promise.all([
    repos.jsonDocumentRepo.getOrDefault("applications", guildId, {}),
    repos.jsonDocumentRepo.getOrDefault("applications_submissions", guildId, {}),
  ]);
  const config = mergeApplicationsConfig(storedCfg);
  const panelNames = new Map(config.panels.map((p) => [p.id, p.name]));
  const buttonLabels = new Map<string, string>();
  for (const p of config.panels) {
    for (const b of p.buttons) buttonLabels.set(submissionKey(p.id, b.id), b.label);
  }
  return {
    config,
    panelNames,
    buttonLabels,
    raw: (storedSubs || {}) as Record<string, Record<string, StoredSubmission>>,
  };
}

/** Escapes a CSV cell and neutralizes spreadsheet formula injection. */
function csvCell(value: unknown): string {
  let s = value === undefined || value === null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function registerApplicationsRoutes(app: Express): void {
  // Read per-guild applications config
  app.get(
    "/api/applications/:guildId",
    requireAuth,
    requireGuildAccess,
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const stored = await repos.jsonDocumentRepo.getOrDefault("applications", guildId, {});
        res.json(mergeApplicationsConfig(stored));
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );

  // Save per-guild applications config + notify bot
  app.post(
    "/api/applications/update",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_applications"),
    async (req: Request, res: Response) => {
      try {
        const { guildId, settings } = req.body;
        if (!guildId) return res.status(400).json({ error: "Missing guildId" });

        // Phase 4: gate on application panel limit when adding new panels (dark-launched)
        const stored = (await repos.jsonDocumentRepo.getOrDefault("applications", guildId, {})) as Record<string, any>;
        const oldPanels = Array.isArray(stored.panels) ? stored.panels : [];
        const newPanels = Array.isArray(settings.panels) ? settings.panels : [];
        if (newPanels.length > oldPanels.length) {
          const plan = await resolveGuildPlan(guildId);
          const { allowed, limit } = await isWithinPanelLimit(plan, "applicationPanel", newPanels.length - 1);
          if (!allowed) {
            return res.status(403).json({
              error: "PLAN_LIMIT_REACHED",
              message: `Your plan allows up to ${limit} application panel(s). Upgrade to add more.`,
              limit,
            });
          }
        }

        // Buttons are capped per panel, not per guild — Discord allows at most 25
        // per message (5 rows x 5), and the plan limit sits under that. Only a
        // panel that GREW is checked, so a guild that downgraded can still save
        // edits to the panels it already has.
        const oldButtonCounts = new Map<string, number>(
          oldPanels.map((p: any) => [String(p?.id), Array.isArray(p?.buttons) ? p.buttons.length : 0]),
        );
        for (const panel of newPanels) {
          const count = Array.isArray(panel?.buttons) ? panel.buttons.length : 0;
          if (count <= (oldButtonCounts.get(String(panel?.id)) ?? 0)) continue;
          // Discord's ceiling is absolute and applies regardless of enforcement.
          if (count > MAX_BUTTONS_PER_PANEL) {
            return res.status(400).json({
              error: "DISCORD_BUTTON_LIMIT",
              message: `A panel can hold at most ${MAX_BUTTONS_PER_PANEL} buttons.`,
              limit: MAX_BUTTONS_PER_PANEL,
            });
          }
          const plan = await resolveGuildPlan(guildId);
          const { allowed, limit } = await isWithinPanelLimit(plan, "applicationButton", count - 1);
          if (!allowed) {
            const shown = Math.min(limit, MAX_BUTTONS_PER_PANEL);
            return res.status(403).json({
              error: "PLAN_LIMIT_REACHED",
              message: `Your plan allows up to ${shown} button(s) per application panel. Upgrade to add more.`,
              limit: shown,
            });
          }
        }

        const config = mergeApplicationsConfig({ ...settings, updatedAt: new Date().toISOString() });
        for (const panel of config.panels) {
          const tree = panel.message?.componentsV2;
          if (tree !== undefined) {
            const validation = validateComponentsV2Message(tree);
            if ("error" in validation) return res.status(400).json({ error: "INVALID_COMPONENTS_V2", message: validation.error });
            panel.message.componentsV2 = validation.value;
          }
        }
        await repos.jsonDocumentRepo.save("applications", guildId, config);

        const botProcess = (global as any).botProcess;
        if (botProcess) {
          botProcess.send({ type: "APPLICATIONS_UPDATE", guildId, config });
        }

        await auditGuildAction(req, guildId, "Updated applications configuration", config);
        res.json({ success: true, config });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );

  // Dispatch/send application panel to discord channel
  app.post(
    "/api/applications/send-panel",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_applications"),
    async (req: Request, res: Response) => {
      try {
        const { guildId, panelId } = req.body;
        if (!guildId || !panelId) return res.status(400).json({ error: "Missing guildId or panelId" });

        const stored = await repos.jsonDocumentRepo.getOrDefault("applications", guildId, {});
        const config = mergeApplicationsConfig(stored);
        const panel = config.panels.find((p) => p.id === panelId);

        if (!panel) return res.status(404).json({ error: "Panel not found" });

        const botProcess = (global as any).botProcess;
        if (botProcess) {
          botProcess.send({ type: "SEND_APPLICATION_PANEL", guildId, panel });
          res.json({ success: true });
        } else {
          res.status(503).json({ error: "Discord bot process is not active or available" });
        }
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );

  // Aggregate stats — powers the Analytics tab and the Panels "used / limit" pill.
  // Deliberately a separate endpoint from GET /:guildId, whose payload is round-
  // tripped back through POST /update by the client's dirty-state tracking.
  app.get(
    "/api/applications/:guildId/stats",
    requireAuth,
    requireGuildAccess,
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const [{ config, panelNames, buttonLabels, raw }, plan] = await Promise.all([
          loadApplicationsData(guildId),
          resolveGuildPlan(guildId),
        ]);

        const [rawPanelLimit, rawButtonLimit] = await Promise.all([
          getLimit(plan, "applicationPanel"),
          getLimit(plan, "applicationButton"),
        ]);
        // getLimit fails open to Infinity, which JSON.stringify silently turns
        // into null. Convert explicitly so the contract is intentional.
        const panelLimit = Number.isFinite(rawPanelLimit) ? rawPanelLimit : null;
        // Discord caps a message at 25 buttons whatever the plan says, so the
        // advertised limit is clamped rather than promising something that would
        // fail at send time. An unreadable plan still means "no plan limit".
        const buttonLimit = Number.isFinite(rawButtonLimit)
          ? Math.min(rawButtonLimit, MAX_BUTTONS_PER_PANEL)
          : null;

        const rows = flattenSubmissions(raw, panelNames, buttonLabels);
        const totals = {
          total: rows.length,
          pending: rows.filter((r) => r.status === "pending").length,
          accepted: rows.filter((r) => r.status === "accepted").length,
          rejected: rows.filter((r) => r.status === "rejected").length,
        };
        const decided = totals.accepted + totals.rejected;
        const acceptanceRate = decided > 0 ? totals.accepted / decided : 0;

        // Every configured panel appears, including ones with zero submissions.
        const perPanel = config.panels.map((p) => {
          const mine = rows.filter((r) => r.panelId === p.id);
          return {
            panelId: p.id,
            panelName: p.name,
            total: mine.length,
            pending: mine.filter((r) => r.status === "pending").length,
            accepted: mine.filter((r) => r.status === "accepted").length,
            rejected: mine.filter((r) => r.status === "rejected").length,
          };
        });
        // Orphaned submissions from deleted panels are surfaced, not dropped.
        const orphanIds = [...new Set(rows.map((r) => r.panelId))].filter((id) => !panelNames.has(id));
        for (const id of orphanIds) {
          const mine = rows.filter((r) => r.panelId === id);
          perPanel.push({
            panelId: id,
            panelName: mine.find((m) => m.panelName)?.panelName || "",
            total: mine.length,
            pending: mine.filter((r) => r.status === "pending").length,
            accepted: mine.filter((r) => r.status === "accepted").length,
            rejected: mine.filter((r) => r.status === "rejected").length,
          });
        }

        // 30 UTC day buckets, zero-filled so the chart never has holes.
        const DAY = 86400000;
        const todayUtc = Math.floor(Date.now() / DAY) * DAY;
        const trend: { date: string; total: number; accepted: number; rejected: number }[] = [];
        for (let i = 29; i >= 0; i--) {
          const start = todayUtc - i * DAY;
          const mine = rows.filter((r) => r.timestamp >= start && r.timestamp < start + DAY);
          trend.push({
            date: new Date(start).toISOString().slice(0, 10),
            total: mine.length,
            accepted: mine.filter((r) => r.status === "accepted").length,
            rejected: mine.filter((r) => r.status === "rejected").length,
          });
        }

        res.json({
          plan,
          panelsUsed: config.panels.length,
          panelLimit,
          // `buttonsUsed` is the guild-wide total (analytics); `buttonLimit` is
          // per panel, which is how Discord's own ceiling works.
          buttonsUsed: countButtons(config.panels),
          buttonLimit,
          totals,
          acceptanceRate,
          perPanel,
          trend,
        });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );

  // Paginated submissions list. Read-only: accepting/rejecting still happens on
  // the Discord review message, which owns the authoritative action row.
  app.get(
    "/api/applications/:guildId/submissions",
    requireAuth,
    requireGuildAccess,
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const panelId = (req.query.panelId as string) || "all";
        const status = (req.query.status as string) || "all";
        const q = ((req.query.q as string) || "").trim();
        const sort = req.query.sort === "oldest" ? "oldest" : "newest";
        const page = Math.max(1, parseInt((req.query.page as string) || "1", 10) || 1);
        const pageSize = Math.min(100, Math.max(1, parseInt((req.query.pageSize as string) || "25", 10) || 25));

        const { panelNames, buttonLabels, raw } = await loadApplicationsData(guildId);
        const all = flattenSubmissions(raw, panelNames, buttonLabels);

        // Counts ignore the status filter so the KPI tiles stay stable while
        // the user flips status chips.
        const scoped = filterSubmissions(all, { panelId, q });
        const counts = {
          pending: scoped.filter((r) => r.status === "pending").length,
          accepted: scoped.filter((r) => r.status === "accepted").length,
          rejected: scoped.filter((r) => r.status === "rejected").length,
        };

        const filtered = filterSubmissions(scoped, { status });
        filtered.sort((a, b) => (sort === "oldest" ? a.timestamp - b.timestamp : b.timestamp - a.timestamp));

        const total = filtered.length;
        const start = (page - 1) * pageSize;
        const pageRows = filtered.slice(start, start + pageSize);

        // Enrich only this page, and only rows the bot didn't denormalize.
        await Promise.all(
          pageRows.map(async (r) => {
            if (r.username) return;
            const u = await resolveDiscordUser(r.userId);
            if (!u) return;
            r.username = u.username;
            r.avatarUrl = r.avatarUrl || avatarUrl(r.userId, u.avatar);
          }),
        );

        res.json({ rows: pageRows, total, page, pageSize, counts });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );

  // CSV export. Gated like a write — an export is an exfiltration surface.
  app.get(
    "/api/applications/:guildId/submissions.csv",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_applications"),
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const panelId = (req.query.panelId as string) || "all";
        const status = (req.query.status as string) || "all";
        const q = ((req.query.q as string) || "").trim();

        const { panelNames, buttonLabels, raw } = await loadApplicationsData(guildId);
        const rows = filterSubmissions(flattenSubmissions(raw, panelNames, buttonLabels), {
          panelId,
          status,
          q,
        })
          .sort((a, b) => b.timestamp - a.timestamp)
          .slice(0, 5000);

        const maxQ = rows.reduce((m, r) => Math.max(m, r.answers.length), 0);
        const header = [
          "userId",
          "username",
          "panelId",
          "panelName",
          "buttonId",
          "buttonLabel",
          "status",
          "submittedAt",
          "reason",
        ];
        for (let i = 1; i <= maxQ; i++) header.push(`q${i}`, `a${i}`);

        const lines = [header.map(csvCell).join(",")];
        for (const r of rows) {
          const cells: unknown[] = [
            r.userId,
            r.displayName || r.username || "",
            r.panelId,
            r.panelName,
            r.buttonId,
            r.buttonLabel,
            r.status,
            r.timestamp ? new Date(r.timestamp).toISOString() : "",
            r.reason || "",
          ];
          for (let i = 0; i < maxQ; i++) {
            cells.push(r.answers[i]?.question || "", r.answers[i]?.answer || "");
          }
          lines.push(cells.map(csvCell).join(","));
        }

        const date = new Date().toISOString().slice(0, 10);
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="applications-${guildId}-${date}.csv"`);
        // BOM so Excel renders the Arabic answers correctly.
        res.send("﻿" + lines.join("\r\n"));
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );
}
