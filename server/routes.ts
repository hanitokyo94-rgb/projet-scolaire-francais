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

// Encryption helper
const ENCRYPTION_KEY = process.env.RESPONSE_ENCRYPTION_KEY || "fallback_key_32_chars_long_12345";
const encryptData = (data: any) => {
  if (process.env.NODE_ENV !== "production") return data;
  try {
    const text = JSON.stringify(data);
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv("aes-256-cbc", Buffer.from(ENCRYPTION_KEY.padEnd(32).slice(0, 32)), iv);
    let encrypted = cipher.update(text);
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    return {
      e: encrypted.toString("hex"),
      i: iv.toString("hex")
    };
  } catch (e) {
    console.error("Encryption error:", e);
    return data;
  }
};

interface GuildData {
  id: string;
  name: string;
  icon?: string;
  owner: boolean;
}

interface DiscordGuild extends GuildData {
  owner_id: string;
  permissions: number;
}

import { getSettings, getUsageData, saveSettings } from "./getjson.js";
import { getProtectionSettings, saveProtectionSettings } from "./protection.js";
import { registerAgent4Routes } from "./agent4-routes.js";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Register Agent 4 chat routes
  registerAgent4Routes(app);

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

  // API to get current user info safely
  app.get("/api/user", requireAuth, (req, res) => {
    res.json(sanitizeUser((req as any).user));
  });

  app.get("/api/me/balance", requireAuth, (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const discordId = user?.discordId || user?.id;
      const balancePath = path.join(process.cwd(), "agent4$.json");
      if (!fs.existsSync(balancePath)) return res.json({ balance: 0 });
      const data = JSON.parse(fs.readFileSync(balancePath, "utf-8"));
      const balance = discordId ? (data[discordId] ?? 0) : 0;
      return res.json({ balance });
    } catch {
      return res.json({ balance: 0 });
    }
  });

  // Public endpoint — bot guilds for landing page ticker (no auth needed)
  app.get("/api/public/bot-guilds", async (_req, res) => {
    try {
      const token = process.env.DISCORD_BOT_TOKEN;
      if (!token) return res.json([]);
      const response = await fetch("https://discord.com/api/v10/users/@me/guilds?with_counts=true", {
        headers: { Authorization: `Bot ${token}` },
      });
      if (!response.ok) return res.json([]);
      const guilds: any[] = await response.json();
      const result = guilds
        .filter((g) => (g.approximate_member_count || 0) >= 300)
        .sort((a, b) => (b.approximate_member_count || 0) - (a.approximate_member_count || 0))
        .map((g) => ({
          id: g.id,
          name: g.name,
          icon: g.icon
            ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png`
            : null,
          memberCount: g.approximate_member_count || 0,
        }));
      res.json(result);
    } catch {
      res.json([]);
    }
  });

  // API to get guilds
  app.get("/api/guilds", requireAuth, async (req, res) => {
    try {
      const user = (req as any).user;
      const authHeader = req.headers.authorization;
      const token = authHeader?.split(" ")[1];
      
      const guilds: GuildData[] = [
        {
          id: "default_server",
          name: "Default Tokyo Server",
          icon: undefined,
          owner: true
        }
      ];

      // If we have a real Discord token, fetch real guilds too
      if (token) {
        const discordToken = getDiscordToken(token);
        if (discordToken) {
          // Check cache first
          const cached = guildsCache.get(discordToken);
          if (cached && cached.expiresAt > Date.now()) {
            return res.json(cached.data);
          }

          try {
            const [guildsRes, botGuildsRes] = await Promise.all([
              fetch(`${DISCORD_API_URL}/users/@me/guilds`, {
                headers: { Authorization: `Bearer ${discordToken}` },
              }),
              fetch(`${DISCORD_API_URL}/users/@me/guilds`, {
                headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
              })
            ]);

            if (guildsRes.ok) {
              const userGuilds = await guildsRes.json() as DiscordGuild[];
              let botGuildIds: string[] = [];
              
              if (botGuildsRes.ok) {
                const botGuilds = await botGuildsRes.json();
                botGuildIds = botGuilds.map((g: any) => g.id);
              }

              const filteredGuilds = userGuilds
                .filter((g) => (BigInt(g.permissions) & BigInt(0x8)) === BigInt(0x8))
                .map((g) => ({
                  id: g.id,
                  name: g.name,
                  icon: g.icon,
                  owner: g.owner,
                  hasBot: botGuildIds.includes(g.id)
                }));
              guilds.push(...filteredGuilds);

              // Store in cache
              guildsCache.set(discordToken, { data: guilds, expiresAt: Date.now() + GUILDS_CACHE_TTL });
            } else {
              console.error("Discord API error:", await guildsRes.text());
            }
          } catch (err) {
            console.error("Error fetching Discord guilds:", err);
          }
        } else {
          console.warn("No Discord token found for session:", token);
        }
      }

      res.json(guilds);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
  app.get("/api/settings/get", requireAuth, (req, res) => {
    try {
      console.log("[Settings] GET request from user:", (req as any).user?.id);
      const data = getSettings();
      res.json(data);
    } catch (error: any) {
      console.error("[Settings] GET error:", error);
      res.status(500).json({ error: error.message });
    }
  });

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

  // ─── SUBSCRIPTION SYSTEM ───────────────────────────────────────────────────

  const SUBS_PATH = path.join(process.cwd(), "discord_bot", "subs.json");
  const CODES_PATH = path.join(process.cwd(), "discord_bot", "codes.json");
  const SETTINGS_PATH = path.join(process.cwd(), "discord_bot", "settings.json");
  const FREE_PATH = path.join(process.cwd(), "discord_bot", "free.json");

  const loadSubs = () => {
    try {
      if (!fs.existsSync(SUBS_PATH)) fs.writeFileSync(SUBS_PATH, JSON.stringify({ subscriptions: [] }, null, 2));
      return JSON.parse(fs.readFileSync(SUBS_PATH, "utf8"));
    } catch { return { subscriptions: [] }; }
  };

  const saveSubs = (data: any) => {
    fs.writeFileSync(SUBS_PATH, JSON.stringify(data, null, 2));
  };

  const loadCodes = () => {
    try {
      return JSON.parse(fs.readFileSync(CODES_PATH, "utf8"));
    } catch { return { codes: {} }; }
  };

  const saveCodes = (data: any) => {
    fs.writeFileSync(CODES_PATH, JSON.stringify(data, null, 2));
  };

  const loadFreeTrials = () => {
    try {
      if (!fs.existsSync(FREE_PATH)) {
        fs.writeFileSync(FREE_PATH, JSON.stringify({ trials: {} }, null, 2));
      }
      return JSON.parse(fs.readFileSync(FREE_PATH, "utf8"));
    } catch { return { trials: {} }; }
  };

  // Check if a code is a free trial code (must be before /:guildId to avoid conflict)
  app.get("/api/free-trial/code/:code", requireAuth, (req, res) => {
    try {
      const code = req.params.code.trim().toUpperCase();
      const freeData = loadFreeTrials();
      const trial = Object.values(freeData.trials || {}).find((t: any) => t.code === code) || null;
      res.json({ trial });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Check if a guild used a free trial
  app.get("/api/free-trial/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const freeData = loadFreeTrials();
      const trial = freeData.trials?.[guildId] || null;
      res.json({ trial });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  const setGuildPlan = (guildId: string, plan: string) => {
    try {
      const settings = JSON.parse(fs.readFileSync(SETTINGS_PATH, "utf8"));
      if (settings[guildId]) {
        settings[guildId].plan = plan;
        fs.writeFileSync(SETTINGS_PATH, JSON.stringify(settings, null, 2));
      }
    } catch (e) { console.error("setGuildPlan error:", e); }
  };

  // ── Bot Profile Helpers (defined early so checkExpiredSubs can use them) ──
  const _BP_PATH = path.join(process.cwd(), "discord_bot", "botprofile.json");
  const _BOT_TOK = "MTM4NjY1MjMzOTE3OTYyMjUwNA.GqOJJu.BEBgYldvePWuF-fwhvTUWT5vuvzzOXyBJveq8Y";

  const _loadBP = (): any => {
    try {
      if (!fs.existsSync(_BP_PATH)) fs.writeFileSync(_BP_PATH, JSON.stringify({}, null, 2));
      return JSON.parse(fs.readFileSync(_BP_PATH, "utf8"));
    } catch { return {}; }
  };
  const _saveBP = (d: any) => fs.writeFileSync(_BP_PATH, JSON.stringify(d, null, 2));

  const backupOriginalBotProfile = async () => {
    const profiles = _loadBP();
    if (profiles._backup) return;
    try {
      const r = await fetch("https://discord.com/api/v10/users/@me", { headers: { Authorization: `Bot ${_BOT_TOK}` } });
      if (!r.ok) return;
      const user = await r.json() as any;
      const backup: any = { name: user.username };
      if (user.avatar) {
        const ar = await fetch(`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=256`);
        backup.avatar = `data:image/png;base64,${Buffer.from(await ar.arrayBuffer()).toString("base64")}`;
      }
      if (user.banner) {
        const br = await fetch(`https://cdn.discordapp.com/banners/${user.id}/${user.banner}.png?size=600`);
        backup.banner = `data:image/png;base64,${Buffer.from(await br.arrayBuffer()).toString("base64")}`;
      }
      profiles._backup = backup;
      _saveBP(profiles);
      console.log("[BotProfile] ✅ Original Drox profile backed up");
    } catch (e) { console.error("[BotProfile] Backup error:", e); }
  };

  const restoreBotOriginalProfile = async () => {
    const profiles = _loadBP();
    const backup = profiles._backup;
    if (!backup) { console.log("[BotProfile] No backup found, cannot restore"); return; }
    try {
      const body: any = {};
      if (backup.avatar) body.avatar = backup.avatar;
      body.banner = backup.banner || null;
      const r = await fetch("https://discord.com/api/v10/users/@me", {
        method: "PATCH",
        headers: { Authorization: `Bot ${_BOT_TOK}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) { const err = await r.json(); console.error("[BotProfile] Restore failed:", err); }
      else console.log("[BotProfile] ✅ Restored bot to original Drox profile");
    } catch (e) { console.error("[BotProfile] Restore error:", e); }
  };

  // Check and expire subscriptions
  const checkExpiredSubs = () => {
    const data = loadSubs();
    const now = new Date();
    let changed = false;

    const kept: any[] = [];
    for (const sub of data.subscriptions || []) {
      if (sub.status === "active" && new Date(sub.expiresAt) <= now) {
        // اشتراك نشط انتهت مدته — خفّض السيرفر واحذف السجل
        setGuildPlan(sub.guildId, "free");
        // إذا كان max_monthly، أعد ضبط ملف البوت المخصص للسيرفر
        if (sub.plan === "max_monthly") {
          try {
            const bpPath = path.join(process.cwd(), "discord_bot", "botprofile.json");
            if (fs.existsSync(bpPath)) {
              const bpData = JSON.parse(fs.readFileSync(bpPath, "utf8"));
              if (bpData[sub.guildId]) {
                delete bpData[sub.guildId];
                fs.writeFileSync(bpPath, JSON.stringify(bpData, null, 2));
                // إعادة الاسم لـ Drox (nickname)
                fetch(`https://discord.com/api/v10/guilds/${sub.guildId}/members/@me`, {
                  method: "PATCH",
                  headers: { Authorization: `Bot ${_BOT_TOK}`, "Content-Type": "application/json" },
                  body: JSON.stringify({ nick: null }),
                }).catch(() => {});
                // إعادة الصورة والبنر للأصل
                restoreBotOriginalProfile().catch(() => {});
                console.log(`[BotProfile] 🔄 Reset bot profile for guild ${sub.guildId}`);
              }
            }
          } catch (e) { console.error("[BotProfile] Reset error:", e); }
        }
        changed = true;
        console.log(`[Subs] 🔻 Expired & removed: guild ${sub.guildId} (${sub.guildName || sub.guildId}) | plan: ${sub.plan} | expired: ${sub.expiresAt}`);
        // لا نضيف السجل — يُحذف فعلياً
      } else if (sub.status === "expired" || sub.status === "cancelled") {
        // سجلات منتهية أو ملغاة قديمة — احذفها لتنظيف الملف
        changed = true;
      } else {
        kept.push(sub);
      }
    }

    if (changed) {
      data.subscriptions = kept;
      saveSubs(data);
    }
  };

  // Run expiry check on startup and every 60 seconds
  checkExpiredSubs();
  setInterval(checkExpiredSubs, 60 * 1000);
  console.log("[Subs] Subscription scheduler started (every-minute check)");

  // Redeem a subscription code
  app.post("/api/subscriptions/redeem", requireAuth, (req, res) => {
    try {
      const { code, guildId, guildName } = req.body;
      const user = (req as any).user;

      if (!code || !guildId) return res.status(400).json({ error: "Missing code or guildId" });

      const codesData = loadCodes();
      const codeKey = code.trim().toUpperCase();
      const codeEntry = codesData.codes[codeKey];

      if (!codeEntry) return res.status(404).json({ error: "invalid_code" });
      if (codeEntry.used) return res.status(400).json({ error: "code_used" });

      // Check if guild already has active subscription
      const subsData = loadSubs();
      const existingActive = subsData.subscriptions.find(
        (s: any) => s.guildId === guildId && s.status === "active"
      );
      if (existingActive) return res.status(400).json({ error: "already_subscribed" });

      const now = new Date();
      const expiresAt = new Date(now.getTime() + codeEntry.durationDays * 24 * 60 * 60 * 1000);

      const uuidv4 = () => crypto.randomUUID();
      const subscription = {
        id: uuidv4(),
        code: codeKey,
        plan: codeEntry.plan,
        durationDays: codeEntry.durationDays,
        price: codeEntry.price,
        guildId,
        guildName: guildName || guildId,
        userId: user.discordId || user.id,
        userName: user.username,
        activatedAt: now.toISOString(),
        expiresAt: expiresAt.toISOString(),
        status: "active"
      };

      subsData.subscriptions.push(subscription);
      saveSubs(subsData);

      // Mark code as used
      codesData.codes[codeKey].used = true;
      codesData.codes[codeKey].usedBy = user.discordId || user.id;
      codesData.codes[codeKey].usedAt = now.toISOString();
      saveCodes(codesData);

      // If it's a free trial code, mark it as activated in free.json
      if (codeEntry.isTrial && codeEntry.trialGuildId) {
        try {
          const freeData = loadFreeTrials();
          if (freeData.trials?.[codeEntry.trialGuildId]) {
            freeData.trials[codeEntry.trialGuildId].activated = true;
            freeData.trials[codeEntry.trialGuildId].activatedAt = now.toISOString();
            freeData.trials[codeEntry.trialGuildId].activatedBy = user.discordId || user.id;
            fs.writeFileSync(FREE_PATH, JSON.stringify(freeData, null, 2));
          }
        } catch (e) { console.error("Free trial activation update error:", e); }
      }

      // Update guild plan in settings.json — MAX codes set plan to MAX
      const isMaxPlan = codeEntry.plan === "max_monthly" || codeEntry.plan === "max_yearly";
      setGuildPlan(guildId, isMaxPlan ? "MAX" : "PRO");

      // إضافة رتبة سيرفر الدعم (PRO/MAX) للمستخدم المفعِّل
      const SUPPORT_GUILD_ID_RT = "1453206863758889146";
      const PRO_ROLE_ID_RT      = "1484006592784367699";
      const MAX_ROLE_ID_RT      = "1488341379976401119";
      const _BOT_TOK_RT         = "MTM4NjY1MjMzOTE3OTYyMjUwNA.GqOJJu.BEBgYldvePWuF-fwhvTUWT5vuvzzOXyBJveq8Y";
      const discordUserId       = user.discordId || user.id;
      const assignRoleId        = isMaxPlan ? MAX_ROLE_ID_RT : PRO_ROLE_ID_RT;
      const removeRoleId        = isMaxPlan ? PRO_ROLE_ID_RT : MAX_ROLE_ID_RT;
      const roleBase            = `${DISCORD_API_URL}/guilds/${SUPPORT_GUILD_ID_RT}/members/${discordUserId}/roles`;
      const roleHeaders         = { Authorization: `Bot ${_BOT_TOK_RT}`, "Content-Type": "application/json" };
      // إزالة الرتبة القديمة أولاً ثم إضافة الجديدة
      fetch(`${roleBase}/${removeRoleId}`, { method: "DELETE", headers: roleHeaders }).catch(() => {});
      fetch(`${roleBase}/${assignRoleId}`, { method: "PUT",    headers: roleHeaders, body: "{}" }).catch(() => {});
      console.log(`[Subs] 🎭 Assigned ${isMaxPlan ? "MAX" : "PRO"} support role to ${discordUserId}`);

      res.json({ success: true, subscription });
    } catch (error: any) {
      console.error("Redeem error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Get subscription for a guild
  app.get("/api/subscriptions/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      checkExpiredSubs();
      const data = loadSubs();
      const active = data.subscriptions.find(
        (s: any) => s.guildId === guildId && s.status === "active"
      );
      res.json({ subscription: active || null });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get all subscriptions (admin)
  app.get("/api/subscriptions", requireAuth, (req, res) => {
    try {
      checkExpiredSubs();
      const data = loadSubs();
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // My Billing — يعرض اشتراكات المستخدم المسجل فقط مع بيانات السيرفر
  app.get("/api/mybilling", requireAuth, async (req, res) => {
    try {
      checkExpiredSubs();
      const data = loadSubs();
      const user = (req as any).user;
      const userId = user?.discordId || user?.id;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });

      const userSubs = data.subscriptions.filter((s: any) => s.userId === userId);

      const botToken = process.env.DISCORD_BOT_TOKEN;
      const enriched = await Promise.all(
        userSubs.map(async (sub: any) => {
          let guildIcon: string | null = null;
          let guildName: string = sub.guildName || sub.guildId;
          try {
            if (botToken) {
              const gRes = await fetch(`https://discord.com/api/v10/guilds/${sub.guildId}`, {
                headers: { Authorization: `Bot ${botToken}` },
              });
              if (gRes.ok) {
                const g: any = await gRes.json();
                guildName = g.name || guildName;
                if (g.icon) {
                  guildIcon = `https://cdn.discordapp.com/icons/${sub.guildId}/${g.icon}.png?size=64`;
                }
              }
            }
          } catch {}
          return { ...sub, guildName, guildIcon };
        })
      );

      res.json({ subscriptions: enriched });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Cancel a subscription — يحذف السجل فوراً ويحول السيرفر لـ free
  app.delete("/api/subscriptions/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const data = loadSubs();
      const subIndex = data.subscriptions.findIndex(
        (s: any) => s.guildId === guildId && s.status === "active"
      );
      if (subIndex === -1) return res.status(404).json({ error: "No active subscription" });

      // احذف السجل مباشرة
      data.subscriptions.splice(subIndex, 1);
      saveSubs(data);
      setGuildPlan(guildId, "free");

      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Bot Profile ────────────────────────────────────────────────────────────
  const BOT_PROFILE_PATH = path.join(process.cwd(), "discord_bot", "botprofile.json");
  const BOT_TOKEN = "MTM4NjY1MjMzOTE3OTYyMjUwNA.GqOJJu.BEBgYldvePWuF-fwhvTUWT5vuvzzOXyBJveq8Y";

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

  app.get("/api/guilds/:guildId/roles", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const response = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/roles`, {
        headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }
      });
      if (response.ok) {
        const roles = await response.json();
        res.json(roles);
      } else {
        res.status(response.status).json({ error: "Failed to fetch roles" });
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/guilds/:guildId/channels", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const response = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/channels`, {
        headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }
      });
      if (response.ok) {
        const channels = await response.json();
        // Return all channels so the frontend can filter by type (0 for text, 4 for category)
        res.json(channels);
      } else {
        res.status(response.status).json({ error: "Failed to fetch channels" });
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/guilds/:guildId/emojis", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const response = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/emojis`, {
        headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }
      });
      if (response.ok) {
        const emojis = await response.json();
        res.json(emojis);
      } else {
        res.status(response.status).json({ error: "Failed to fetch emojis" });
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/guilds/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const authHeader = req.headers.authorization;
      const token = authHeader?.split(" ")[1];
      const discordToken = getDiscordToken(token!);
      
      if (!discordToken) return res.status(401).json({ error: "No discord token" });

      // Fetch roles
      const rolesRes = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/roles`, {
        headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }
      });
      const roles = rolesRes.ok ? await rolesRes.json() : [];

      // Fetch members (limited for performance)
      const membersRes = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/members?limit=1000`, {
        headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }
      });
      const members = membersRes.ok ? await membersRes.json() : [];
      
      console.log(`Fetched ${roles.length} roles and ${members.length} members for guild ${guildId}`);

      res.json({
        roles: roles.map((r: any) => ({ id: r.id, name: r.name })),
        members: Array.isArray(members) ? members.map((m: any) => ({ 
          id: m.user.id, 
          username: m.user.username,
          avatar: m.user.avatar ? `https://cdn.discordapp.com/avatars/${m.user.id}/${m.user.avatar}.png` : null
        })) : []
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // External data fetching endpoint (Open for testing) - PROTECTED
  app.get('/api/settings/export', requireAuth, (req, res) => {
    try {
      const SETTINGS_PATH = path.join(process.cwd(), 'JSON', 'settings.json');
      if (fs.existsSync(SETTINGS_PATH)) {
        const content = fs.readFileSync(SETTINGS_PATH, 'utf8');
        // If this file contains sensitive user data, we should filter it here too
        const data = JSON.parse(content);
        res.json(data);
      } else {
        res.json({});
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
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



  // Discord OAuth callback
  app.get("/api/auth/discord/callback", async (req, res) => {
    const { code } = req.query;

    if (!code || typeof code !== "string") {
      return res.status(400).json({ message: "Missing code parameter" });
    }

    try {
      const clientId = process.env.DISCORD_CLIENT_ID;
      const clientSecret = process.env.DISCORD_CLIENT_SECRET;
      const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol;
      const redirectUri =
        process.env.DISCORD_REDIRECT_URI ||
        `${proto}://${req.get("host")}/api/auth/discord/callback`;

      if (!clientId || !clientSecret) {
        return res.status(500).json({ message: "Discord credentials not configured" });
      }

      // Exchange code for token
      const tokenResponse = await fetch(
        `${DISCORD_API_URL}/oauth2/token`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({
            client_id: clientId,
            client_secret: clientSecret,
            code,
            grant_type: "authorization_code",
            redirect_uri: redirectUri,
            scope: "identify email guilds",
          }),
        }
      );

      if (!tokenResponse.ok) {
        const errorData = await tokenResponse.json().catch(() => ({}));
        console.error("Discord token exchange error:", {
          status: tokenResponse.status,
          statusText: tokenResponse.statusText,
          error: errorData,
          redirectUri,
          clientId,
        });
        return res.status(400).json({ message: "Failed to exchange code", error: errorData });
      }

      const tokenData = await tokenResponse.json();
      const accessToken = tokenData.access_token;
      const refreshToken = tokenData.refresh_token;

      console.log("OAuth token response:", { hasAccessToken: !!accessToken, hasRefreshToken: !!refreshToken });

      if (!accessToken) {
        console.error("No access_token in Discord response:", tokenData);
        return res.status(400).json({ message: "No access token from Discord" });
      }

      // Get user info
      const userResponse = await fetch(`${DISCORD_API_URL}/users/@me`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (!userResponse.ok) {
        return res.status(400).json({ message: "Failed to get user info" });
      }

      const discordUser = await userResponse.json();

      // Create or get user and store Discord tokens persistently
      const user = createUser(
        discordUser.id,
        discordUser.username,
        discordUser.email,
        discordUser.avatar,
        accessToken,
        tokenData.refresh_token,
        discordUser.global_name || discordUser.display_name
      );

      const sessionToken = generateSessionToken();
      // Store session token in user object for recovery
      const users = loadUsers();
      const u = users.find(usr => usr.id === user.id);
      if (u) {
        (u as any).sessionToken = sessionToken;
        // Also ensure secret is synced if we have it
        if (process.env.DISCORD_CLIENT_SECRET) {
          (u as any).discordSecret = process.env.DISCORD_CLIENT_SECRET;
        }
        fs.writeFileSync(path.join(process.cwd(), "JSON", "users.json"), JSON.stringify(users, null, 2));
      }

      // Store Discord token in session store as well
      storeDiscordToken(sessionToken, accessToken);

      // Redirect to dashboard with session data (don't include accessToken in URL)
      const sessionObject = {
        user,
        token: sessionToken,
      };
      
      const sessionData = encodeURIComponent(JSON.stringify(sessionObject));

      res.redirect(
        `${req.protocol}://${req.get("host")}/?session=${sessionData}`
      );
    } catch (error) {
      console.error("Discord auth error:", error);
      res.status(500).json({ message: "Authentication failed" });
    }
  });

  // File synchronization API
  app.get("/api/files/all", requireAuth, async (req, res) => {
    try {
      const fs = await import("fs");
      const path = await import("path");

      const getFilesRecursively = (dir: string): any => {
        const stats = fs.statSync(dir);
        const name = path.basename(dir);
        const relativePath = path.relative(process.cwd(), dir) || ".";

        if (stats.isDirectory()) {
          const items = fs.readdirSync(dir);
          const children = items
            .filter(item => !["node_modules", ".git", ".upm", ".replit", "dist"].includes(item))
            .map(item => getFilesRecursively(path.join(dir, item)));

          return {
            type: "folder",
            name: name === "" ? "root" : name,
            path: relativePath,
            children
          };
        } else {
          return {
            type: "file",
            name,
            path: relativePath
          };
        }
      };

      const fileData = getFilesRecursively(process.cwd());
      res.json(encryptData(fileData));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/files", requireAuth, async (req, res) => {
    try {
      const fs = await import("fs");
      const path = await import("path");

      const getFilesRecursively = (dir: string): any => {
        const items = fs.readdirSync(dir);
        const result: any = {};

        for (const item of items) {
          if (item === "node_modules" || item === ".git" || item === ".upm" || item === ".replit" || item === "dist") continue;
          
          const fullPath = path.join(dir, item);
          const relativePath = path.relative(process.cwd(), fullPath);
          const stats = fs.statSync(fullPath);

          if (stats.isDirectory()) {
            const children = getFilesRecursively(fullPath);
            result[relativePath] = {
              type: "folder",
              name: item,
              path: relativePath,
              children: Object.entries(children).map(([name, data]: [string, any]) => ({
                name: path.basename(name),
                path: data.path,
                type: data.type
              }))
            };
          } else {
            result[relativePath] = {
              type: "file",
              name: item,
              path: relativePath,
              content: fs.readFileSync(fullPath, "utf8")
            };
          }
        }
        return result;
      };

      const fileData = getFilesRecursively(process.cwd());
      res.json(encryptData(fileData));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/files/content", requireAuth, async (req, res) => {
    try {
      const fs = await import("fs");
      const path = await import("path");
      const filePath = req.query.path as string;

      if (!filePath) {
        return res.status(400).json({ error: "Path parameter is required" });
      }

      const fullPath = path.resolve(process.cwd(), filePath);
      
      // Basic security check to prevent path traversal
      if (!fullPath.startsWith(process.cwd())) {
        return res.status(403).json({ error: "Forbidden" });
      }

      if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
        return res.status(404).json({ error: "File not found" });
      }

      const content = fs.readFileSync(fullPath, "utf8");
      res.send(content);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/files/save", requireAuth, async (req, res) => {
    try {
      const fs = await import("fs");
      const path = await import("path");
      const { path: filePath, content } = req.body;

      if (!filePath || content === undefined) {
        return res.status(400).json({ error: "Path and content are required" });
      }

      const fullPath = path.resolve(process.cwd(), filePath);
      
      // Basic security check to prevent path traversal
      if (!fullPath.startsWith(process.cwd())) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const dir = path.dirname(fullPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      fs.writeFileSync(fullPath, content, "utf8");
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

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

  // Get user's guilds from Discord
  app.get("/api/guilds", async (req, res) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.replace("Bearer ", "");

    if (!token) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    // Get the Discord access token from server-side session storage
    let accessToken = getDiscordToken(token);
    
    console.log("Guilds request: token from header:", !!token, "accessToken from session store:", !!accessToken);

    if (!accessToken) {
      // Fallback: try to find user by session token or any valid discordToken
      try {
        const usersData = fs.readFileSync(path.join(process.cwd(), "JSON", "users.json"), "utf-8");
        const users = JSON.parse(usersData);
        // Find the specific user for this session if we can, otherwise take the first valid token for dev fallback
        const user = users.find((u: any) => u.discordToken && typeof u.discordToken === 'string');
        if (user && typeof user.discordToken === 'string') {
          console.log("Fallback: Found user with discordToken in JSON/users.json");
          accessToken = user.discordToken;
          storeDiscordToken(token, accessToken as string);
        } else {
          console.log("Fallback: No user with discordToken found in JSON/users.json");
        }
      } catch (e) {
        console.error("Fallback token fetch error:", e);
      }
    }

    if (!accessToken) {
      return res.status(401).json({ message: "Unauthorized - Discord access token not found for this session" });
    }

    try {
      // Check cache first
      const cached = guildsCache.get(accessToken);
      if (cached && cached.expiresAt > Date.now()) {
        return res.json(cached.data);
      }

      const [userGuildsRes, botGuildsRes] = await Promise.all([
        fetch(`${DISCORD_API_URL}/users/@me/guilds`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        }),
        fetch(`${DISCORD_API_URL}/users/@me/guilds`, {
          headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
        }),
      ]);

      if (!userGuildsRes.ok) {
        const errorBody = await userGuildsRes.json().catch(() => ({}));
        console.error("Discord guilds API error:", userGuildsRes.status, errorBody);
        return res.status(userGuildsRes.status).json({ message: "Failed to fetch guilds", discordError: errorBody });
      }

      const allGuilds: DiscordGuild[] = await userGuildsRes.json();
      let botGuildIds: string[] = [];
      if (botGuildsRes.ok) {
        const botGuilds = await botGuildsRes.json();
        botGuildIds = botGuilds.map((g: any) => g.id);
      }

      const adminGuilds = allGuilds
        .filter(g => g.owner || (Number(g.permissions) & 0x8) === 0x8)
        .map(g => ({
          id: g.id,
          name: g.name,
          icon: g.icon,
          owner: g.owner,
          hasBot: botGuildIds.includes(g.id),
        }));

      // Store in cache
      guildsCache.set(accessToken, { data: adminGuilds, expiresAt: Date.now() + GUILDS_CACHE_TTL });

      res.json(adminGuilds);
    } catch (error) {
      console.error("Error fetching guilds:", error);
      res.status(500).json({ message: "Failed to fetch guilds" });
    }
  });

  // Get transactions for current user
  app.get("/api/transactions", requireAuth, (req: Request, res: Response) => {
    try {
      const transactionsPath = path.join(process.cwd(), "JSON", "transaction.json");
      if (!fs.existsSync(transactionsPath)) {
        return res.json([]);
      }
      const transactions = JSON.parse(fs.readFileSync(transactionsPath, "utf-8"));
      res.json(transactions);
    } catch (error) {
      console.error("Error loading transactions:", error);
      res.status(500).json({ message: "Failed to load transactions" });
    }
  });

  const USERS_PATH_Q = path.join(process.cwd(), "JSON", "users.json");
  const loadUsersQ = () => { try { return JSON.parse(fs.readFileSync(USERS_PATH_Q, "utf8")); } catch { return []; } };
  const saveUsersQ = (u: any[]) => fs.writeFileSync(USERS_PATH_Q, JSON.stringify(u, null, 2), "utf8");

  // Save user preferences (theme, language)
  app.post("/api/user/preferences", requireAuth, async (req: Request, res: Response) => {
    const user = (req as any).user;
    const { theme, language } = req.body;
    try {
      const users = loadUsersQ();
      const idx = users.findIndex((u: any) => u.discordId === user.discordId);
      if (idx === -1) return res.status(404).json({ error: "User not found" });
      if (theme !== undefined) users[idx].theme = theme;
      if (language !== undefined) users[idx].language = language;
      saveUsersQ(users);
      res.json({ message: "Preferences saved", theme: users[idx].theme, language: users[idx].language });
    } catch (err) {
      res.status(500).json({ error: "Failed to save preferences" });
    }
  });

  // Get user preferences
  app.get("/api/user/preferences", requireAuth, async (req: Request, res: Response) => {
    const user = (req as any).user;
    try {
      const users = loadUsersQ();
      const dbUser = users.find((u: any) => u.discordId === user.discordId);
      res.json({ theme: dbUser?.theme || "light", language: dbUser?.language || "en" });
    } catch (err) {
      res.status(500).json({ error: "Failed to load preferences" });
    }
  });

  // Get all users
  app.get("/api/users", requireAuth, (req: Request, res: Response) => {
    try {
      const users = loadUsers();
      const sanitized = users.map(user => ({
        id: user.id,
        username: user.username,
        avatar: user.avatar,
        balance: (user as any).balance || 0,
        currency: (user as any).currency || "USD"
      }));
      res.json(sanitized);
    } catch (error) {
      console.error("Error loading users:", error);
      res.status(500).json({ message: "Failed to load users" });
    }
  });

  // ─── LEVEL SYSTEM ──────────────────────────────────────────────────────────

  const LEVEL_SETUP_PATH = path.join(process.cwd(), "discord_bot", "setup-level.json");

  const loadLevelSetup = (): Record<string, any> => {
    try {
      if (!fs.existsSync(LEVEL_SETUP_PATH)) fs.writeFileSync(LEVEL_SETUP_PATH, JSON.stringify({}, null, 2));
      return JSON.parse(fs.readFileSync(LEVEL_SETUP_PATH, "utf8"));
    } catch { return {}; }
  };

  const saveLevelSetup = (data: Record<string, any>) => {
    try { fs.writeFileSync(LEVEL_SETUP_PATH, JSON.stringify(data, null, 2)); return true; }
    catch { return false; }
  };

  app.get("/api/levels/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const all = loadLevelSetup();
      res.json(all[guildId] || null);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/levels/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const body = req.body;
      if (!guildId) return res.status(400).json({ error: "Missing guildId" });
      const all = loadLevelSetup();
      all[guildId] = body;
      const ok = saveLevelSetup(all);
      if (ok) res.json({ success: true });
      else res.status(500).json({ error: "Failed to save level settings" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  /* ─── CUSTOM ACTIONS API ─── */
  const ACTIONS_PATH = () => path.join(process.cwd(), "discord_bot", "ActionTools", "custom-actions.json");

  const loadActions = (): Record<string, any> => {
    try {
      const p = ACTIONS_PATH();
      if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, "utf8"));
    } catch {}
    return {};
  };

  const saveActions = (data: Record<string, any>): boolean => {
    try {
      const p = ACTIONS_PATH();
      const dir = path.dirname(p);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(p, JSON.stringify(data, null, 2));
      return true;
    } catch (e) { console.error("[CustomActions] save error:", e); return false; }
  };

  app.get("/api/custom-actions/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const all = loadActions();
      const guildData = all[guildId];
      if (!guildData?.panels) return res.json([]);
      res.json(guildData.panels.map((p: any) => ({ ...p.config, id: p.id })));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post("/api/custom-actions/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const { config } = req.body;
      const all = loadActions();
      const guildData = all[guildId] || { panels: [] };
      let panels: any[] = guildData.panels || [];

      const MAX_PANELS = 20;
      let idx = config.id ? panels.findIndex((p: any) => p.id === config.id) : -1;

      // Enforce limit only when creating a new panel (not editing an existing one)
      if (idx === -1 && panels.length >= MAX_PANELS) {
        return res.status(400).json({ error: `Maximum of ${MAX_PANELS} action panels per server reached.` });
      }

      if (idx > -1) {
        panels[idx].config = config;
      } else {
        const newId = Date.now().toString();
        config.id = newId;
        panels.push({ id: newId, config });
        idx = panels.length - 1;
      }

      all[guildId] = { ...guildData, panels };
      saveActions(all);

      const botProcess = (global as any).botProcess;
      if (botProcess) {
        botProcess.send({ type: "CUSTOM_ACTION_UPDATE", guildId, panelId: panels[idx].id });
      }

      res.json({ success: true, config: panels[idx].config });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.delete("/api/custom-actions/:guildId/:id", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId, id } = req.params;
      const all = loadActions();
      const guildData = all[guildId] || { panels: [] };
      guildData.panels = (guildData.panels || []).filter((p: any) => p.id !== id);
      all[guildId] = guildData;
      saveActions(all);
      res.json({ success: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  /* ─── END CUSTOM ACTIONS API ─── */

  return httpServer;
}
