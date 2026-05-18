import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import fs from "fs";
import path from "path";

const DISCORD_API_URL = "https://discord.com/api/v10";

export function registerWelcomeRoutes(app: Express): void {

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

  app.get("/api/usage/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const CORE_MEM = path.join(process.cwd(), "discord_bot", "core", "memory", guildId);
      const overviewPath = path.join(CORE_MEM, "overviewserver.json");
      const flytPath = path.join(CORE_MEM, "flyt.json");
      const settingsPath = path.join(process.cwd(), "discord_bot", "settings.json");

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

      const currentMonth = today.slice(0, 7);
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

  app.get("/api/welcome", requireAuth, (req, res) => {
    try {
      const welcomePath = path.join(process.cwd(), "discord_bot", "welcome.json");
      if (fs.existsSync(welcomePath)) {
        const data = JSON.parse(fs.readFileSync(welcomePath, "utf8"));
        res.json(data);
      } else {
        res.json({});
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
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
}
