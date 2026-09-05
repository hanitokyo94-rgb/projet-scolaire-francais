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
import type { Express } from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireGlobalAdmin } from "../middleware/require-admin.js";
import { adminPanelController } from "../controllers/admin-panel.controller.js";

export function registerAdminPanelRoutes(app: Express): void {
  // ── GET /api/admin/me ────────────────────────────────────────────────────
  // No requireGlobalAdmin here — the controller itself checks isGlobalAdmin
  // so the client always gets a proper { isAdmin: boolean } response.
  app.get(
    "/api/admin/me",
    requireAuth as any,
    adminPanelController.getMe
  );

  // ── GET /api/admin/logs ───────────────────────────────────────────────────
  app.get(
    "/api/admin/logs",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminPanelController.getLogs
  );

  // ── GET /api/admin/guilds ─────────────────────────────────────────────────
  app.get(
    "/api/admin/guilds",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminPanelController.getGuilds
  );

  // ── POST /api/admin/guilds/:guildId/plan ──────────────────────────────────
  app.post(
    "/api/admin/guilds/:guildId/plan",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminPanelController.updateGuildPlan
  );

  // ── POST /api/admin/codes ────────────────────────────────────────────────
  app.post(
    "/api/admin/codes",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminPanelController.createCode
  );

  // ── GET /api/admin/codes ─────────────────────────────────────────────────
  app.get(
    "/api/admin/codes",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminPanelController.getCodes
  );

  // ── GET /api/admin/users ──────────────────────────────────────────────────
  app.get(
    "/api/admin/users",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminPanelController.getUsers
  );

  // ── GET /api/admin/guilds/:guildId/config ─────────────────────────────────
  app.get(
    "/api/admin/guilds/:guildId/config",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminPanelController.getGuildConfig
  );

  // ── PUT /api/admin/guilds/:guildId/config ─────────────────────────────────
  app.put(
    "/api/admin/guilds/:guildId/config",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminPanelController.updateGuildConfig
  );

  // ── GET /api/admin/bans ───────────────────────────────────────────────────
  app.get(
    "/api/admin/bans",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminPanelController.getBans
  );

  // ── POST /api/admin/bans ──────────────────────────────────────────────────
  app.post(
    "/api/admin/bans",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminPanelController.banUser
  );

  // ── DELETE /api/admin/bans/:discordId ─────────────────────────────────────
  app.delete(
    "/api/admin/bans/:discordId",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminPanelController.unbanUser
  );

  // ── POST /api/admin/bot/restart ───────────────────────────────────────────
  app.post(
    "/api/admin/bot/restart",
    requireAuth as any,
    requireGlobalAdmin as any,
    adminPanelController.restartBot
  );

  console.log("[Admin] Global Admin Panel routes registered (/api/admin/*)");
}
