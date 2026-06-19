/**
 * Global Admin Routes – /api/admin/*
 *
 * All routes require:
 *   1. requireAuth   → valid session (sets req.user)
 *   2. requireGlobalAdmin → discordId must be in ADMIN_DISCORD_IDS env
 *
 * Endpoints:
 *   GET  /api/admin/me           – verify caller is admin + return profile
 *   GET  /api/admin/logs         – list recent audit log entries
 *   GET  /api/admin/guilds       – list all guilds the bot is in
 *   GET  /api/admin/guilds/:id/config  – get bot config for a guild
 *   PUT  /api/admin/guilds/:id/config  – update bot config for a guild
 *   POST /api/admin/bans         – ban a user from the dashboard
 *   DELETE /api/admin/bans/:discordId  – unban a user
 *   GET  /api/admin/bans         – list all bans
 *   POST /api/admin/bot/restart  – restart the bot process
 */
import type { Express, Request, Response } from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireGlobalAdmin, isGlobalAdmin } from "../middleware/require-admin.js";
import { PgAdminLogRepo, PgBotConfigRepo, PgUserBanRepo } from "../db/postgres/repos/index.js";
import { eq } from "drizzle-orm";
import { getDb } from "../db/postgres/client.js";
import { guilds as guildsTable, guildSettings as guildSettingsTable } from "../db/postgres/schema/guilds.js";
import { subscriptions as subscriptionsTable } from "../db/postgres/schema/subscriptions.js";
import { users as usersTable } from "../db/postgres/schema/identity.js";
import { userBans as userBansTable } from "../db/postgres/schema/admin.js";
import { repos } from "../../shared/repos/registry.js";
import crypto from "crypto";

const adminLogRepo = new PgAdminLogRepo();
const botConfigRepo = new PgBotConfigRepo();
const userBanRepo = new PgUserBanRepo();

/** Helper – extract caller's Discord ID from req.user safely */
function callerDiscordId(req: Request): string {
  const u = (req as any).user;
  return u?.discordId ?? u?.discord_id ?? "";
}

/** Helper – write an audit log entry */
async function audit(
  req: Request,
  action: string,
  targetType?: string,
  targetId?: string,
  detail?: Record<string, unknown>
): Promise<void> {
  const u = (req as any).user;
  try {
    await adminLogRepo.create({
      adminDiscordId: callerDiscordId(req),
      adminUsername: u?.username ?? u?.globalName,
      action,
      targetType,
      targetId,
      detail,
      ip: req.ip,
    });
  } catch (err) {
    console.error("[Admin] Failed to write audit log:", err);
  }
}

