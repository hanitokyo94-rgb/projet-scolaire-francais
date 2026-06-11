import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess, DISCORD_API_URL } from "./helpers.js";
import { repos } from "../../shared/repos/registry.js";
import fs from "fs";
import path from "path";
import crypto from "crypto";

// Free trials and bot-profile are still JSON-based (not in migration plan scope yet)
const FREE_PATH = path.join(process.cwd(), "discord_bot", "free.json");
const loadFreeTrials = () => {
  try {
    if (!fs.existsSync(FREE_PATH)) fs.writeFileSync(FREE_PATH, JSON.stringify({ trials: {} }, null, 2));
    return JSON.parse(fs.readFileSync(FREE_PATH, "utf8"));
  } catch { return { trials: {} }; }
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

const checkExpiredSubs = async () => {
  try {
    const all = await repos.subscriptionRepo.getAll();
    const subs = (all.subscriptions || []) as Array<Record<string, unknown>>;
    const now = new Date();
    for (const sub of subs) {
      if (sub.status === "active" && sub.expiresAt && new Date(sub.expiresAt as string) <= now) {
        await repos.subscriptionRepo.save({ ...sub, status: "expired" });

        // Update guild settings plan back to free
        const guildSettings = (await repos.guildSettingsRepo.getByGuildId(sub.guildId as string)) as Record<string, unknown> | null;
        if (guildSettings) {
          guildSettings.plan = "free";
          await repos.guildSettingsRepo.save(sub.guildId as string, guildSettings);
        }
      }
    }
  } catch (e) {
    console.error("checkExpiredSubs error:", e);
  }
};

export function registerSubscriptionRoutes(app: Express): void {
  // Run expiry check on boot and then every minute
  checkExpiredSubs().catch(() => {});
  setInterval(() => checkExpiredSubs().catch(() => {}), 60_000);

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

  app.post("/api/subscriptions/redeem", requireAuth, async (req, res) => {
    try {
      const { code, guildId, guildName } = req.body;
      const user = (req as any).user;
      if (!code || !guildId) return res.status(400).json({ error: "Missing code or guildId" });

      const codeKey = code.trim().toUpperCase();
      const codeEntry = (await repos.redeemCodeRepo.getByCode(codeKey)) as Record<string, unknown> | null;
      if (!codeEntry) return res.status(404).json({ error: "invalid_code" });
      if (codeEntry.used) return res.status(400).json({ error: "code_used" });

      const existing = await repos.subscriptionRepo.getByGuildId(guildId) as Record<string, unknown> | null;
      if (existing && existing.status === "active") {
        return res.status(400).json({ error: "already_subscribed" });
      }

      const now = new Date();
      const durationDays = (codeEntry.durationDays as number) ?? 30;
      const expiresAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
      const subscription = {
        id: crypto.randomUUID(), code: codeKey, plan: codeEntry.plan,
        durationDays, price: codeEntry.price, guildId, guildName: guildName || guildId,
        userId: user.discordId || user.id, userName: user.username,
        activatedAt: now.toISOString(), expiresAt: expiresAt.toISOString(), status: "active",
        currentPeriodStart: now.toISOString(), currentPeriodEnd: expiresAt.toISOString(),
        planCode: codeEntry.plan,
      };
      await repos.subscriptionRepo.save(subscription);

      // Mark code as used
      await repos.redeemCodeRepo.save(codeKey, {
        ...codeEntry,
        used: true,
        usedBy: user.discordId || user.id,
        usedAt: now.toISOString(),
        redeemedCount: ((codeEntry.redeemedCount as number) ?? 0) + 1,
      });

      // Update guild settings plan
      const isMaxPlan = (codeEntry.plan as string)?.includes("max");
      const guildSettings = (await repos.guildSettingsRepo.getByGuildId(guildId)) as Record<string, unknown> | null;
      if (guildSettings) {
        guildSettings.plan = isMaxPlan ? "MAX" : "PRO";
        await repos.guildSettingsRepo.save(guildId, guildSettings);
      }

      // Assign Discord roles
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

  app.get("/api/subscriptions/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      await checkExpiredSubs();
      const sub = await repos.subscriptionRepo.getByGuildId(guildId);
      const active = sub && (sub as Record<string, unknown>).status === "active" ? sub : null;
      res.json({ subscription: active });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  app.get("/api/subscriptions", requireAuth, async (req, res) => {
    try {
      await checkExpiredSubs();
      res.json(await repos.subscriptionRepo.getAll());
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });

  app.get("/api/mybilling", requireAuth, async (req, res) => {
    try {
      await checkExpiredSubs();
      const all = await repos.subscriptionRepo.getAll();
      const userId = (req as any).user?.discordId || (req as any).user?.id;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });
      const userSubs = (all.subscriptions as Array<Record<string, unknown>>).filter((s) => s.userId === userId);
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

  app.delete("/api/subscriptions/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const sub = (await repos.subscriptionRepo.getByGuildId(guildId)) as Record<string, unknown> | null;
      if (!sub || sub.status !== "active") return res.status(404).json({ error: "No active subscription" });
      await repos.subscriptionRepo.remove(guildId);
      // Reset plan in guild settings
      const guildSettings = (await repos.guildSettingsRepo.getByGuildId(guildId)) as Record<string, unknown> | null;
      if (guildSettings) {
        guildSettings.plan = "free";
        await repos.guildSettingsRepo.save(guildId, guildSettings);
      }
      res.json({ success: true });
    } catch (error: any) { res.status(500).json({ error: error.message }); }
  });
}
