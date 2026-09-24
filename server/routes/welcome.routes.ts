import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { requireGlobalAdmin } from "../middleware/require-admin.js";
import { repos } from "../../shared/repos/registry.js";
import path from "path";
import fs from "fs";
import { auditGuildAction } from "../lib/audit.js";
import { getObjectStorage } from "../lib/object-storage.js";

const DISCORD_API_URL = "https://discord.com/api/v10";

export function registerWelcomeRoutes(app: Express): void {
  app.get("/api/welcome/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const cfg = await repos.welcomeRepo.getByGuildId(guildId) as Record<string, unknown> | null;
      // PgWelcomeRepo.save stores the settings payload in the `config` column
      // and getByGuildId returns the raw row ({guildId, enabled, ..., config}).
      // The dashboard expects the SETTINGS object itself — unwrap the envelope
      // (same contract as the bot: current.config || current), otherwise the
      // page falls back to defaults on every refresh even after a good save.
      const inner = cfg?.config;
      if (inner && typeof inner === "object" && Object.keys(inner as object).length > 0) {
        return res.json(inner);
      }
      res.json(cfg ?? null);
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  app.get("/api/welcome/bg-image/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const cfg = (await repos.welcomeRepo.getByGuildId(guildId)) as Record<string, unknown> | null;
      const bgPath = (cfg?.backgroundUrl ?? (cfg?.config as any)?.image?.backgroundPath) as string | undefined;
      if (!bgPath) return res.status(404).end();

      if (bgPath.startsWith("http")) {
        return res.redirect(bgPath);
      }

      const filename = path.basename(bgPath);
      const imgPath = path.join(process.cwd(), "uploads", "welcome", filename);
      if (fs.existsSync(imgPath)) {
        return res.sendFile(imgPath);
      }

      const isS3Configured = !!(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY && process.env.S3_SECRET_KEY);
      if (isS3Configured) {
        const storage = getObjectStorage();
        const key = `uploads/welcome/${filename}`;
        try {
          const buffer = await storage.get(key);
          const ext = path.extname(filename).toLowerCase();
          const mime = ext === ".png" ? "image/png" : ext === ".gif" ? "image/gif" : "image/jpeg";
          res.setHeader("Content-Type", mime);
          return res.send(buffer);
        } catch (err) {
          return res.status(404).end();
        }
      }

      return res.status(404).end();
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  app.post("/api/welcome/upload-bg", requireAuth, requireGuildAccess, requireDashboardPermission("manage_welcome"), (req: any, res) => {
    try {
      const multer = require("multer");
      const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } }).single("file");
      
      upload(req, res, async (err: any) => {
        if (err) return res.status(400).json({ error: err.message });
        if (!req.file) return res.status(400).json({ error: "No file uploaded" });

        const ext = path.extname(req.file.originalname).toLowerCase();
        const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
        const ALLOWED_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);

        if (!ALLOWED_MIMES.has(req.file.mimetype) || !ALLOWED_EXTS.has(ext)) {
          return res.status(400).json({ error: "Only valid image files (PNG, JPEG, WebP, GIF) are allowed" });
        }

        const guildId = (req.query?.guildId || req.body?.guildId || Date.now()) as string;
        const filename = `bg_${guildId}${ext}`;
        const key = `uploads/welcome/${filename}`;

        const isS3Configured = !!(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY && process.env.S3_SECRET_KEY);

        try {
          if (isS3Configured) {
            const storage = getObjectStorage();
            await storage.put(key, req.file.buffer, req.file.mimetype);
          } else {
            const imageDir = path.join(process.cwd(), "uploads", "welcome");
            if (!fs.existsSync(imageDir)) fs.mkdirSync(imageDir, { recursive: true });
            fs.writeFileSync(path.join(imageDir, filename), req.file.buffer);
          }
          res.json({ path: filename, success: true });
        } catch (uploadErr: any) {
          console.error("Welcome bg upload error:", uploadErr);
          res.status(500).json({ error: uploadErr.message });
        }
      });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  app.get("/api/agent-overview", requireAuth, async (req, res) => {
    try {
      // Stored in server memory under a special key
      const data = await repos.serverMemoryRepo.get("agent_global", "overviewagent");
      res.json(data ?? {});
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  app.get("/api/server-overview/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const data = ((await repos.serverMemoryRepo.get(guildId, "overviewserver")) ?? {
        stats: { joins: 0, leaves: 0, agent_uses: 0 },
        daily_stats: [],
        recent_activity: [],
      }) as Record<string, unknown>;

      res.json({
        stats: data.stats,
        chartData: data.daily_stats,
        logs: ((data.recent_activity as unknown[]) || []).slice(0, 5),
      });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  app.get("/api/usage/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const overviewData = ((await repos.serverMemoryRepo.get(guildId, "overviewserver")) ?? {
        stats: { joins: 0, leaves: 0, agent_uses: 0 },
        daily_stats: [],
        recent_activity: [],
        daily_limit: null,
      }) as Record<string, unknown>;

      const flytData = ((await repos.serverMemoryRepo.get(guildId, "flyt")) ?? {
        actionsCount: 0,
        stats: { daily: {}, totalActions: 0 },
      }) as Record<string, unknown>;

      const guildSettings = (await repos.guildSettingsRepo.getByGuildId(guildId)) as Record<string, unknown> | null;
      const plan = ((guildSettings?.plan ?? (guildSettings?.customSettings as any)?.plan ?? "free") as string).toLowerCase();

      const today = new Date().toISOString().split("T")[0];
      const dailyLimitData = (overviewData.daily_limit as Record<string, unknown>) || { date: today, count: 0, limit: 100 };
      if ((dailyLimitData.date as string) !== today) { dailyLimitData.count = 0; dailyLimitData.date = today; }
      const dailyRemaining = Math.max(0, 100 - (dailyLimitData.count as number));
      const now = new Date();
      const midnight = new Date(now); midnight.setHours(24, 0, 0, 0);
      const msUntilReset = midnight.getTime() - now.getTime();
      const hoursLeft = Math.floor(msUntilReset / 3600000);
      const minsLeft = Math.floor((msUntilReset % 3600000) / 60000);
      const currentMonth = today.slice(0, 7);
      const currentYear = today.slice(0, 4);
      const dailyStats: any[] = (overviewData.daily_stats as any[]) || [];
      const monthlyActions = dailyStats.filter((d: any) => d.date.startsWith(currentMonth)).reduce((sum: number, d: any) => sum + (d.agent_uses || 0), 0);
      const yearlyActions  = dailyStats.filter((d: any) => d.date.startsWith(currentYear)).reduce((sum: number, d: any) => sum + (d.agent_uses || 0), 0);
      const todayActions   = dailyStats.find((d: any) => d.date === today)?.agent_uses || (dailyLimitData.count as number) || 0;
      const totalActions   = (overviewData.stats as any)?.agent_uses || (flytData.stats as any)?.totalActions || flytData.actionsCount || 0;
      const allActivity: any[] = (overviewData.recent_activity as any[]) || [];
      const categoryCounts = {
        aiChat:   allActivity.filter((a: any) => a.action === "AI_CHAT").length,
        imageGen: allActivity.filter((a: any) => a.action === "ACTION_EXECUTION" && (a.detail || "").toLowerCase().includes("generate_image")).length,
        actions:  allActivity.filter((a: any) => a.action === "ACTION_EXECUTION" && !(a.detail || "").toLowerCase().includes("generate_image")).length,
        joins:    allActivity.filter((a: any) => a.action === "MEMBER_JOIN").length,
        leaves:   allActivity.filter((a: any) => a.action === "MEMBER_LEAVE").length,
      };

      res.json({
        plan, isPro: plan === "pro", totalActions, todayActions, monthlyActions, yearlyActions,
        dailyLimit: { limit: 100, used: dailyLimitData.count, remaining: dailyRemaining, isReached: (dailyLimitData.count as number) >= 100, resetInHours: hoursLeft, resetInMins: minsLeft, resetTimeLabel: `${hoursLeft}h ${minsLeft}m` },
        dailyChart: dailyStats.map((d: any) => ({ date: d.date, agent_uses: d.agent_uses || 0, joins: d.joins || 0, leaves: d.leaves || 0 })),
        serverStats: (overviewData.stats as object) || { joins: 0, leaves: 0, agent_uses: 0 },
        categoryCounts, recentActivity: allActivity.slice(0, 50),
        flytDaily: (flytData.stats as any)?.daily || {},
      });
    } catch (err: any) {
      console.error("[/api/usage] Error:", err.message);
      res.status(500).json({ error: err.message });
    }
  });

  // SECURITY: Secure this global endpoint to only be accessible by global admins
  app.get("/api/welcome", requireAuth, requireGlobalAdmin as any, async (req, res) => {
    try {
      const all = await repos.welcomeRepo.getAll();
      res.json(all ?? {});
    } catch (error: any) { res.status(500).json({ error: "Internal server error" }); }
  });

  app.post("/api/welcome/update", requireAuth, requireGuildAccess, requireDashboardPermission("manage_welcome"), async (req, res) => {
    try {
      const { guildId, settings } = req.body;
      if (!guildId) return res.status(400).json({ error: "Missing guildId" });
      await repos.welcomeRepo.save(guildId, settings);
      await auditGuildAction(req, guildId, "Updated welcome module", settings);
      res.json({ success: true });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });
}
