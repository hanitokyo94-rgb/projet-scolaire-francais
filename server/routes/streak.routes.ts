import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import { randomUUID } from "crypto";
import { awaitStreakPanelResult } from "../lib/streak-panel-bus.js";
import {
  mergeStreakSettings,
} from "../../shared/config/streak-defaults.js";

// Streak system — per-guild settings storage.
// One jsonb document per guild (key "streak_settings"), same pattern as
// color_roles_settings: GET merges stored over defaults, POST validates,
// stamps updatedAt, saves and writes an audit line.
const NS = "streak_settings";

export function registerStreakRoutes(app: Express): void {
  app.get(
    "/api/streak/settings/:guildId",
    requireAuth,
    requireGuildAccess,
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const stored = await repos.jsonDocumentRepo.getOrDefault(NS, guildId, {});
        res.json(mergeStreakSettings(stored));
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  app.post(
    "/api/streak/settings/update",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_streak"),
    async (req: Request, res: Response) => {
      try {
        const { guildId, settings } = req.body;
        if (!guildId) return res.status(400).json({ error: "Missing guildId" });
        const config = mergeStreakSettings({
          ...settings,
          updatedAt: new Date().toISOString(),
        });
        await repos.jsonDocumentRepo.save(NS, guildId, config);
        await auditGuildAction(req, guildId, "Updated streak settings", config);
        // Push the fresh settings to the bot process right after a save so
        // the streak engine picks up changes instantly (no 60s cache lag).
        try {
          const botProcess = (global as any).botProcess;
          if (botProcess) botProcess.send({ type: "STREAK_UPDATE", guildId });
        } catch { /* IPC is best-effort */ }
        res.json({ success: true, config });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  // Deploy (or refresh) the persistent Components V2 streak panel in the
  // channel configured under settings.panel.channelId. The bot EDITS the
  // tracked panel message in place, so the channel always shows exactly one
  // panel that never jumps around.
  app.post(
    "/api/streak/panel/deploy",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_streak"),
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.body || {};
        if (!guildId) return res.status(400).json({ error: "Missing guildId" });
        const stored = await repos.jsonDocumentRepo.getOrDefault(NS, guildId, {});
        const config = mergeStreakSettings(stored);
        if (!config.enabled) return res.status(400).json({ error: "disabled" });
        if (!config.panel?.channelId) return res.status(400).json({ error: "no_channel" });

        const botProcess = (global as any).botProcess;
        if (!botProcess) return res.status(503).json({ error: "bot_offline" });
        const reqId = randomUUID();
        botProcess.send({ type: "STREAK_PANEL", guildId, reqId });
        const result = await awaitStreakPanelResult(reqId);
        if (!result.ok) {
          return res.status(400).json({ success: false, error: result.error || "deploy_failed" });
        }
        await auditGuildAction(req, guildId, "Deployed streak panel", { channelId: result.channelId });
        res.json({ success: true, channelId: result.channelId, messageId: result.messageId, updated: result.updated, created: result.created });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  // Leaderboard rows for the dashboard page. The bot process resolves member
  // display names from its member cache (the API process has no Discord data).
  // Modes: today | current | longest | points | month
  app.get(
    "/api/streak/leaderboard/:guildId",
    requireAuth,
    requireGuildAccess,
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const modeRaw = String(req.query.mode || "current");
        // "day" (dashboard label) is normalized to the engine's "today" mode.
        const mode = modeRaw === "day" ? "today" : ["today", "current", "longest", "points", "month"].includes(modeRaw) ? modeRaw : "current";
        const limit = Math.min(25, Math.max(1, Number(req.query.limit) || 10));

        const botProcess = (global as any).botProcess;
        if (!botProcess) return res.status(503).json({ error: "bot_offline" });
        const reqId = randomUUID();
        botProcess.send({ type: "STREAK_LB", guildId, reqId, mode, limit });
        const result = await awaitStreakPanelResult(reqId);
        if (!result.ok) {
          return res.status(400).json({ error: result.error || "leaderboard_failed" });
        }
        res.json({ mode, rows: result.rows || [] });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );
}
