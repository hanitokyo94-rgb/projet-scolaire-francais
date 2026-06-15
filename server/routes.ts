import fs from "fs";
import path from "path";
import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./lib/storage.js";
import { api } from "../shared/routes.js";
import { z } from "zod";
import crypto from "crypto";
import { createUser, findUserByDiscordId, generateSessionToken, storeDiscordToken, getDiscordToken, updateUserToken, getSessionUser, loadUsers, sanitizeUser } from "./lib/auth.js";
import { fork } from "child_process";

const DISCORD_API_URL = "https://discord.com/api/v10";

// In-memory cache for guild data (key: discordToken, value: { data, expiresAt })
const guildsCache = new Map<string, { data: any[]; expiresAt: number }>();
const GUILDS_CACHE_TTL = 60_000; // 60 seconds

// Auth middleware to protect routes
const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    console.warn("requireAuth: No valid Bearer token provided");
    return res.status(401).json({ message: "Unauthorized - No token provided" });
  }

  const token = authHeader.split(" ")[1];
  
  let user = await getSessionUser(token);

  // Fallback for session recovery after restart
  if (!user) {
    const users = await loadUsers();
    // Check if any user has this token (in case sessionStore was lost but token is still valid/stored)
    user = users.find(u => u.discordToken === token || (u as any).sessionToken === token);
    
    if (user && user.discordToken) {
      storeDiscordToken(token, user.discordToken);
    }
  }

  if (!user) {
    console.warn("requireAuth: Invalid session token:", token);
    return res.status(401).json({ message: "Unauthorized - Invalid session" });
  }

  (req as any).user = user;
  next();
};

// Guild access middleware - verifies the user has admin rights to the requested guild
const requireGuildAccess = async (req: Request, res: Response, next: NextFunction) => {
  const guildId = req.params.guildId || req.body?.guildId || (req.query?.guildId as string);

  if (!guildId) {
    return res.status(400).json({ message: "Missing guildId" });
  }

  // Allow the built-in default server for all authenticated users
  if (guildId === "default_server") {
    return next();
  }

  const user = (req as any).user;
  const authHeader = req.headers.authorization;
  const token = authHeader?.split(" ")[1];
  if (!token) return res.status(401).json({ message: "Unauthorized" });

  const discordToken = getDiscordToken(token);
  if (!discordToken) {
    return res.status(403).json({ message: "Forbidden - No Discord token" });
  }

  try {
    // Check cache first — cached data is already admin-filtered, so just check if guild exists in the list
    const cached = guildsCache.get(discordToken);
    if (cached && cached.expiresAt > Date.now()) {
      const hasAccess = cached.data.some((g: any) => g.id === guildId);
      if (!hasAccess) {
        console.warn(`[GuildAccess] User ${user?.id} denied access to guild ${guildId} (cache)`);
        return res.status(403).json({ message: "Forbidden - You do not have admin access to this server" });
      }
      return next();
    }

    // No cache — fetch raw guilds from Discord and check ADMINISTRATOR permission
    const guildsRes = await fetch(`${DISCORD_API_URL}/users/@me/guilds`, {
      headers: { Authorization: `Bearer ${discordToken}` },
    });

    if (!guildsRes.ok) {
      return res.status(403).json({ message: "Forbidden - Could not verify guild access" });
    }

    const rawGuilds: any[] = await guildsRes.json();

    const hasAccess = rawGuilds.some(
      (g: any) => g.id === guildId && (BigInt(g.permissions) & BigInt(0x8)) === BigInt(0x8)
    );

    if (!hasAccess) {
      console.warn(`[GuildAccess] User ${user?.id} denied access to guild ${guildId}`);
      return res.status(403).json({ message: "Forbidden - You do not have admin access to this server" });
    }

    next();
  } catch (err) {
    console.error("[GuildAccess] Error verifying guild access:", err);
    return res.status(500).json({ message: "Error verifying guild access" });
  }
};

