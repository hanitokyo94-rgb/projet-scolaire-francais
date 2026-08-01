import { PgAdminLogRepo, PgBotConfigRepo, PgUserBanRepo } from "../db/postgres/repos/index.js";
import { getDb } from "../db/postgres/client.js";
import { guilds as guildsTable, guildSettings as guildSettingsTable } from "../db/postgres/schema/guilds.js";
import { subscriptions as subscriptionsTable } from "../db/postgres/schema/subscriptions.js";
import { users as usersTable } from "../db/postgres/schema/identity.js";
import { userBans as userBansTable } from "../db/postgres/schema/admin.js";
import { repos } from "../../shared/repos/registry.js";
import { eq } from "drizzle-orm";

export class AdminPanelService {
  private adminLogRepo = new PgAdminLogRepo();
  private botConfigRepo = new PgBotConfigRepo();
  private userBanRepo = new PgUserBanRepo();

  async audit(
    adminDiscordId: string,
    adminUsername: string | undefined,
    ip: string | undefined,
    action: string,
    targetType?: string,
    targetId?: string,
    detail?: Record<string, unknown>
  ): Promise<void> {
    try {
      await this.adminLogRepo.create({
        adminDiscordId,
        adminUsername,
        action,
        targetType,
        targetId,
        detail,
        ip,
      });
    } catch (err) {
      console.error("[Admin] Failed to write audit log:", err);
    }
  }

  async getLogs(limit: number = 100) {
    const safeLimit = Math.min(limit, 500);
    return await this.adminLogRepo.getAll(safeLimit);
  }

