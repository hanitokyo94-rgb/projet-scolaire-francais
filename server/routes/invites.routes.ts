import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess, DISCORD_API_URL } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { pgInvitesRepo } from "../db/postgres/repos/pg-invites.repo.js";
import { auditGuildAction } from "../lib/audit.js";

export function registerInviteRoutes(app: Express): void {
  // ── Overview ──────────────────────────────────────────────────────────────
  app.get(
    "/api/guilds/:guildId/invites/overview",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_invite_tracker"),
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const overview = await pgInvitesRepo.getOverview(guildId);
        res.json(overview);
      } catch (err: any) {
        res.status(500).json({ error: err.message });
      }
    }
  );

  // ── Members list ──────────────────────────────────────────────────────────
  app.get(
    "/api/guilds/:guildId/invites/members",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_invite_tracker"),
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
        const searchType = typeof req.query.searchType === "string" ? req.query.searchType : "all";
        const page = Math.max(1, parseInt((req.query.page as string) || "1", 10));
        const limit = Math.min(100, Math.max(1, parseInt((req.query.limit as string) || "50", 10)));
        // The client sends an explicit zero-based `offset`; honor it when present.
        // (Previously only `page` was read, so pages 2+ always returned the first
        // batch and pagination appeared dead.)
        const rawOffset = parseInt((req.query.offset as string) || "", 10);
        const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? rawOffset : (page - 1) * limit;

        let matchingUserIds: string[] = [];
        const userMap = new Map<string, { username: string; displayName: string; avatar: string | null }>();

        if (search && searchType !== "id" && process.env.DISCORD_BOT_TOKEN) {
          try {
            const discordSearchRes = await fetch(
              `${DISCORD_API_URL}/guilds/${guildId}/members/search?query=${encodeURIComponent(search)}&limit=50`,
              {
                headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
                signal: AbortSignal.timeout(4000),
              }
            );
            if (discordSearchRes.ok) {
              const found = await discordSearchRes.json();
              if (Array.isArray(found)) {
                for (const m of found) {
                  if (m.user?.id) {
                    matchingUserIds.push(m.user.id);
                    userMap.set(m.user.id, {
                      username: m.user.username,
                      displayName: m.nick || m.user.global_name || m.user.username,
                      avatar: m.user.avatar
                        ? `https://cdn.discordapp.com/avatars/${m.user.id}/${m.user.avatar}.png`
                        : null,
                    });
                  }
                }
              }
            }
          } catch {
            // Ignore discord search timeout or error, fallback to DB search
          }
        }

        const result = await pgInvitesRepo.getMembers(guildId, {
          search,
          searchType,
          matchingUserIds,
          limit,
          offset,
        });

        const members = result.members.map((m) => {
          const profile = userMap.get(m.userId);
          return profile ? { ...m, user: profile } : m;
        });

        res.json({
          members,
          total: result.totalCount,
          totalCount: result.totalCount,
          page,
          totalPages: Math.ceil(result.totalCount / limit) || 1,
        });
      } catch (err: any) {
        res.status(500).json({ error: err.message });
      }
    }
  );

  // ── Single Member points update (add/remove bonus, reset) ──────────────────
  app.post(
    "/api/guilds/:guildId/invites/members/:userId",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_invite_tracker"),
    async (req: Request, res: Response) => {
      try {
        const { guildId, userId } = req.params;
        const { action, amount, delta, bonus } = req.body;

        let result;
        if (action === "reset") {
          result = await pgInvitesRepo.resetPoints(guildId, userId);
          await auditGuildAction(req, guildId, "Reset member invite stats", { targetUserId: userId });
        } else if (action === "bonus" || action === "adjust") {
          const bonusAmt = typeof bonus === "number" ? bonus : (delta?.bonus || parseInt(amount || bonus || "0", 10) || 0);
          result = await pgInvitesRepo.adjustPoints(guildId, userId, { bonus: bonusAmt });
          await auditGuildAction(req, guildId, "Adjusted member bonus invites", { targetUserId: userId, bonus: bonusAmt });
        } else if (action === "add_bonus") {
          const bonusAmt = parseInt(amount || bonus || "0", 10) || 0;
          result = await pgInvitesRepo.adjustPoints(guildId, userId, { bonus: bonusAmt });
          await auditGuildAction(req, guildId, "Added bonus invites to member", { targetUserId: userId, amount: bonusAmt });
        } else if (action === "remove_bonus") {
          const bonusAmt = parseInt(amount || bonus || "0", 10) || 0;
          result = await pgInvitesRepo.adjustPoints(guildId, userId, { bonus: -bonusAmt });
          await auditGuildAction(req, guildId, "Deducted bonus invites from member", { targetUserId: userId, amount: bonusAmt });
        } else {
          return res.status(400).json({ error: "Invalid action" });
        }

        res.json({ success: true, points: result });
      } catch (err: any) {
        res.status(500).json({ error: err.message });
      }
    }
  );

  // ── Logs ──────────────────────────────────────────────────────────────────
  app.get(
    "/api/guilds/:guildId/invites/logs",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_invite_tracker"),
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const limit = Math.min(100, Math.max(1, parseInt((req.query.limit as string) || "50", 10)));
        const logs = await pgInvitesRepo.getLogs(guildId, limit);
        res.json({ logs });
      } catch (err: any) {
        res.status(500).json({ error: err.message });
      }
    }
  );

  // ── Settings (General, Anti-Fake, Reward Roles) ───────────────────────────
  app.get(
    "/api/guilds/:guildId/invites/settings",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_invite_tracker"),
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const settings = await pgInvitesRepo.getSettings(guildId);
        res.json(settings);
      } catch (err: any) {
        res.status(500).json({ error: err.message });
      }
    }
  );

  app.post(
    "/api/guilds/:guildId/invites/settings",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_invite_tracker"),
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const patch = req.body;
        const updated = await pgInvitesRepo.saveSettings(guildId, patch);

        await auditGuildAction(req, guildId, "Updated invite tracker settings", {
          enabled: updated.enabled,
          minAccountAgeDays: updated.minAccountAgeDays,
          countLeaves: updated.countLeaves,
        });

        // Broadcast to bot process
        const botProcess = (global as any).botProcess;
        if (botProcess && typeof botProcess.send === "function") {
          botProcess.send({ type: "INVITES_UPDATE", guildId });
        }

        res.json({ success: true, settings: updated });
      } catch (err: any) {
        res.status(500).json({ error: err.message });
      }
    }
  );

  // ── Welcome Config (Dedicated endpoint matching user spec) ─────────────────
  app.get(
    "/api/guilds/:guildId/welcome-config",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_invite_tracker"),
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const s = await pgInvitesRepo.getSettings(guildId);
        res.json({
          channel_id: s.welcomeChannelId,
          message_type: s.welcomeMessageType,
          content_json: s.welcomeContentJson,
          enabled: s.welcomeEnabled,
        });
      } catch (err: any) {
        res.status(500).json({ error: err.message });
      }
    }
  );

  app.post(
    "/api/guilds/:guildId/welcome-config",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_invite_tracker"),
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const { channel_id, message_type, content_json, enabled } = req.body;

        const updated = await pgInvitesRepo.saveSettings(guildId, {
          welcomeChannelId: channel_id !== undefined ? channel_id : undefined,
          welcomeMessageType: message_type !== undefined ? message_type : undefined,
          welcomeContentJson: content_json !== undefined ? content_json : undefined,
          welcomeEnabled: enabled !== undefined ? enabled : undefined,
        });

        await auditGuildAction(req, guildId, "Updated invite welcome message config", {
          channel_id: updated.welcomeChannelId,
          message_type: updated.welcomeMessageType,
          enabled: updated.welcomeEnabled,
        });

        // Broadcast to bot process
        const botProcess = (global as any).botProcess;
        if (botProcess && typeof botProcess.send === "function") {
          botProcess.send({ type: "INVITES_UPDATE", guildId });
        }

        res.json({
          success: true,
          welcome_config: {
            channel_id: updated.welcomeChannelId,
            message_type: updated.welcomeMessageType,
            content_json: updated.welcomeContentJson,
            enabled: updated.welcomeEnabled,
          },
        });
      } catch (err: any) {
        res.status(500).json({ error: err.message });
      }
    }
  );

  // ── Test Welcome Message Dispatcher ───────────────────────────────────────
  app.post(
    "/api/guilds/:guildId/invites/test-welcome",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_invite_tracker"),
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const s = await pgInvitesRepo.getSettings(guildId);
        const channelId = req.body.channel_id || s.welcomeChannelId;
        if (!channelId) {
          return res.status(400).json({ error: "Please select a channel first" });
        }

        const botProcess = (global as any).botProcess;
        if (botProcess && typeof botProcess.send === "function") {
          botProcess.send({
            type: "INVITE_TEST_WELCOME",
            guildId,
            channelId,
            messageType: req.body.message_type || s.welcomeMessageType,
            contentJson: req.body.content_json || s.welcomeContentJson,
            authorId: (req as any).user?.discordId || "1234567890",
          });
        }

        res.json({ success: true, message: "Test welcome message dispatched" });
      } catch (err: any) {
        res.status(500).json({ error: err.message });
      }
    }
  );
}