export function registerAdminPanelRoutes(app: Express): void {
  // ── GET /api/admin/me ────────────────────────────────────────────────────
  app.get(
    "/api/admin/me",
    requireAuth as any,
    requireGlobalAdmin as any,
    (req: Request, res: Response) => {
      const u = (req as any).user;
      res.json({
        discordId: callerDiscordId(req),
        username: u?.username,
        globalName: u?.globalName,
        avatar: u?.avatar,
        isAdmin: true,
      });
    }
  );

  // ── GET /api/admin/logs ───────────────────────────────────────────────────
  app.get(
    "/api/admin/logs",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const limit = Math.min(Number(req.query.limit) || 100, 500);
        const logs = await adminLogRepo.getAll(limit);
        res.json(logs);
      } catch (err) {
        res.status(500).json({ error: "Failed to fetch logs" });
      }
    }
  );

  // ── GET /api/admin/guilds ─────────────────────────────────────────────────
  app.get(
    "/api/admin/guilds",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (_req: Request, res: Response) => {
      try {
        const db = getDb();
        
        // 1. Fetch Discord guilds (where the bot is in)
        let discordGuilds: any[] = [];
        try {
          const token = process.env.DISCORD_BOT_TOKEN;
          if (token) {
            const discRes = await fetch("https://discord.com/api/v10/users/@me/guilds?with_counts=true", {
              headers: { Authorization: `Bot ${token}` },
            });
            if (discRes.ok) {
              discordGuilds = await discRes.json();
            }
          }
        } catch (discErr) {
          console.error("[Admin] Failed to fetch guilds from Discord API:", discErr);
        }

        // 2. Fallback to local DB guilds table if Discord API is empty or failed
        if (discordGuilds.length === 0) {
          try {
            const localGuilds = await db.select().from(guildsTable);
            discordGuilds = localGuilds.map((g) => ({
              id: g.id,
              name: g.name,
              icon: g.iconHash,
              approximate_member_count: 0,
            }));
          } catch (dbErr) {
            console.error("[Admin] Failed to fetch local guilds from DB:", dbErr);
          }
        }

        // 3. Query all bot configs from bot_config table
        let configs: any[] = [];
        try {
          configs = await botConfigRepo.getAll();
        } catch (cfgErr) {
          console.warn("[Admin] botConfigRepo.getAll failed:", cfgErr);
        }
        const configMap = new Map(configs.map((c) => [c.guildId, c]));

        // 4. Query all subscriptions
        let subs: any[] = [];
        try {
          subs = await db.select().from(subscriptionsTable);
        } catch (subErr) {
          console.error("[Admin] Failed to fetch subscriptions:", subErr);
        }
        const subMap = new Map(subs.map((s) => [s.guildId, s]));

        // 5. Query all guildSettings
        let settings: any[] = [];
        try {
          settings = await db.select().from(guildSettingsTable);
        } catch (setErr) {
          console.error("[Admin] Failed to fetch guildSettings:", setErr);
        }
        const settingsMap = new Map(settings.map((s) => [s.guildId, s]));

        // 6. Merge
        const mergedGuilds = discordGuilds.map((dg) => {
          const cfg = configMap.get(dg.id);
          const sub = subMap.get(dg.id);
          const gset = settingsMap.get(dg.id);

          const planCode = sub?.planCode ?? gset?.plan ?? (gset?.customSettings as any)?.plan ?? "free";

          return {
            id: dg.id,
            name: dg.name,
            icon: dg.icon ? (dg.icon.startsWith("http") ? dg.icon : `https://cdn.discordapp.com/icons/${dg.id}/${dg.icon}.png`) : null,
            memberCount: dg.approximate_member_count || dg.memberCount || 0,
            botEnabled: cfg ? cfg.botEnabled : true,
            adminNote: cfg ? cfg.adminNote : null,
            plan: planCode.toLowerCase(),
          };
        });

        res.json(mergedGuilds);
      } catch (err) {
        console.error("[Admin] Failed to construct admin guilds list:", err);
        res.status(500).json({ error: "Failed to construct guilds list" });
      }
    }
  );

  // ── POST /api/admin/guilds/:guildId/plan ──────────────────────────────────
  app.post(
    "/api/admin/guilds/:guildId/plan",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const { plan, durationDays } = req.body ?? {};
        if (!plan) {
          res.status(400).json({ error: "plan is required" });
          return;
        }

        // Normalize plan to the tier values gates expect: monthly/max_monthly
        const normalized = plan === "max" || plan === "MAX" || plan === "max_monthly"
          ? "max_monthly"
          : plan === "pro" || plan === "PRO" || plan === "monthly"
          ? "monthly"
          : plan;

        const days = typeof durationDays === "number" && durationDays > 0 ? durationDays : 30;
        const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

        // Use the unified subscription repo (respects CLOUD_ONLY migration)
        const sub = {
          guildId,
          plan: normalized,
          status: "active",
          expiresAt: expiresAt.toISOString(),
          activatedAt: new Date().toISOString(),
          source: "admin_grant",
        };
        await repos.subscriptionRepo.save(guildId, sub);

        // Update guildSettings.plan via the repo (safe merge)
        const existing = (await repos.guildSettingsRepo.getByGuildId(guildId)) as Record<string, any> | null;
        const updated = { ...(existing ?? {}), plan: normalized };
        await repos.guildSettingsRepo.save(guildId, updated);

        await audit(req, "update_guild_plan", "guild", guildId, { plan: normalized, durationDays: days });

        res.json({ success: true, plan: normalized, expiresAt });
      } catch (err) {
        console.error("[Admin] Failed to update guild plan:", err);
        res.status(500).json({ error: "Failed to update guild plan" });
      }
    }
  );

  // ── POST /api/admin/codes ────────────────────────────────────────────────
  app.post(
    "/api/admin/codes",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const { plan, durationDays, price } = req.body ?? {};
        if (!plan || typeof durationDays !== "number" || durationDays <= 0) {
          res.status(400).json({ error: "plan and durationDays are required" });
          return;
        }

        const normalized = plan === "max" || plan === "MAX" || plan === "max_monthly"
          ? "max_monthly"
          : plan === "pro" || plan === "PRO" || plan === "monthly"
          ? "monthly"
          : plan;

        const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        const rand = (n: number) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join("");

        let code;
        let attempts = 0;
        do {
          code = `${rand(3)}-${rand(4)}-${rand(3)}`;
          attempts++;
          const existing = await repos.redeemCodeRepo.getByCode(code);
          if (!existing) break;
        } while (attempts < 100);

        if (attempts >= 100) {
          res.status(500).json({ error: "Failed to generate unique code" });
          return;
        }

        const pricePerMonth = normalized === "max_monthly" ? 14 : 7;
        const calculatedPrice = price ?? `$${Math.round((durationDays / 30) * pricePerMonth)}.00`;

        const user = (req as any).user;
        const codeData = {
          plan: normalized,
          durationDays,
          price: calculatedPrice,
          used: false,
          usedBy: null,
          usedAt: null,
          createdBy: user?.discordId || "admin",
          createdAt: new Date().toISOString(),
        };
        await repos.redeemCodeRepo.save(code, codeData);

        await audit(req, "create_code", "code", code, { plan: normalized, durationDays });

        res.json({ success: true, code, plan: normalized, durationDays, price: calculatedPrice });
      } catch (err) {
        console.error("[Admin] Failed to create code:", err);
        res.status(500).json({ error: "Failed to create code" });
      }
    }
  );

  // ── GET /api/admin/codes ─────────────────────────────────────────────────
  app.get(
    "/api/admin/codes",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const all = await repos.redeemCodeRepo.getAll();
        const codes = Object.entries(all).map(([code, data]) => ({ code, ...(data as object) }));
        res.json(codes);
      } catch (err) {
        console.error("[Admin] Failed to list codes:", err);
        res.status(500).json({ error: "Failed to list codes" });
      }
    }
  );

  // ── GET /api/admin/users ──────────────────────────────────────────────────
  app.get(
    "/api/admin/users",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (_req: Request, res: Response) => {
      try {
        const db = getDb();
        
        // Fetch users
        const allUsers = await db.select().from(usersTable);
        
        // Fetch active bans
        const bans = await db.select().from(userBansTable).where(eq(userBansTable.active, true));
        const banMap = new Map(bans.map((b) => [b.discordId, b]));

        // Merge users and active bans/timeouts
        const mergedUsers = allUsers.map((u) => {
          const ban = banMap.get(u.discordId);
          let banStatus = null;
          
          if (ban) {
            const isExpired = ban.expiresAt ? new Date(ban.expiresAt).getTime() < Date.now() : false;
            if (!isExpired) {
              banStatus = {
                isBanned: true,
                reason: ban.reason,
                expiresAt: ban.expiresAt ? ban.expiresAt.toISOString() : null,
              };
            }
          }

          const initials = u.username?.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2) || "?";
          const avatarUrl = u.avatarHash 
            ? `https://cdn.discordapp.com/avatars/${u.discordId}/${u.avatarHash}.png`
            : null;

          return {
            id: u.id,
            discordId: u.discordId,
            username: u.username,
            displayName: u.displayName,
            avatarHash: u.avatarHash,
            avatarUrl,
            initials,
            createdAt: u.createdAt ? u.createdAt.toISOString() : new Date().toISOString(),
            lastSeenAt: u.lastSeenAt ? u.lastSeenAt.toISOString() : null,
            banStatus,
          };
        });

        res.json(mergedUsers);
      } catch (err) {
        console.error("[Admin] Failed to fetch users list:", err);
        res.status(500).json({ error: "Failed to fetch users list" });
      }
    }
  );

  // ── GET /api/admin/guilds/:guildId/config ─────────────────────────────────
  app.get(
    "/api/admin/guilds/:guildId/config",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const cfg = await botConfigRepo.getByGuild(req.params.guildId);
        if (!cfg) {
          res.json({ guildId: req.params.guildId, botEnabled: true, config: {} });
          return;
        }
        res.json(cfg);
      } catch (err) {
        res.status(500).json({ error: "Failed to fetch guild config" });
      }
    }
  );

  // ── PUT /api/admin/guilds/:guildId/config ─────────────────────────────────
  app.put(
    "/api/admin/guilds/:guildId/config",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const { config, botEnabled, adminNote } = req.body ?? {};

        await botConfigRepo.upsert(guildId, {
          config,
          botEnabled,
          adminNote,
          updatedBy: callerDiscordId(req),
        });

        await audit(req, "update_guild_config", "guild", guildId, {
          botEnabled,
          adminNote,
        });

        res.json({ success: true });
      } catch (err) {
        res.status(500).json({ error: "Failed to update guild config" });
      }
    }
  );

  // ── GET /api/admin/bans ───────────────────────────────────────────────────
  app.get(
    "/api/admin/bans",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (_req: Request, res: Response) => {
      try {
        const bans = await userBanRepo.getAll();
        res.json(bans);
      } catch (err) {
        res.status(500).json({ error: "Failed to fetch bans" });
      }
    }
  );

  // ── POST /api/admin/bans ──────────────────────────────────────────────────
  app.post(
    "/api/admin/bans",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const { discordId, reason, expiresAt } = req.body ?? {};
        if (!discordId) {
          res.status(400).json({ error: "discordId is required" });
          return;
        }

        // Prevent banning a fellow admin
        if (isGlobalAdmin(discordId)) {
          res.status(400).json({ error: "Cannot ban a global admin" });
          return;
        }

        await userBanRepo.ban({
          discordId,
          reason,
          bannedBy: callerDiscordId(req),
          expiresAt: expiresAt ? new Date(expiresAt) : undefined,
        });

        await audit(req, "ban_user", "user", discordId, { reason, expiresAt });

        res.json({ success: true });
      } catch (err) {
        res.status(500).json({ error: "Failed to ban user" });
      }
    }
  );

  // ── DELETE /api/admin/bans/:discordId ─────────────────────────────────────
  app.delete(
    "/api/admin/bans/:discordId",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const { discordId } = req.params;
        await userBanRepo.unban(discordId);
        await audit(req, "unban_user", "user", discordId);
        res.json({ success: true });
      } catch (err) {
        res.status(500).json({ error: "Failed to unban user" });
      }
    }
  );

  // ── POST /api/admin/bot/restart ───────────────────────────────────────────
  app.post(
    "/api/admin/bot/restart",
    requireAuth as any,
    requireGlobalAdmin as any,
    async (req: Request, res: Response) => {
      try {
        const botProcess: any = (global as any).botProcess;
        if (!botProcess) {
          res.status(503).json({ error: "Bot process not found" });
          return;
        }

        await audit(req, "bot_restart", "bot", "discord_bot");

        // Send graceful restart signal to the child process
        botProcess.send({ type: "RESTART" });

        res.json({ success: true, message: "Restart signal sent to bot" });
      } catch (err) {
        res.status(500).json({ error: "Failed to restart bot" });
      }
    }
  );

  console.log("[Admin] Global Admin Panel routes registered (/api/admin/*)");
}