  async getGuilds() {
    const db = getDb();
    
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

    let configs: any[] = [];
    try {
      configs = await this.botConfigRepo.getAll();
    } catch (cfgErr) {
      console.warn("[Admin] botConfigRepo.getAll failed:", cfgErr);
    }
    const configMap = new Map(configs.map((c) => [c.guildId, c]));

    let subs: any[] = [];
    try {
      subs = await db.select().from(subscriptionsTable);
    } catch (subErr) {
      console.error("[Admin] Failed to fetch subscriptions:", subErr);
    }
    const subMap = new Map(subs.map((s) => [s.guildId, s]));

    let settings: any[] = [];
    try {
      settings = await db.select().from(guildSettingsTable);
    } catch (setErr) {
      console.error("[Admin] Failed to fetch guildSettings:", setErr);
    }
    const settingsMap = new Map(settings.map((s) => [s.guildId, s]));

    return discordGuilds.map((dg) => {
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
  }

  async updateGuildPlan(
    guildId: string,
    plan: string,
    durationDays: number,
    adminDiscordId: string,
    adminUsername: string | undefined,
    ip: string | undefined
  ) {
    if (!plan) {
      throw new Error("plan is required");
    }

    const normalized = plan === "max" || plan === "MAX" || plan === "max_monthly"
      ? "max_monthly"
      : plan === "pro" || plan === "PRO" || plan === "monthly"
      ? "monthly"
      : plan;

    const days = typeof durationDays === "number" && durationDays > 0 ? durationDays : 30;
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    const existing = (await repos.guildSettingsRepo.getByGuildId(guildId)) as Record<string, any> | null;
    const updated = { ...(existing ?? {}), plan: normalized };
    await repos.guildSettingsRepo.save(guildId, updated);

    const sub = {
      guildId,
      plan: normalized,
      status: "active",
      expiresAt: expiresAt.toISOString(),
      activatedAt: new Date().toISOString(),
      source: "admin_grant",
    };
    await repos.subscriptionRepo.save(sub);

    await this.audit(adminDiscordId, adminUsername, ip, "update_guild_plan", "guild", guildId, { plan: normalized, durationDays: days });

    return { success: true, plan: normalized, expiresAt };
  }

  async createCode(
    plan: string,
    durationDays: number,
    price: string | undefined,
    adminDiscordId: string,
    adminUsername: string | undefined,
    ip: string | undefined
  ) {
    if (!plan || typeof durationDays !== "number" || durationDays <= 0) {
      throw new Error("plan and durationDays are required");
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
      throw new Error("Failed to generate unique code");
    }

    const pricePerMonth = normalized === "max_monthly" ? 14 : 7;
    const calculatedPrice = price ?? `$${Math.round((durationDays / 30) * pricePerMonth)}.00`;

    const codeData = {
      plan: normalized,
      durationDays,
      price: calculatedPrice,
      used: false,
      usedBy: null,
      usedAt: null,
      createdBy: adminDiscordId || "admin",
      createdAt: new Date().toISOString(),
    };
    await repos.redeemCodeRepo.save(code, codeData);

    await this.audit(adminDiscordId, adminUsername, ip, "create_code", "code", code, { plan: normalized, durationDays });

    return { success: true, code, plan: normalized, durationDays, price: calculatedPrice };
  }

  async getCodes() {
    const all = await repos.redeemCodeRepo.getAll();
    return Object.entries(all).map(([code, data]) => ({ code, ...(data as object) }));
  }

  async getUsers() {
    const db = getDb();
    const allUsers = await db.select().from(usersTable);
    
    const bans = await db.select().from(userBansTable).where(eq(userBansTable.active, true));
    const banMap = new Map(bans.map((b) => [b.discordId, b]));

    return allUsers.map((u) => {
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
  }

  async getGuildConfig(guildId: string) {
    const cfg = await this.botConfigRepo.getByGuild(guildId);
    if (!cfg) {
      return { guildId, botEnabled: true, config: {} };
    }
    return cfg;
  }

  async updateGuildConfig(
    guildId: string,
    config: any,
    botEnabled: boolean,
    adminNote: string,
    adminDiscordId: string,
    adminUsername: string | undefined,
    ip: string | undefined
  ) {
    await this.botConfigRepo.upsert(guildId, {
      config,
      botEnabled,
      adminNote,
      updatedBy: adminDiscordId,
    });

    await this.audit(adminDiscordId, adminUsername, ip, "update_guild_config", "guild", guildId, {
      botEnabled,
      adminNote,
    });

    return { success: true };
  }

  async getBans() {
    return await this.userBanRepo.getAll();
  }

  async banUser(
    discordId: string,
    reason: string,
    expiresAt: string | undefined,
    adminDiscordId: string,
    adminUsername: string | undefined,
    ip: string | undefined,
    isGlobalAdminFn: (id: string) => boolean
  ) {
    if (!discordId) {
      throw new Error("discordId is required");
    }

    if (isGlobalAdminFn(discordId)) {
      throw new Error("Cannot ban a global admin");
    }

    await this.userBanRepo.ban({
      discordId,
      reason,
      bannedBy: adminDiscordId,
      expiresAt: expiresAt ? new Date(expiresAt) : undefined,
    });

    await this.audit(adminDiscordId, adminUsername, ip, "ban_user", "user", discordId, { reason, expiresAt });

    return { success: true };
  }

  async unbanUser(
    discordId: string,
    adminDiscordId: string,
    adminUsername: string | undefined,
    ip: string | undefined
  ) {
    await this.userBanRepo.unban(discordId);
    await this.audit(adminDiscordId, adminUsername, ip, "unban_user", "user", discordId);
    return { success: true };
  }

  async restartBot(
    adminDiscordId: string,
    adminUsername: string | undefined,
    ip: string | undefined
  ) {
    const botProcess: any = (global as any).botProcess;
    if (!botProcess) {
      throw new Error("Bot process not found");
    }

    await this.audit(adminDiscordId, adminUsername, ip, "bot_restart", "bot", "discord_bot");

    botProcess.send({ type: "RESTART" });

    return { success: true, message: "Restart signal sent to bot" };
  }
}

export const adminPanelService = new AdminPanelService();
