import path from "path";
import type { Express } from "express";
import { type Server } from "http";
import { fork } from "child_process";
export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // CORS handled in server/index.ts with proper origin validation

  // SECURITY: mount the global anonymous rate limiter BEFORE any route
  // registration — Express matches middleware in registration order, so mounting
  // it after the route handlers (the old position at the bottom of this
  // function) meant it NEVER ran and every /api route was unthrottled.
  try {
    const { globalAnonLimiter } = await import("./middleware/rate-limiter.js");
    app.use("/api", (req, res, next) => {
      const auth = req.headers.authorization;
      if (!auth) return globalAnonLimiter(req, res, next);
      next();
    });
  } catch { /* skip */ }

  // Start discord bot
  const missingKeys = [];
  if (!process.env.DISCORD_CLIENT_ID) missingKeys.push("DISCORD_CLIENT_ID");
  if (!process.env.DISCORD_CLIENT_SECRET) missingKeys.push("DISCORD_CLIENT_SECRET");
  if (!process.env.DISCORD_BOT_TOKEN) missingKeys.push("DISCORD_BOT_TOKEN");

  console.log("\x1b[36m%s\x1b[0m", "┌──────────────────────────────────────────────────┐");
  console.log("\x1b[36m%s\x1b[0m", "│             TOKYO AI SYSTEM STARTUP              │");
  console.log("\x1b[36m%s\x1b[0m", "├──────────────────────────────────────────────────┤");
  const port = process.env.PORT || "1096";
  const url = `http://localhost:${port}`;
  const padding = " ".repeat(50 - 14 - url.length);
  console.log("\x1b[36m%s\x1b[0m", `│  Dashboard:  ${url}${padding}│`);
  
  if (missingKeys.length > 0) {
    console.log("\x1b[31m%s\x1b[0m", `│  Config:     Missing ${missingKeys.length} Keys!              │`);
    missingKeys.forEach(key => {
      console.log("\x1b[31m%s\x1b[0m", `│  - ${key.padEnd(41)} │`);
    });
  } else {
    console.log("\x1b[32m%s\x1b[0m", "│  Config:     All Keys Loaded                     │");
  }
  
  console.log("\x1b[36m%s\x1b[0m", "│  Status:     Booting Services...                 │");
  
  const isProd = process.env.NODE_ENV === "production";
  const botScript = isProd 
    ? path.join(process.cwd(), "dist", "bot.cjs")
    : path.join(process.cwd(), "discord_bot", "index.js");
  const botCwd = isProd 
    ? path.join(process.cwd(), "dist")
    : path.join(process.cwd(), "discord_bot");

  const botProcess = fork(botScript, [], {
    cwd: botCwd,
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

  // Receive execution results the bot pushes back (e.g. scheduled task runs).
  botProcess.on("message", async (m: any) => {
    try {
      if (m?.type === "SCHEDULED_TASK_RESULT") {
        const { recordScheduledTaskResult } = await import("./routes/scheduler.routes.js");
        await recordScheduledTaskResult(m.guildId, m.taskId, m.result);
      } else if (m?.type === "LOGS_TEST_RESULT") {
        const { resolveLogsTestResult } = await import("./lib/logs-test-bus.js");
        resolveLogsTestResult(m.reqId, { ok: Boolean(m.ok), channel: m.channel, error: m.error });
      } else if (m?.type === "STREAK_PANEL_RESULT") {
        const { resolveStreakPanelResult } = await import("./lib/streak-panel-bus.js");
        resolveStreakPanelResult(m.reqId, { ok: Boolean(m.ok), channelId: m.channelId, messageId: m.messageId, updated: m.updated, created: m.created, error: m.error });
      } else if (m?.type === "STREAK_LB_RESULT") {
        const { resolveStreakPanelResult } = await import("./lib/streak-panel-bus.js");
        resolveStreakPanelResult(m.reqId, { ok: Boolean(m.ok), rows: Array.isArray(m.rows) ? m.rows : [], error: m.error });
      }
    } catch (err) {
      console.error("Failed to handle bot IPC message:", err);
    }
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

  // Top-Up routes (Phase 5) delegated to routes/topup.routes.ts
  try {
    const { registerTopupRoutes } = await import("./routes/topup.routes.js");
    registerTopupRoutes(app);
  } catch (err) { console.error("Failed to load topup routes:", err); }

  // Admin billing routes (Phase 5) delegated to routes/admin-billing.routes.ts
  try {
    const { registerAdminBillingRoutes } = await import("./routes/admin-billing.routes.js");
    registerAdminBillingRoutes(app);
  } catch (err) { console.error("Failed to load admin billing routes:", err); }

  // Billing routes (Phase 6) delegated to routes/billing.routes.ts
  try {
    const { registerBillingRoutes } = await import("./routes/billing.routes.js");
    registerBillingRoutes(app);
  } catch (err) { console.error("Failed to load billing routes:", err); }

  // Usage routes (Phase 7) delegated to routes/usage.routes.ts
  try {
    const { registerUsageRoutes } = await import("./routes/usage.routes.js");
    registerUsageRoutes(app);
  } catch (err) { console.error("Failed to load usage routes:", err); }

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

  // Temp Voice (Join-to-Create) routes
  try {
    const { registerTempVoiceRoutes } = await import("./routes/temp-voice.routes.js");
    registerTempVoiceRoutes(app);
  } catch (err) { console.error("Failed to load temp voice routes:", err); }

  // Server Logs routes
  try {
    const { registerLogsRoutes } = await import("./routes/logs.routes.js");
    registerLogsRoutes(app);
  } catch (err) { console.error("Failed to load server logs routes:", err); }

  // Suggestions system settings routes
  try {
    const { registerSuggestionsRoutes } = await import("./routes/suggestions.routes.js");
    registerSuggestionsRoutes(app);
  } catch (err) { console.error("Failed to load suggestions settings routes:", err); }

  // Starboard (لوحة النجوم) — settings + stats
  try {
    const { registerStarboardRoutes } = await import("./routes/starboard.routes.js");
    registerStarboardRoutes(app);
  } catch (err) { console.error("Failed to load starboard routes:", err); }

  // Giveaways system routes
  try {
    const { registerGiveawaysRoutes } = await import("./routes/giveaways.routes.js");
    registerGiveawaysRoutes(app);
  } catch (err) { console.error("Failed to load giveaways routes:", err); }


  // Color Roles system routes
  try {
    const { registerColorsRoutes } = await import("./routes/colors.routes.js");
    registerColorsRoutes(app);
  } catch (err) { console.error("Failed to load color roles routes:", err); }

  // Streak system routes
  try {
    const { registerStreakRoutes } = await import("./routes/streak.routes.js");
    registerStreakRoutes(app);
  } catch (err) { console.error("Failed to load streak routes:", err); }

  // Commands system routes
  try {
    const { registerCommandsRoutes } = await import("./routes/commands.routes.js");
    registerCommandsRoutes(app);
  } catch (err) { console.error("Failed to load commands routes:", err); }

  // Auto Systems routes
  try {
    const { registerAutoSystemsRoutes } = await import("./routes/auto-systems.routes.js");
    registerAutoSystemsRoutes(app);
  } catch (err) { console.error("Failed to load auto systems routes:", err); }

  // Custom Messages routes
  try {
    const { registerCustomMessagesRoutes } = await import("./routes/custom-messages.routes.js");
    registerCustomMessagesRoutes(app);
  } catch (err) { console.error("Failed to load custom messages routes:", err); }

  // Applications routes
  try {
    const { registerApplicationsRoutes } = await import("./routes/applications.routes.js");
    registerApplicationsRoutes(app);
  } catch (err) { console.error("Failed to load applications routes:", err); }

  // Task Scheduler routes
  try {
    const { registerSchedulerRoutes } = await import("./routes/scheduler.routes.js");
    registerSchedulerRoutes(app);
  } catch (err) { console.error("Failed to load scheduler routes:", err); }

  // Islamic system routes (Adan / Adkar / Quran)
  try {
    const { registerIslamicRoutes } = await import("./routes/islamic.routes.js");
    registerIslamicRoutes(app);
  } catch (err) { console.error("Failed to load islamic routes:", err); }

  // Invite Tracker & Welcome routes
  try {
    const { registerInviteRoutes } = await import("./routes/invites.routes.js");
    registerInviteRoutes(app);
  } catch (err) { console.error("Failed to load invite tracker routes:", err); }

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

  // News & Announcements routes (/api/news, /api/admin/news)
  try {
    const { registerNewsRoutes } = await import("./routes/news.routes.js");
    registerNewsRoutes(app);
  } catch (err) { console.error("Failed to load news routes:", err); }

  // Admin AI routes
  try {
    const { registerAdminAiRoutes } = await import("./routes/admin-ai.routes.js");
    registerAdminAiRoutes(app);
    console.log("Admin AI routes registered");
  } catch (err) { console.error("Failed to load admin AI routes:", err); }

  // Admin Agent (AI site operator) routes
  try {
    const { registerAdminAgentRoutes } = await import("./routes/admin-agent.routes.js");
    registerAdminAgentRoutes(app);
    console.log("Admin Agent routes registered");
  } catch (err) { console.error("Failed to load admin agent routes:", err); }

  // User Agent — the admin agent's engine for an allowlisted user only
  try {
    const { registerUserAgentRoutes } = await import("./routes/user-agent.routes.js");
    registerUserAgentRoutes(app);
    console.log("User Agent routes registered");
  } catch (err) { console.error("Failed to load user agent routes:", err); }

  // Premium Gates — admin-controlled page/feature/limit gating + unlock events
  try {
    const { registerPremiumGatesRoutes } = await import("./routes/premium-gates.routes.js");
    registerPremiumGatesRoutes(app);
    console.log("Premium Gates routes registered");
  } catch (err) { console.error("Failed to load premium gates routes:", err); }

  // Canva connector (OAuth + agent design pipeline) for the user agent
  try {
    const { registerCanvaRoutes } = await import("./routes/canva.routes.js");
    registerCanvaRoutes(app);
    console.log("Canva routes registered");
  } catch (err) { console.error("Failed to load Canva routes:", err); }

  // Public site content (agent-managed blog posts + docs articles)
  try {
    const { registerContentRoutes } = await import("./routes/content.routes.js");
    registerContentRoutes(app);
    console.log("Content routes registered");
  } catch (err) { console.error("Failed to load content routes:", err); }

  // Admin Lavalink routes
  try {
    const { registerAdminLavalinkRoutes } = await import("./routes/admin-lavalink.routes.js");
    registerAdminLavalinkRoutes(app);
    console.log("Admin Lavalink routes registered");
  } catch (err) { console.error("Failed to load admin Lavalink routes:", err); }

  // Profile Customization — backgrounds & colors store + admin manager
  try {
    const { registerCustomizationRoutes } = await import("./routes/customization.routes.js");
    registerCustomizationRoutes(app);
    console.log("Profile Customization routes registered");
  } catch (err) { console.error("Failed to load profile customization routes:", err); }

  return httpServer;
}