import { getSettings, getUsageData, saveSettings } from "./lib/getjson.js";
import { getProtectionSettings, saveProtectionSettings } from "./lib/protection.js";
export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // CORS handled in server/index.ts with proper origin validation

  // Start discord bot
  const missingKeys = [];
  if (!process.env.DISCORD_CLIENT_ID) missingKeys.push("DISCORD_CLIENT_ID");
  if (!process.env.DISCORD_CLIENT_SECRET) missingKeys.push("DISCORD_CLIENT_SECRET");
  if (!process.env.DISCORD_BOT_TOKEN) missingKeys.push("DISCORD_BOT_TOKEN");

  console.log("\x1b[36m%s\x1b[0m", "┌──────────────────────────────────────────────────┐");
  console.log("\x1b[36m%s\x1b[0m", "│             TOKYO AI SYSTEM STARTUP              │");
  console.log("\x1b[36m%s\x1b[0m", "├──────────────────────────────────────────────────┤");
  console.log("\x1b[36m%s\x1b[0m", `│  Dashboard:  http://localhost:5000               │`);
  
  if (missingKeys.length > 0) {
    console.log("\x1b[31m%s\x1b[0m", `│  Config:     Missing ${missingKeys.length} Keys!              │`);
    missingKeys.forEach(key => {
      console.log("\x1b[31m%s\x1b[0m", `│  - ${key.padEnd(41)} │`);
    });
  } else {
    console.log("\x1b[32m%s\x1b[0m", "│  Config:     All Keys Loaded                     │");
  }
  
  console.log("\x1b[36m%s\x1b[0m", "│  Status:     Booting Services...                 │");
  
  const botProcess = fork(path.join(process.cwd(), "discord_bot", "index.js"), [], {
    cwd: path.join(process.cwd(), "discord_bot"),
    env: { ...process.env }
  });
  (global as any).botProcess = botProcess;

  botProcess.on("spawn", () => {
    console.log("\x1b[32m%s\x1b[0m", "│  Discord Bot: Online                             │");
    console.log("\x1b[36m%s\x1b[0m", "└──────────────────────────────────────────────────┘");
  });

  botProcess.on("error", (err) => {
    console.error("│  Discord Bot: Error starting:", err.message);
  });

  botProcess.on("exit", (code) => {
    if (code !== 0) console.log("\x1b[33m%s\x1b[0m", `│  Discord Bot: Exited with code ${code}`);
  });

  // Auth routes delegated to routes/auth.routes.ts
  try {
    const { registerAuthRoutes } = await import("./routes/auth.routes.js");
    registerAuthRoutes(app);
  } catch (err) {
    console.error("Failed to load auth routes:", err);
  }

  // Guild routes delegated to routes/guild.routes.ts
  try {
    const { registerGuildRoutes } = await import("./routes/guild.routes.js");
    registerGuildRoutes(app);
  } catch (err) {
    console.error("Failed to load guild routes:", err);
  }
  
  // Settings routes delegated to routes/settings.routes.ts
  try {
    const { registerSettingsRoutes } = await import("./routes/settings.routes.js");
    registerSettingsRoutes(app);
  } catch (err) {
    console.error("Failed to load settings routes:", err);
  }

  // File routes delegated to routes/file.routes.ts
  try {
    const { registerFileRoutes } = await import("./routes/file.routes.js");
    registerFileRoutes(app);
  } catch (err) { console.error("Failed to load file routes:", err); }

  // User routes delegated to routes/user.routes.ts
  try {
    const { registerUserRoutes } = await import("./routes/user.routes.js");
    registerUserRoutes(app);
  } catch (err) { console.error("Failed to load user routes:", err); }

  // Level routes delegated to routes/level.routes.ts
  try {
    const { registerLevelRoutes, registerCustomActionRoutes } = await import("./routes/level.routes.js");
    registerLevelRoutes(app);
    registerCustomActionRoutes(app);
  } catch (err) { console.error("Failed to load level routes:", err); }

  // Protection routes delegated to routes/protection.routes.ts
  try {
    const { registerProtectionRoutes } = await import("./routes/protection.routes.js");
    registerProtectionRoutes(app);
  } catch (err) { console.error("Failed to load protection routes:", err); }

  // Subscription routes delegated to routes/subscription.routes.ts
  try {
    const { registerSubscriptionRoutes } = await import("./routes/subscription.routes.js");
    registerSubscriptionRoutes(app);
  } catch (err) { console.error("Failed to load subscription routes:", err); }

  // Bot profile routes delegated to routes/botprofile.routes.ts
  try {
    const { registerBotProfileRoutes } = await import("./routes/botprofile.routes.js");
    registerBotProfileRoutes(app);
  } catch (err) { console.error("Failed to load bot profile routes:", err); }

  // Character AI routes delegated to routes/character.routes.ts
  try {
    const { registerCharacterRoutes } = await import("./routes/character.routes.js");
    registerCharacterRoutes(app);
  } catch (err) { console.error("Failed to load character routes:", err); }

  // Welcome + overview routes delegated to routes/welcome.routes.ts
  try {
    const { registerWelcomeRoutes } = await import("./routes/welcome.routes.js");
    registerWelcomeRoutes(app);
  } catch (err) { console.error("Failed to load welcome routes:", err); }

  // Rollback routes delegated to routes/rollback.routes.ts
  try {
    const { registerRollbackRoutes } = await import("./routes/rollback.routes.js");
    registerRollbackRoutes(app);
  } catch (err) { console.error("Failed to load rollback routes:", err); }

  // Ticket + autorole + project + admin routes delegated to routes/ticket.routes.ts
  try {
    const { registerTicketRoutes, registerAutoroleRoutes, registerProjectRoutes, registerAdminRoutes } = await import("./routes/ticket.routes.js");
    registerTicketRoutes(app);
    registerAutoroleRoutes(app);
    registerProjectRoutes(app);
    registerAdminRoutes(app);
  } catch (err) { console.error("Failed to load ticket routes:", err); }

  // Notification routes
  try {
    const { registerNotificationRoutes } = await import("./routes/notification.routes.js");
    registerNotificationRoutes(app);
  } catch (err) { console.error("Failed to load notification routes:", err); }

  // Dashboard permission routes
  try {
    const { registerPermissionRoutes } = await import("./routes/permissions.routes.js");
    registerPermissionRoutes(app);
  } catch (err) { console.error("Failed to load permission routes:", err); }

  // AI Agent routes
  try {
    const { registerAiAgentRoutes } = await import("./routes/ai-agent.routes.js");
    registerAiAgentRoutes(app);
    console.log("AI Agent routes registered");
  } catch (err) { console.error("FAILED to load AI agent routes:", err); }

  // Audit routes (Phase 9.5)
  try {
    const { registerAuditRoutes } = await import("./routes/audit.routes.js");
    registerAuditRoutes(app);
  } catch (err) { console.error("Failed to load audit routes:", err); }

  // Global Admin Panel routes (/api/admin/*)
  try {
    const { registerAdminPanelRoutes } = await import("./routes/admin-panel.routes.js");
    registerAdminPanelRoutes(app);
  } catch (err) { console.error("Failed to load admin panel routes:", err); }

  // Admin AI routes
  try {
    const { registerAdminAiRoutes } = await import("./routes/admin-ai.routes.js");
    registerAdminAiRoutes(app);
    console.log("Admin AI routes registered");
  } catch (err) { console.error("Failed to load admin AI routes:", err); }

  // Admin Lavalink routes
  try {
    const { registerAdminLavalinkRoutes } = await import("./routes/admin-lavalink.routes.js");
    registerAdminLavalinkRoutes(app);
    console.log("Admin Lavalink routes registered");
  } catch (err) { console.error("Failed to load admin Lavalink routes:", err); }

  // Global anonymous rate limit: 30 req/min per IP on all /api/* routes (Phase 9.7.6)
  try {
    const { globalAnonLimiter } = await import("./middleware/rate-limiter.js");
    app.use("/api", (req, res, next) => {
      const auth = req.headers.authorization;
      if (!auth) return globalAnonLimiter(req, res, next);
      next();
    });
  } catch { /* skip */ }

  return httpServer;
}
