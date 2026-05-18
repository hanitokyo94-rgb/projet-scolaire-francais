import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess, DISCORD_API_URL } from "./helpers.js";
import fs from "fs";
import path from "path";
import crypto from "crypto";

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
  try { return JSON.parse(fs.readFileSync(CODES_PATH, "utf8")); }
  catch { return { codes: {} }; }
};

const saveCodes = (data: any) => {
  fs.writeFileSync(CODES_PATH, JSON.stringify(data, null, 2));
};

const loadFreeTrials = () => {
  try {
    if (!fs.existsSync(FREE_PATH)) fs.writeFileSync(FREE_PATH, JSON.stringify({ trials: {} }, null, 2));
    return JSON.parse(fs.readFileSync(FREE_PATH, "utf8"));
  } catch { return { trials: {} }; }
};

const setGuildPlan = (guildId: string, plan: string) => {
  try {
    const settings = JSON.parse(fs.readFileSync(SETTINGS_PATH, "utf8"));
    if (settings[guildId]) {
      settings[guildId].plan = plan;
      fs.writeFileSync(SETTINGS_PATH, JSON.stringify(settings, null, 2));
    }
  } catch (e) { console.error("setGuildPlan error:", e); }
};

const restoreBotOriginalProfile = async () => {
  const bpPath = path.join(process.cwd(), "discord_bot", "botprofile.json");
  const botTok = process.env.DISCORD_BOT_TOKEN || "";
  try {
    const profiles = JSON.parse(fs.readFileSync(bpPath, "utf8"));
    const backup = profiles._backup;
    if (!backup) return;
    const body: any = {};
    if (backup.avatar) body.avatar = backup.avatar;
    body.banner = backup.banner || null;
    await fetch("https://discord.com/api/v10/users/@me", {
      method: "PATCH",
      headers: { Authorization: `Bot ${botTok}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {}
};

const checkExpiredSubs = () => {
  const data = loadSubs();
  const now = new Date();
  let changed = false;
  const kept: any[] = [];
  for (const sub of data.subscriptions || []) {
    if (sub.status === "active" && new Date(sub.expiresAt) <= now) {
      setGuildPlan(sub.guildId, "free");
      if (sub.plan === "max_monthly") {
        try {
          const bpPath = path.join(process.cwd(), "discord_bot", "botprofile.json");
          if (fs.existsSync(bpPath)) {
            const bpData = JSON.parse(fs.readFileSync(bpPath, "utf8"));
            if (bpData[sub.guildId]) {
              delete bpData[sub.guildId];
              fs.writeFileSync(bpPath, JSON.stringify(bpData, null, 2));
              const botTok = process.env.DISCORD_BOT_TOKEN || "";
              fetch(`https://discord.com/api/v10/guilds/${sub.guildId}/members/@me`, {
                method: "PATCH",
                headers: { Authorization: `Bot ${botTok}`, "Content-Type": "application/json" },
                body: JSON.stringify({ nick: null }),
              }).catch(() => {});
              restoreBotOriginalProfile().catch(() => {});
            }
          }
        } catch {}
      }
      changed = true;
    } else if (sub.status === "expired" || sub.status === "cancelled") {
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

export function registerSubscriptionRoutes(app: Express): void {
  checkExpiredSubs();
  setInterval(checkExpiredSubs, 60 * 1000);

  app.get("/api/free-trial/code/:code", requireAuth, (req, res) => {
    try {
      const code = req.params.code.trim().toUpperCase();
      const freeData = loadFreeTrials();
      const trial = Object.values(freeData.trials || {}).find((t: any) => t.code === code) || null;
      res.json({ trial });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  app.get("/api/free-trial/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const freeData = loadFreeTrials();
      res.json({ trial: freeData.trials?.[guildId] || null });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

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

      const subsData = loadSubs();
      if (subsData.subscriptions.find((s: any) => s.guildId === guildId && s.status === "active")) {
        return res.status(400).json({ error: "already_subscribed" });
      }

      const now = new Date();
      const expiresAt = new Date(now.getTime() + codeEntry.durationDays * 24 * 60 * 60 * 1000);
      const subscription = {
        id: crypto.randomUUID(), code: codeKey, plan: codeEntry.plan,
        durationDays: codeEntry.durationDays, price: codeEntry.price,
        guildId, guildName: guildName || guildId,
        userId: user.discordId || user.id, userName: user.username,
        activatedAt: now.toISOString(), expiresAt: expiresAt.toISOString(), status: "active"
      };
      subsData.subscriptions.push(subscription);
      saveSubs(subsData);

      codesData.codes[codeKey].used = true;
      codesData.codes[codeKey].usedBy = user.discordId || user.id;
      codesData.codes[codeKey].usedAt = now.toISOString();
      saveCodes(codesData);

      if (codeEntry.isTrial && codeEntry.trialGuildId) {
        try {
          const freeData = loadFreeTrials();
          if (freeData.trials?.[codeEntry.trialGuildId]) {
            freeData.trials[codeEntry.trialGuildId].activated = true;
            freeData.trials[codeEntry.trialGuildId].activatedAt = now.toISOString();
            freeData.trials[codeEntry.trialGuildId].activatedBy = user.discordId || user.id;
            fs.writeFileSync(FREE_PATH, JSON.stringify(freeData, null, 2));
          }
        } catch {}
      }

      const isMaxPlan = codeEntry.plan === "max_monthly" || codeEntry.plan === "max_yearly";
      setGuildPlan(guildId, isMaxPlan ? "MAX" : "PRO");

      const SUPPORT_GUILD_ID = "1453206863758889146";
      const PRO_ROLE_ID = "1484006592784367699";
      const MAX_ROLE_ID = "1488341379976401119";
      const botTok = process.env.DISCORD_BOT_TOKEN || "";
      const discordUserId = user.discordId || user.id;
      const assignRoleId = isMaxPlan ? MAX_ROLE_ID : PRO_ROLE_ID;
      const removeRoleId = isMaxPlan ? PRO_ROLE_ID : MAX_ROLE_ID;
      const roleBase = `${DISCORD_API_URL}/guilds/${SUPPORT_GUILD_ID}/members/${discordUserId}/roles`;
      const roleHeaders = { Authorization: `Bot ${botTok}`, "Content-Type": "application/json" };
      fetch(`${roleBase}/${removeRoleId}`, { method: "DELETE", headers: roleHeaders }).catch(() => {});
      fetch(`${roleBase}/${assignRoleId}`, { method: "PUT", headers: roleHeaders, body: "{}" }).catch(() => {});

      res.json({ success: true, subscription });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  app.get("/api/subscriptions/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      checkExpiredSubs();
      const data = loadSubs();
      res.json({ subscription: data.subscriptions.find((s: any) => s.guildId === guildId && s.status === "active") || null });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  app.get("/api/subscriptions", requireAuth, (req, res) => {
    try {
      checkExpiredSubs();
      res.json(loadSubs());
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  app.get("/api/mybilling", requireAuth, async (req, res) => {
    try {
      checkExpiredSubs();
      const data = loadSubs();
      const userId = (req as any).user?.discordId || (req as any).user?.id;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });
      const userSubs = data.subscriptions.filter((s: any) => s.userId === userId);
      const botToken = process.env.DISCORD_BOT_TOKEN;
      const enriched = await Promise.all(userSubs.map(async (sub: any) => {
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
              if (g.icon) guildIcon = `https://cdn.discordapp.com/icons/${sub.guildId}/${g.icon}.png?size=64`;
            }
          }
        } catch {}
        return { ...sub, guildName, guildIcon };
      }));
      res.json({ subscriptions: enriched });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  app.delete("/api/subscriptions/:guildId", requireAuth, requireGuildAccess, (req, res) => {
    try {
      const { guildId } = req.params;
      const data = loadSubs();
      const subIndex = data.subscriptions.findIndex((s: any) => s.guildId === guildId && s.status === "active");
      if (subIndex === -1) return res.status(404).json({ error: "No active subscription" });
      data.subscriptions.splice(subIndex, 1);
      saveSubs(data);
      setGuildPlan(guildId, "free");
      res.json({ success: true });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });
}
