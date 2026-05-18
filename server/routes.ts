import fs from "fs";
import path from "path";
import cors from "cors";
import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage.js";
import { api } from "../shared/routes.js";
import { z } from "zod";
import crypto from "crypto";
import { createUser, findUserByDiscordId, generateSessionToken, storeDiscordToken, getDiscordToken, updateUserToken, getSessionUser, loadUsers, sanitizeUser } from "./auth.js";
import { fork } from "child_process";

const DISCORD_API_URL = "https://discord.com/api/v10";

// In-memory cache for guild data (key: discordToken, value: { data, expiresAt })
const guildsCache = new Map<string, { data: any[]; expiresAt: number }>();
const GUILDS_CACHE_TTL = 60_000; // 60 seconds

// Auth middleware to protect routes
const requireAuth = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    console.warn("requireAuth: No valid Bearer token provided");
    return res.status(401).json({ message: "Unauthorized - No token provided" });
  }

  const token = authHeader.split(" ")[1];
  
  let user = getSessionUser(token);

  // Fallback for session recovery after restart
  if (!user) {
    const users = loadUsers();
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

import { getSettings, getUsageData, saveSettings } from "./getjson.js";
import { getProtectionSettings, saveProtectionSettings } from "./protection.js";
export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // CORS for external access
  app.use(cors());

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
  
  try {
    const { registerAuthRoutes } = await import("./routes/auth.routes.js");
    registerAuthRoutes(app);
  } catch (err) {
    console.error("Failed to load auth routes:", err);
  }
  
  try {
    const { registerSettingsRoutes } = await import("./routes/settings.routes.js");
    registerSettingsRoutes(app);
  } catch (err) {
    console.error("Failed to load settings routes:", err);
  }
  
  app.post("/api/settings/update", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const data = req.body;
      const { guildId, ...guildSettings } = data;
      
      console.log(`[Settings] Update request received for guild: ${guildId}`, JSON.stringify(guildSettings));

      if (!guildId) {
        console.error("[Settings] Update failed: Missing guildId in request body");
        return res.status(400).json({ error: "Missing guildId" });
      }

      // Load all settings
      const allSettings = getSettings() || {};
      
      // Ensure specific guild exists with unique ID as key
      const currentGuildData = allSettings[guildId] || {};

      // Merge only needed fields and preserve setupDate
      allSettings[guildId] = {
        ...currentGuildData,
        ...guildSettings,
        guildId, // Ensure ID consistency
        setupDate: currentGuildData.setupDate || new Date().toISOString()
      };

      console.log(`[Settings] Writing updated settings for guild ${guildId} to disk...`);
      const success = saveSettings(allSettings);
      
      if (success) {
        console.log(`[Settings] File write SUCCESS for guild ${guildId}`);
        res.json({ success: true });
      } else {
        console.error(`[Settings] File write FAILED for guild ${guildId}`);
        res.status(500).json({ error: "Failed to write settings file" });
      }
    } catch (error: any) {
      console.error("[Settings] Critical update error:", error);
      res.status(500).json({ error: error.message });
    }
  });


  app.get("/api/protection/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const allSettings = getProtectionSettings();
      res.json(allSettings[guildId] || null);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/protection/update", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId, settings } = req.body;
      if (!guildId) return res.status(400).json({ error: "Missing guildId" });
      
      const allSettings = getProtectionSettings();
      allSettings[guildId] = settings;
      
      const success = saveProtectionSettings(allSettings);
      if (success) {
        res.json({ success: true });
      } else {
        res.status(500).json({ error: "Failed to save protection settings" });
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Subscription routes delegated to routes/subscription.routes.ts
  try {
    const { registerSubscriptionRoutes } = await import("./routes/subscription.routes.js");
    registerSubscriptionRoutes(app);
  } catch (err) { console.error("Failed to load subscription routes:", err); }

  // ── Bot Profile ────────────────────────────────────────────────────────────
  const BOT_PROFILE_PATH = path.join(process.cwd(), "discord_bot", "botprofile.json");
  const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN || "";

  const loadBotProfiles = () => {
    try {
      if (!fs.existsSync(BOT_PROFILE_PATH)) fs.writeFileSync(BOT_PROFILE_PATH, JSON.stringify({}, null, 2));
      return JSON.parse(fs.readFileSync(BOT_PROFILE_PATH, "utf8"));
    } catch { return {}; }
  };

  const saveBotProfiles = (data: any) => {
    fs.writeFileSync(BOT_PROFILE_PATH, JSON.stringify(data, null, 2));
  };

  const resetBotGuildNickname = async (guildId: string) => {
    try {
      await fetch(`https://discord.com/api/v10/guilds/${guildId}/members/@me`, {
        method: "PATCH",
        headers: { Authorization: `Bot ${BOT_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ nick: null }),
      });
    } catch (e) { console.error("[BotProfile] Failed to reset nickname:", e); }
  };

  const setBotGuildNickname = async (guildId: string, nick: string) => {
    try {
      await fetch(`https://discord.com/api/v10/guilds/${guildId}/members/@me`, {
        method: "PATCH",
        headers: { Authorization: `Bot ${BOT_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ nick }),
      });
    } catch (e) { console.error("[BotProfile] Failed to set nickname:", e); }
  };

  app.get("/api/botprofile/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const profiles = loadBotProfiles();
      res.json({ profile: profiles[guildId] || null });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  const updateBotGuildAvatar = async (guildId: string, avatar: string | null) => {
    if (!avatar) return;
    try {
      const r = await fetch(`https://discord.com/api/v10/guilds/${guildId}/members/@me`, {
        method: "PATCH",
        headers: { Authorization: `Bot ${BOT_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ avatar }),
      });
      const data = await r.json() as any;
      if (!r.ok) {
        console.error("[BotProfile] Discord guild avatar error:", data);
        throw new Error("guild avatar failed");
      } else {
        console.log(`[BotProfile] ✅ Updated guild avatar for ${guildId}`);
      }
    } catch (e) {
      console.error("[BotProfile] Failed to update guild avatar:", e);
      throw e;
    }
  };

  app.post("/api/botprofile/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const { name, avatar, banner } = req.body;
      const profiles = loadBotProfiles();
      const existing = profiles[guildId] || {};
      profiles[guildId] = {
        name: name || "Drox",
        avatar: avatar || existing.avatar || null,
        banner: banner || existing.banner || null,
        savedAt: new Date().toISOString(),
      };
      saveBotProfiles(profiles);

      const errors: string[] = [];

      if (name) {
        try { await setBotGuildNickname(guildId, name); }
        catch { errors.push("nickname"); }
      }

      if (avatar) {
        try { await updateBotGuildAvatar(guildId, avatar); }
        catch { errors.push("avatar"); }
      }

      res.json({ success: true, errors });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Character AI ───────────────────────────────────────────────────────────
  const CHARACTERS_PATH = path.join(process.cwd(), "discord_bot", "charcters.json");
  const MODALAI_PATH    = path.join(process.cwd(), "discord_bot", "modalai.json");

  const loadCharacters = () => {
    try {
      if (!fs.existsSync(CHARACTERS_PATH)) fs.writeFileSync(CHARACTERS_PATH, JSON.stringify({}, null, 2));
      return JSON.parse(fs.readFileSync(CHARACTERS_PATH, "utf8"));
    } catch { return {}; }
  };
  const saveCharacters = (data: any) => fs.writeFileSync(CHARACTERS_PATH, JSON.stringify(data, null, 2));

  app.get("/api/modalai", requireAuth, (_req, res) => {
    try {
      if (!fs.existsSync(MODALAI_PATH)) return res.json({ chatModels: [], imageModels: [] });
      res.json(JSON.parse(fs.readFileSync(MODALAI_PATH, "utf8")));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get("/api/character/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const chars = loadCharacters();
      res.json({ character: chars[req.params.guildId] || null });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post("/api/character/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const { name, personality, customPrompt, chatModel, imageModel, features, channels } = req.body;
      const chars = loadCharacters();
      const existing = chars[guildId] || { usage: { tokens: 0, requests: 0 } };
      chars[guildId] = {
        ...existing,
        name: name || "Assistant",
        personality: personality || "friendly",
        customPrompt: customPrompt || "",
        chatModel: chatModel || "ktai-inc-provider1/gpt-5.3-codex",
        imageModel: imageModel || "black-forest-labs/flux-2-pro",
        features: features || { generateImages: false, createFiles: false, voiceMessages: false },
        channels: channels || [],
        updatedAt: new Date().toISOString(),
      };
      saveCharacters(chars);
      res.json({ success: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get("/api/character/:guildId/usage", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const chars = loadCharacters();
      const char = chars[req.params.guildId];
      res.json({ usage: char?.usage || { tokens: 0, requests: 0 } });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.get("/api/character/:guildId/stats", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const chars = loadCharacters();
      const char = chars[req.params.guildId];
      if (!char) return res.json({ usage: { tokens: 0, requests: 0, imageRequests: 0 }, usageStats: { chatByDay: {}, imageByDay: {}, models: {} } });

      // بناء بيانات 7 أيام و30 يوم وسنة للمخططات
      const stats = char.usageStats || { chatByDay: {}, imageByDay: {}, models: {} };
      const usage = char.usage || { tokens: 0, requests: 0, imageRequests: 0 };

      function buildDays(n: number) {
        const days: { date: string; chatReqs: number; chatTokens: number; imageReqs: number }[] = [];
        for (let i = n - 1; i >= 0; i--) {
          const d = new Date(); d.setDate(d.getDate() - i);
          const key = d.toISOString().slice(0, 10);
          days.push({
            date: key,
            chatReqs:   stats.chatByDay?.[key]?.requests  || 0,
            chatTokens: stats.chatByDay?.[key]?.tokens    || 0,
            imageReqs:  stats.imageByDay?.[key]?.requests || 0,
          });
        }
        return days;
      }

      function buildMonths(n: number) {
        const months: { date: string; chatReqs: number; chatTokens: number; imageReqs: number }[] = [];
        for (let i = n - 1; i >= 0; i--) {
          const d = new Date(); d.setMonth(d.getMonth() - i); d.setDate(1);
          const prefix = d.toISOString().slice(0, 7);
          const chatReqs   = Object.entries(stats.chatByDay  || {}).filter(([k]) => k.startsWith(prefix)).reduce((s, [, v]: any) => s + (v.requests || 0), 0);
          const chatTokens = Object.entries(stats.chatByDay  || {}).filter(([k]) => k.startsWith(prefix)).reduce((s, [, v]: any) => s + (v.tokens   || 0), 0);
          const imageReqs  = Object.entries(stats.imageByDay || {}).filter(([k]) => k.startsWith(prefix)).reduce((s, [, v]: any) => s + (v.requests || 0), 0);
          months.push({ date: prefix, chatReqs, chatTokens, imageReqs });
        }
        return months;
      }

      res.json({
        usage,
        models: stats.models || {},
        week:   buildDays(7),
        month:  buildDays(30),
        year:   buildMonths(12),
      });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // ──────────────────────────────────────────────────────────────────────────

  app.get("/api/welcome/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const welcomePath = path.join(process.cwd(), "discord_bot", "welcome.json");
      if (fs.existsSync(welcomePath)) {
        const data = JSON.parse(fs.readFileSync(welcomePath, "utf8"));
        res.json(data[guildId] || null);
      } else {
        res.json(null);
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Serve welcome background image for preview
  app.get("/api/welcome/bg-image/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const welcomePath = path.join(process.cwd(), "discord_bot", "welcome.json");
      if (!fs.existsSync(welcomePath)) return res.status(404).end();
      const data = JSON.parse(fs.readFileSync(welcomePath, "utf8"));
      const cfg = data[guildId];
      if (!cfg?.image?.backgroundPath) return res.status(404).end();
      const imgPath = path.join(process.cwd(), "discord_bot", "image", "welcome", path.basename(cfg.image.backgroundPath));
      if (!fs.existsSync(imgPath)) return res.status(404).end();
      res.sendFile(imgPath);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Upload welcome background image
  app.post("/api/welcome/upload-bg", requireAuth, requireGuildAccess, (req: any, res) => {
    try {
      const multer = require("multer");
      const imageDir = path.join(process.cwd(), "discord_bot", "image", "welcome");
      if (!fs.existsSync(imageDir)) fs.mkdirSync(imageDir, { recursive: true });

      const guildId = (req.query?.guildId || req.body?.guildId || Date.now()) as string;
      const storage = multer.diskStorage({
        destination: (_req: any, _file: any, cb: any) => cb(null, imageDir),
        filename: (_req: any, file: any, cb: any) => {
          const ext = path.extname(file.originalname).toLowerCase() || ".png";
          cb(null, `bg_${guildId}${ext}`);
        },
      });
      const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } }).single("file");
      upload(req, res, (err: any) => {
        if (err) return res.status(400).json({ error: err.message });
        if (!req.file) return res.status(400).json({ error: "No file uploaded" });
        res.json({ path: req.file.filename, success: true });
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/agent-overview", requireAuth, (req, res) => {
    try {
      const filePath = path.join(process.cwd(), "discord_bot", "overviewagent.json");
      if (fs.existsSync(filePath)) {
        res.json(JSON.parse(fs.readFileSync(filePath, "utf8")));
      } else {
        res.json({});
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/server-overview/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const overviewPath = path.join(process.cwd(), "discord_bot", "core", "memory", guildId, "overviewserver.json");
      
      let data: any = {
        stats: { joins: 0, leaves: 0, agent_uses: 0 },
        daily_stats: [],
        recent_activity: []
      };

      if (fs.existsSync(overviewPath)) {
        data = JSON.parse(fs.readFileSync(overviewPath, "utf8"));
      }

      res.json({
        stats: data.stats,
        chartData: data.daily_stats,
        logs: (data.recent_activity || []).slice(0, 5)
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── Usage API: Full stats for Usage.tsx dashboard ──────────────────────
  app.get("/api/usage/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const CORE_MEM = path.join(process.cwd(), "discord_bot", "core", "memory", guildId);
      const overviewPath = path.join(CORE_MEM, "overviewserver.json");
      const flytPath = path.join(CORE_MEM, "flyt.json");
      const settingsPath = path.join(process.cwd(), "discord_bot", "settings.json");

      // Load all data files
      const overviewData: any = fs.existsSync(overviewPath)
        ? JSON.parse(fs.readFileSync(overviewPath, "utf8"))
        : { stats: { joins: 0, leaves: 0, agent_uses: 0 }, daily_stats: [], recent_activity: [], daily_limit: null };

      const flytData: any = fs.existsSync(flytPath)
        ? JSON.parse(fs.readFileSync(flytPath, "utf8"))
        : { actionsCount: 0, stats: { daily: {}, totalActions: 0 } };

      let plan = "free";
      if (fs.existsSync(settingsPath)) {
        try {
          const settings = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
          plan = (settings[guildId]?.plan || "free").toLowerCase();
        } catch {}
      }

      // Daily limit status
      const today = new Date().toISOString().split("T")[0];
      const dailyLimitData = overviewData.daily_limit || { date: today, count: 0, limit: 100 };
      if (dailyLimitData.date !== today) {
        dailyLimitData.count = 0;
        dailyLimitData.date = today;
      }
      const dailyRemaining = Math.max(0, 100 - dailyLimitData.count);
      const now = new Date();
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      const msUntilReset = midnight.getTime() - now.getTime();
      const hoursLeft = Math.floor(msUntilReset / 3600000);
      const minsLeft = Math.floor((msUntilReset % 3600000) / 60000);

      // Monthly stats — sum daily_stats for current month
      const currentMonth = today.slice(0, 7); // "YYYY-MM"
      const currentYear = today.slice(0, 4);
      const dailyStats: any[] = overviewData.daily_stats || [];

      const monthlyActions = dailyStats
        .filter((d: any) => d.date.startsWith(currentMonth))
        .reduce((sum: number, d: any) => sum + (d.agent_uses || 0), 0);

      const yearlyActions = dailyStats
        .filter((d: any) => d.date.startsWith(currentYear))
        .reduce((sum: number, d: any) => sum + (d.agent_uses || 0), 0);

      const todayActions = dailyStats.find((d: any) => d.date === today)?.agent_uses || dailyLimitData.count || 0;
      const totalActions = overviewData.stats?.agent_uses || flytData.stats?.totalActions || flytData.actionsCount || 0;

      // Category counts from all recent activity
      const allActivity: any[] = overviewData.recent_activity || [];
      const categoryCounts = {
        aiChat: allActivity.filter((a: any) => a.action === "AI_CHAT").length,
        imageGen: allActivity.filter((a: any) =>
          a.action === "ACTION_EXECUTION" && (a.detail || "").toLowerCase().includes("generate_image")
        ).length,
        actions: allActivity.filter((a: any) =>
          a.action === "ACTION_EXECUTION" && !(a.detail || "").toLowerCase().includes("generate_image")
        ).length,
        joins: allActivity.filter((a: any) => a.action === "MEMBER_JOIN").length,
        leaves: allActivity.filter((a: any) => a.action === "MEMBER_LEAVE").length,
      };

      res.json({
        plan,
        isPro: plan === "pro",
        totalActions,
        todayActions,
        monthlyActions,
        yearlyActions,
        dailyLimit: {
          limit: 100,
          used: dailyLimitData.count,
          remaining: dailyRemaining,
          isReached: dailyLimitData.count >= 100,
          resetInHours: hoursLeft,
          resetInMins: minsLeft,
          resetTimeLabel: `${hoursLeft}h ${minsLeft}m`
        },
        dailyChart: dailyStats.map((d: any) => ({
          date: d.date,
          agent_uses: d.agent_uses || 0,
          joins: d.joins || 0,
          leaves: d.leaves || 0
        })),
        serverStats: overviewData.stats || { joins: 0, leaves: 0, agent_uses: 0 },
        categoryCounts,
        recentActivity: allActivity.slice(0, 50),
        flytDaily: flytData.stats?.daily || {}
      });
    } catch (err: any) {
      console.error("[/api/usage] Error:", err.message);
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/welcome/update", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId, settings } = req.body;
      if (!guildId) return res.status(400).json({ error: "Missing guildId" });
      
      const welcomePath = path.join(process.cwd(), "discord_bot", "welcome.json");
      let allSettings = {};
      if (fs.existsSync(welcomePath)) {
        allSettings = JSON.parse(fs.readFileSync(welcomePath, "utf8"));
      }
      allSettings[guildId] = settings;
      fs.writeFileSync(welcomePath, JSON.stringify(allSettings, null, 2));
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/rollback/backup", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.body;
      if (!guildId) return res.status(400).json({ error: "Missing guildId" });

      const guildDir = path.join(process.cwd(), "discord_bot", "memory", guildId);
      if (!fs.existsSync(guildDir)) {
        fs.mkdirSync(guildDir, { recursive: true });
      }

      const rollbackPath = path.join(guildDir, "rollback.json");
      let backups = [];
      if (fs.existsSync(rollbackPath)) {
        backups = JSON.parse(fs.readFileSync(rollbackPath, "utf8"));
      }

      if (backups.length >= 3) {
        return res.status(400).json({ error: "Backups limit reached" });
      }

      // Fetch server data from Discord API
      const rolesRes = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/roles`, {
        headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }
      });
      const roles = rolesRes.ok ? await rolesRes.json() : [];

      const channelsRes = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/channels`, {
        headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }
      });
      const channels = channelsRes.ok ? await channelsRes.json() : [];

      const guildRes = await fetch(`${DISCORD_API_URL}/guilds/${guildId}`, {
        headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }
      });
      const guild = guildRes.ok ? await guildRes.json() : {};

      const newBackup = {
        timestamp: new Date().toISOString(),
        data: {
          roles,
          channels,
          emojis: guild.emojis || [],
          categories: channels.filter((c: any) => c.type === 4)
        }
      };

      backups.push(newBackup);
      fs.writeFileSync(rollbackPath, JSON.stringify(backups, null, 2));
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/rollback/import", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId, data } = req.body;
      if (!guildId || !data) return res.status(400).json({ error: "Missing data" });

      const guildDir = path.join(process.cwd(), "discord_bot", "memory", guildId);
      if (!fs.existsSync(guildDir)) {
        fs.mkdirSync(guildDir, { recursive: true });
      }

      const rollbackPath = path.join(guildDir, "rollback.json");
      let backups = [];
      if (fs.existsSync(rollbackPath)) {
        backups = JSON.parse(fs.readFileSync(rollbackPath, "utf8"));
      }

      if (backups.length >= 3) {
        return res.status(400).json({ error: "Backups limit reached" });
      }

      const newBackup = {
        timestamp: new Date().toISOString(),
        data: data,
        imported: true
      };

      backups.push(newBackup);
      fs.writeFileSync(rollbackPath, JSON.stringify(backups, null, 2));
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/rollback/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const rollbackPath = path.join(process.cwd(), "discord_bot", "memory", guildId, "rollback.json");
      if (fs.existsSync(rollbackPath)) {
        res.json(JSON.parse(fs.readFileSync(rollbackPath, "utf8")));
      } else {
        res.json([]);
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete("/api/rollback/:guildId/:timestamp", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId, timestamp } = req.params;
      const rollbackPath = path.join(process.cwd(), "discord_bot", "memory", guildId, "rollback.json");
      if (fs.existsSync(rollbackPath)) {
        let backups = JSON.parse(fs.readFileSync(rollbackPath, "utf8"));
        backups = backups.filter((b: any) => b.timestamp !== timestamp);
        fs.writeFileSync(rollbackPath, JSON.stringify(backups, null, 2));
        res.json({ success: true });
      } else {
        res.status(404).json({ error: "No backups found" });
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/rollback/restore", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId, timestamp, options } = req.body;
      const rollbackPath = path.join(process.cwd(), "discord_bot", "memory", guildId, "rollback.json");
      
      if (!fs.existsSync(rollbackPath)) {
        return res.status(404).json({ error: "No backups found" });
      }

      const backups = JSON.parse(fs.readFileSync(rollbackPath, "utf8"));
      const backup = backups.find((b: any) => b.timestamp === timestamp);

      if (!backup) {
        return res.status(404).json({ error: "Backup not found" });
      }

      console.log(`Executing restore for guild ${guildId} with backup from ${timestamp}`, options);
      
      const DISCORD_API = "https://discord.com/api/v10";
      const headers = { 
        Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}`,
        "Content-Type": "application/json"
      };

      // 1. Delete all if requested
      if (options.deleteAll) {
        const currentChannelsRes = await fetch(`${DISCORD_API}/guilds/${guildId}/channels`, { headers });
        if (currentChannelsRes.ok) {
          const channels = await currentChannelsRes.json();
          for (const channel of channels) {
            await fetch(`${DISCORD_API}/channels/${channel.id}`, { method: "DELETE", headers });
          }
        }
        
        const currentRolesRes = await fetch(`${DISCORD_API}/guilds/${guildId}/roles`, { headers });
        if (currentRolesRes.ok) {
          const roles = await currentRolesRes.json();
          for (const role of roles) {
            if (role.name !== "@everyone" && !role.managed) {
              await fetch(`${DISCORD_API}/guilds/${guildId}/roles/${role.id}`, { method: "DELETE", headers });
            }
          }
        }
      }

      // 2. Restore Roles
      if (options.roles && backup.data.roles) {
        const currentRolesRes = await fetch(`${DISCORD_API}/guilds/${guildId}/roles`, { headers });
        const currentRoles = currentRolesRes.ok ? await currentRolesRes.json() : [];
        
        for (const roleData of backup.data.roles) {
          if (roleData.name === "@everyone") continue;
          
          // Basic avoid duplication by name
          const exists = currentRoles.find((r: any) => r.name === roleData.name);
          if (!exists) {
            await fetch(`${DISCORD_API}/guilds/${guildId}/roles`, {
              method: "POST",
              headers,
              body: JSON.stringify({
                name: roleData.name,
                color: roleData.color,
                hoist: roleData.hoist,
                permissions: roleData.permissions,
                mentionable: roleData.mentionable
              })
            });
          }
        }
      }

      // 3. Restore Categories & Channels
      if ((options.categories || options.channels) && backup.data.channels) {
        const currentChannelsRes = await fetch(`${DISCORD_API}/guilds/${guildId}/channels`, { headers });
        const currentChannels = currentChannelsRes.ok ? await currentChannelsRes.json() : [];
        
        const categoryMap = new Map();

        // Restore Categories first
        if (options.categories) {
          const categories = backup.data.channels.filter((c: any) => c.type === 4);
          for (const cat of categories) {
            const exists = currentChannels.find((c: any) => c.name === cat.name && c.type === 4);
            if (!exists) {
              const res = await fetch(`${DISCORD_API}/guilds/${guildId}/channels`, {
                method: "POST",
                headers,
                body: JSON.stringify({ name: cat.name, type: 4 })
              });
              if (res.ok) {
                const newCat = await res.json();
                categoryMap.set(cat.id, newCat.id);
              }
            } else {
              categoryMap.set(cat.id, exists.id);
            }
          }
        }

        // Restore Channels
        if (options.channels) {
          const channels = backup.data.channels.filter((c: any) => c.type !== 4);
          for (const chan of channels) {
            const exists = currentChannels.find((c: any) => c.name === chan.name && c.type === chan.type);
            if (!exists) {
              await fetch(`${DISCORD_API}/guilds/${guildId}/channels`, {
                method: "POST",
                headers,
                body: JSON.stringify({
                  name: chan.name,
                  type: chan.type,
                  parent_id: categoryMap.get(chan.parent_id) || null,
                  topic: chan.topic,
                  nsfw: chan.nsfw
                })
              });
            }
          }
        }
      }

      res.json({ success: true, message: "Restore completed successfully" });
    } catch (err: any) {
      console.error("Restore error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/tickets/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const ticketPath = path.join(process.cwd(), "discord_bot", "ActionTools", "ticket.json");
      if (fs.existsSync(ticketPath)) {
        const data = JSON.parse(fs.readFileSync(ticketPath, "utf8"));
        const guildData = data[guildId];
        if (guildData) {
          if (guildData.configs) {
            // Return the config part of each panel for the frontend
            return res.json(guildData.configs.map((c: any) => ({ ...c.config, id: c.id })));
          } else if (guildData.config) {
            return res.json([{ ...guildData.config, id: "legacy" }]);
          }
        }
        res.json([]);
      } else {
        res.json([]);
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/tickets/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const { config } = req.body;
      const ticketPath = path.join(process.cwd(), "discord_bot", "ActionTools", "ticket.json");
      
      let allData = {};
      if (fs.existsSync(ticketPath)) {
        allData = JSON.parse(fs.readFileSync(ticketPath, "utf8"));
      }
      
      const prevData = allData[guildId] || { configs: [], activeTickets: {} };
      let configs = prevData.configs || [];
      
      // Migration for legacy single config
      if (prevData.config && configs.length === 0) {
        configs.push({
          id: "legacy",
          config: prevData.config,
          messageId: prevData.messageId,
          channelId: prevData.channelId
        });
        delete prevData.config;
        delete prevData.messageId;
        delete prevData.channelId;
      }

      let panelIndex = -1;
      if (config.id) {
        panelIndex = configs.findIndex((c: any) => c.id === config.id);
      }

      if (panelIndex > -1) {
        configs[panelIndex].config = config;
      } else {
        const newId = Date.now().toString();
        config.id = newId; // Assign ID to the config itself for frontend
        configs.push({
          id: newId,
          config: config
        });
        panelIndex = configs.length - 1;
      }

      allData[guildId] = {
        ...prevData,
        configs: configs
      };

      fs.writeFileSync(ticketPath, JSON.stringify(allData, null, 2));

      // Notify the bot process via IPC to handle Discord updates
      const botProcess = (global as any).botProcess;
      if (botProcess) {
        console.log(`[IPC] Sending UPDATE_TICKET to bot for guild ${guildId}, panel ${configs[panelIndex].id}`);
        botProcess.send({ type: 'UPDATE_TICKET', guildId, panelId: configs[panelIndex].id });
      }
      
      res.json({ success: true, config: configs[panelIndex].config });
    } catch (error: any) {
      console.error("[Tickets API Error]", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/tickets/:guildId/stats", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const ticketPath = path.join(process.cwd(), "discord_bot", "ActionTools", "ticket.json");
      if (!fs.existsSync(ticketPath)) return res.json({ totalOpen: 0, panelCount: 0, topStaff: [], panelStats: [] });
      const data = JSON.parse(fs.readFileSync(ticketPath, "utf8"));
      const guildData = data[guildId] || {};
      const activeTickets = guildData.activeTickets || {};
      const configs = guildData.configs || [];
      const staffPoints = guildData.staffPoints || {};
      const totalOpen = Object.keys(activeTickets).length;
      const panelCount = configs.length;
      const topStaff = Object.entries(staffPoints)
        .map(([userId, points]) => ({ userId, points: points as number }))
        .sort((a, b) => b.points - a.points)
        .slice(0, 10);
      const authHeader = req.headers.authorization;
      const token = authHeader?.split(" ")[1];
      const discordToken = getDiscordToken(token!);
      let staffDetails = topStaff.map(s => ({
        ...s,
        username: `User ${s.userId.slice(-4)}`,
        globalName: `User ${s.userId.slice(-4)}`,
        avatar: `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(s.userId) % BigInt(5))}.png`
      }));
      if (discordToken) {
        try {
          const membersRes = await fetch(`https://discord.com/api/v10/guilds/${guildId}/members?limit=1000`, {
            headers: { Authorization: `Bearer ${discordToken}` }
          });
          if (membersRes.ok) {
            const members: any[] = await membersRes.json();
            staffDetails = topStaff.map(s => {
              const member = members.find((m: any) => m.user?.id === s.userId);
              const avatar = member?.user?.avatar
                ? `https://cdn.discordapp.com/avatars/${s.userId}/${member.user.avatar}.png`
                : `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(s.userId) % BigInt(5))}.png`;
              return {
                ...s,
                username: member?.nick || member?.user?.global_name || member?.user?.username || `User ${s.userId.slice(-4)}`,
                globalName: member?.user?.global_name || member?.user?.username || `User ${s.userId.slice(-4)}`,
                avatar
              };
            });
          }
        } catch (e) { console.error("[TicketStats] Failed to fetch members:", e); }
      }
      const panelStats = configs.map((c: any) => ({
        id: c.id,
        name: c.config?.name || "Untitled",
        openTickets: Object.values(activeTickets).filter((t: any) => t.panelId === c.id || t.configId === c.id).length
      }));
      res.json({ totalOpen, panelCount, topStaff: staffDetails, panelStats });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.delete("/api/tickets/:guildId/:id", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId, id } = req.params;
      const ticketPath = path.join(process.cwd(), "discord_bot", "ActionTools", "ticket.json");
      if (fs.existsSync(ticketPath)) {
        const data = JSON.parse(fs.readFileSync(ticketPath, "utf8"));
        if (data[guildId] && data[guildId].configs) {
          data[guildId].configs = data[guildId].configs.filter((c: any) => c.id !== id);
          fs.writeFileSync(ticketPath, JSON.stringify(data, null, 2));
        }
      }
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
  // ─── AutoRole API ─────────────────────────────────────────────
  app.get("/api/autorole/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const autoroleFile = path.join(process.cwd(), "discord_bot", "ActionTools", "autorole.json");
      if (fs.existsSync(autoroleFile)) {
        const data = JSON.parse(fs.readFileSync(autoroleFile, "utf8"));
        return res.json(data[guildId] || { humanRoles: [], botRoles: [], inviteRoles: [] });
      }
      res.json({ humanRoles: [], botRoles: [], inviteRoles: [] });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/autorole/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const { humanRoles, botRoles, inviteRoles } = req.body;
      const autoroleFile = path.join(process.cwd(), "discord_bot", "ActionTools", "autorole.json");
      let all: any = {};
      if (fs.existsSync(autoroleFile)) {
        all = JSON.parse(fs.readFileSync(autoroleFile, "utf8"));
      }
      all[guildId] = { humanRoles: humanRoles || [], botRoles: botRoles || [], inviteRoles: inviteRoles || [] };
      fs.writeFileSync(autoroleFile, JSON.stringify(all, null, 2));
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Projects API
  app.post("/api/projects", requireAuth, async (req, res) => {
    try {
      const { description } = req.body;
      const user = (req as any).user;
      
      console.log("Creating project for user:", user.id);

      if (!description) {
        return res.status(400).json({ error: "Description is required" });
      }

      const project = await storage.createProject({
        name: description.split("\n")[0].substring(0, 30) || "New Project",
        description,
        userId: String(user.id),
        status: "creating",
        files: []
      });

      console.log("Project created with ID:", project.id);

      // Create initial chat message
      await storage.createMessage({
        projectId: project.id,
        role: "user",
        content: description,
        type: "text"
      });

      // Automatically trigger the first agent thinking
      try {
        const agentUrl = `${req.protocol}://${req.get("host")}/api/agent/chat`;
        fetch(agentUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": req.headers.authorization || ""
          },
          body: JSON.stringify({
            projectId: project.id,
            message: description
          })
        }).catch(err => console.error("Agent init fetch error:", err));
      } catch (agentErr) {
        console.error("Agent init setup error:", agentErr);
      }

      res.json(project);
    } catch (error: any) {
      console.error("Project creation error in route:", error);
      res.status(500).json({ error: error.message || "Failed to create project" });
    }
  });

  app.get("/api/projects", requireAuth, async (req, res) => {
    try {
      const user = (req as any).user;
      const projects = await storage.getUserProjects(user.id);
      res.json(projects);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/projects/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const project = await storage.getProject(parseInt(id));
      if (!project) return res.status(404).send("Project not found");
      res.json(project);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/projects/:id/messages", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const messages = await storage.getProjectMessages(parseInt(id));
      res.json(messages);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/projects/:id/files/:filename", requireAuth, async (req, res) => {
    try {
      const { id, filename } = req.params;
      const filePath = path.join(process.cwd(), "projects", id, filename);
      if (fs.existsSync(filePath)) {
        res.send(fs.readFileSync(filePath, "utf8"));
      } else {
        res.status(404).send("File not found");
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });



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

  // Server settings endpoint
  app.get("/api/server-settings/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    const { guildId } = req.params;
    try {
      // In a real app, fetch from DB. Mocking for now.
      const settings = {
        guildId,
        Response: "Welcome to our server!",
        plan: "premium",
        enabled: true,
        language: "ar"
      };
      res.json(settings);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch settings" });
    }
  });

  app.post("/api/setup", async (req, res) => {
    const { guildId, data } = req.body;
    try {
      console.log(`Updating settings for guild ${guildId}:`, data);
      // Simulate DB update
      res.json({ success: true, settings: data });
    } catch (error) {
      res.status(500).json({ message: "Failed to update settings" });
    }
  });

  // Admin Management Endpoints
  app.get("/api/admin/users", async (req, res) => {
    // In a real app, you'd fetch from database. Using mock for now.
    res.json([
      { id: "1", username: "admin", email: "admin@flyt.ai", role: "admin", subscription: "enterprise", permissions: ["all"] },
      { id: "2", username: "user1", email: "user1@gmail.com", role: "user", subscription: "pro", permissions: ["read_files"] },
      { id: "3", username: "guest", email: "guest@flyt.ai", role: "user", subscription: "free", permissions: [] },
    ]);
  });

  app.post("/api/admin/users/:id/role", async (req, res) => {
    const { id } = req.params;
    const { role, subscription } = req.body;
    // Simulate update
    res.json({ success: true, id, role, subscription });
  });

  app.get("/api/admin/permissions", async (req, res) => {
    res.json({
      allowNonAdminsRead: false,
      allowRemoteSaving: true,
      maintenanceMode: false,
      debugLogging: true,
      restrictEnv: true,
      readOnlyTeam: true
    });
  });

  // Check auth status
  app.get("/api/auth/me", (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    // For now, just verify token exists
    // In production, you'd validate against a session store
    res.json({ authenticated: true });
  });

  return httpServer;
}
