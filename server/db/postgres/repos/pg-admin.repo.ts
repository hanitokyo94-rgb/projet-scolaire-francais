import { eq, desc, and, ne } from "drizzle-orm";
import { getDb } from "../client.js";
import {
  adminLogs,
  botConfig,
  userBans,
  aiModels,
  aiProviders,
  aiModelHealth,
  lavalinkNodes,
  botGlobalConfig,
} from "../schema/admin.js";

// ─────────────────────────────────────────
// Admin Logs Repo
// ─────────────────────────────────────────
export class PgAdminLogRepo {
  private get db() {
    return getDb();
  }

  async create(data: {
    adminDiscordId: string;
    adminUsername?: string;
    action: string;
    targetType?: string;
    targetId?: string;
    detail?: Record<string, unknown>;
    ip?: string;
  }): Promise<void> {
    await (this.db.insert(adminLogs) as any).values({
      adminDiscordId: data.adminDiscordId,
      adminUsername: data.adminUsername ?? null,
      action: data.action,
      targetType: data.targetType ?? null,
      targetId: data.targetId ?? null,
      detail: data.detail ?? null,
      ip: data.ip ?? null,
    });
  }

  async getAll(limit = 100): Promise<(typeof adminLogs.$inferSelect)[]> {
    return this.db
      .select()
      .from(adminLogs)
      .orderBy(desc(adminLogs.createdAt))
      .limit(limit);
  }

  async getByAdmin(
    adminDiscordId: string,
    limit = 50
  ): Promise<(typeof adminLogs.$inferSelect)[]> {
    return this.db
      .select()
      .from(adminLogs)
      .where(eq(adminLogs.adminDiscordId, adminDiscordId))
      .orderBy(desc(adminLogs.createdAt))
      .limit(limit);
  }
}

// ─────────────────────────────────────────
// Bot Config Repo
// ─────────────────────────────────────────
export class PgBotConfigRepo {
  private get db() {
    return getDb();
  }

  async getByGuild(guildId: string): Promise<(typeof botConfig.$inferSelect) | null> {
    const rows = await this.db
      .select()
      .from(botConfig)
      .where(eq(botConfig.guildId, guildId))
      .limit(1);
    return rows[0] ?? null;
  }

  async getAll(): Promise<(typeof botConfig.$inferSelect)[]> {
    return this.db.select().from(botConfig).orderBy(desc(botConfig.updatedAt));
  }

  async upsert(
    guildId: string,
    data: {
      config?: Record<string, unknown>;
      botEnabled?: boolean;
      adminNote?: string;
      updatedBy: string;
    }
  ): Promise<void> {
    const now = new Date();
    await (this.db.insert(botConfig) as any)
      .values({
        guildId,
        config: data.config ?? {},
        botEnabled: data.botEnabled ?? true,
        adminNote: data.adminNote ?? null,
        updatedBy: data.updatedBy,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: botConfig.guildId,
        set: {
          config: data.config,
          botEnabled: data.botEnabled,
          adminNote: data.adminNote ?? null,
          updatedBy: data.updatedBy,
          updatedAt: now,
        },
      });
  }

  async delete(guildId: string): Promise<void> {
    await this.db.delete(botConfig).where(eq(botConfig.guildId, guildId));
  }
}

// ─────────────────────────────────────────
// User Bans Repo
// ─────────────────────────────────────────
export class PgUserBanRepo {
  private get db() {
    return getDb();
  }

  async getActiveBan(discordId: string): Promise<(typeof userBans.$inferSelect) | null> {
    const rows = await this.db
      .select()
      .from(userBans)
      .where(and(eq(userBans.discordId, discordId), eq(userBans.active, true)))
      .limit(1);
    return rows[0] ?? null;
  }

  async getAll(): Promise<(typeof userBans.$inferSelect)[]> {
    return this.db.select().from(userBans).orderBy(desc(userBans.bannedAt));
  }

  async ban(data: {
    discordId: string;
    reason?: string;
    bannedBy: string;
    expiresAt?: Date;
  }): Promise<void> {
    await (this.db.insert(userBans) as any)
      .values({
        discordId: data.discordId,
        reason: data.reason ?? null,
        bannedBy: data.bannedBy,
        expiresAt: data.expiresAt ?? null,
        active: true,
        bannedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userBans.discordId,
        set: {
          reason: data.reason ?? null,
          bannedBy: data.bannedBy,
          expiresAt: data.expiresAt ?? null,
          active: true,
          bannedAt: new Date(),
        },
      });
  }

  async unban(discordId: string): Promise<void> {
    await (this.db.update(userBans) as any)
      .set({ active: false })
      .where(eq(userBans.discordId, discordId));
  }
}

// ─────────────────────────────────────────
// AI Models Repository
// ─────────────────────────────────────────
export class PgAIModelRepo {
  private get db() {
    return getDb();
  }

  async getAll(): Promise<(typeof aiModels.$inferSelect)[]> {
    return this.db.select().from(aiModels).orderBy(desc(aiModels.createdAt));
  }

  async getById(id: string): Promise<(typeof aiModels.$inferSelect) | null> {
    const rows = await this.db.select().from(aiModels).where(eq(aiModels.id, id)).limit(1);
    return rows[0] ?? null;
  }

  async getByModelId(modelId: string): Promise<(typeof aiModels.$inferSelect) | null> {
    const rows = await this.db.select().from(aiModels).where(eq(aiModels.modelId, modelId)).limit(1);
    return rows[0] ?? null;
  }

  async create(data: {
    modelId: string;
    displayName: string;
    providerId?: string | null;
    apiKeyLabel?: string;
    avatarUrl?: string | null;
    emoji?: string;
    rpm?: number;
    role?: "primary" | "fallback" | "disabled";
    priority?: number;
    accessLevel?: "public" | "vip";
    capabilities?: string[];
    isEnabled?: boolean;
  }): Promise<typeof aiModels.$inferSelect> {
    const rows = await this.db.insert(aiModels).values(data).returning();
    return rows[0];
  }

  async update(id: string, data: {
    modelId?: string;
    displayName?: string;
    providerId?: string | null;
    apiKeyLabel?: string;
    avatarUrl?: string | null;
    emoji?: string;
    rpm?: number;
    role?: "primary" | "fallback" | "disabled";
    priority?: number;
    accessLevel?: "public" | "vip";
    capabilities?: string[];
    isEnabled?: boolean;
  }): Promise<typeof aiModels.$inferSelect> {
    const rows = await this.db.update(aiModels).set(data).where(eq(aiModels.id, id)).returning();
    return rows[0];
  }

  async delete(id: string): Promise<void> {
    await this.db.delete(aiModels).where(eq(aiModels.id, id));
  }

  async setPrimary(id: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      // Find the model to ensure it exists
      const targetModel = await tx.select().from(aiModels).where(eq(aiModels.id, id)).limit(1);
      if (!targetModel[0]) throw new Error("Model not found");

      // Update all primary models to fallback
      await (tx.update(aiModels) as any).set({ role: "fallback" }).where(eq(aiModels.role, "primary"));

      // Set target to primary
      await (tx.update(aiModels) as any).set({ role: "primary", isEnabled: true }).where(eq(aiModels.id, id));
    });
  }

  async logHealth(data: {
    modelId: string;
    success: boolean;
    responseMs?: number;
    errorMsg?: string;
  }): Promise<void> {
    await (this.db.insert(aiModelHealth) as any).values({
      modelId: data.modelId,
      success: data.success,
      responseMs: data.responseMs ?? null,
      errorMsg: data.errorMsg ?? null,
      checkedAt: new Date(),
    });
  }

  async getHealthStats(modelId: string): Promise<{
    status: "online" | "offline" | "degraded";
    uptimePercent: number;
    avgResponseMs: number;
    lastChecked: string | null;
    history: { success: boolean; checkedAt: string }[];
  }> {
    // Get last 30 health checks
    const historyRows = await this.db
      .select()
      .from(aiModelHealth)
      .where(eq(aiModelHealth.modelId, modelId))
      .orderBy(desc(aiModelHealth.checkedAt))
      .limit(30);

    const lastChecked = historyRows[0]?.checkedAt?.toISOString() ?? null;
    
    // Average response time of last 20 checks
    const recentChecks = historyRows.slice(0, 20);
    const successRecent = recentChecks.filter(r => r.success && r.responseMs !== null);
    const avgResponseMs = successRecent.length > 0
      ? Math.round(successRecent.reduce((sum, r) => sum + (r.responseMs ?? 0), 0) / successRecent.length)
      : 0;

    // Status mapping
    let status: "online" | "offline" | "degraded" = "online";
    if (historyRows.length > 0) {
      if (!historyRows[0].success) {
        status = "offline";
      } else {
        // Degraded if recent failure rate is high (>30%)
        const failedCount = recentChecks.filter(r => !r.success).length;
        if (recentChecks.length > 0 && failedCount / recentChecks.length > 0.3) {
          status = "degraded";
        }
      }
    }

    // Uptime percentage
    const uptimePercent = historyRows.length > 0
      ? Math.round((historyRows.filter(r => r.success).length / historyRows.length) * 100)
      : 100;

    return {
      status,
      uptimePercent,
      avgResponseMs,
      lastChecked,
      history: historyRows.map(r => ({
        success: r.success,
        checkedAt: r.checkedAt.toISOString(),
      })),
    };
  }
}

// ─────────────────────────────────────────
// AI Providers Repository
// ─────────────────────────────────────────
export class PgAIProviderRepo {
  private get db() {
    return getDb();
  }

  async getAll(): Promise<(typeof aiProviders.$inferSelect)[]> {
    return this.db.select().from(aiProviders).orderBy(desc(aiProviders.createdAt));
  }

  async getById(id: string): Promise<(typeof aiProviders.$inferSelect) | null> {
    const rows = await this.db.select().from(aiProviders).where(eq(aiProviders.id, id)).limit(1);
    return rows[0] ?? null;
  }

  async create(data: {
    name: string;
    baseUrlEncrypted: string;
    apiKeysEncrypted?: string;
    isActive?: boolean;
  }): Promise<typeof aiProviders.$inferSelect> {
    const rows = await this.db.insert(aiProviders).values(data).returning();
    return rows[0];
  }

  async update(id: string, data: {
    name?: string;
    baseUrlEncrypted?: string;
    apiKeysEncrypted?: string;
    isActive?: boolean;
  }): Promise<typeof aiProviders.$inferSelect> {
    const rows = await this.db.update(aiProviders).set(data).where(eq(aiProviders.id, id)).returning();
    return rows[0];
  }

  async delete(id: string): Promise<void> {
    await this.db.delete(aiProviders).where(eq(aiProviders.id, id));
  }
}

// ─────────────────────────────────────────
// Lavalink Nodes Repository
// ─────────────────────────────────────────
export class PgLavalinkNodeRepo {
  private get db() {
    return getDb();
  }

  async getAll(): Promise<(typeof lavalinkNodes.$inferSelect)[]> {
    return this.db.select().from(lavalinkNodes).orderBy(desc(lavalinkNodes.createdAt));
  }

  async getById(id: string): Promise<(typeof lavalinkNodes.$inferSelect) | null> {
    const rows = await this.db.select().from(lavalinkNodes).where(eq(lavalinkNodes.id, id)).limit(1);
    return rows[0] ?? null;
  }

  async create(data: {
    name: string;
    host: string;
    port?: number;
    password?: string;
    secure?: boolean;
    isEnabled?: boolean;
  }): Promise<typeof lavalinkNodes.$inferSelect> {
    const rows = await (this.db.insert(lavalinkNodes) as any).values(data).returning();
    return rows[0];
  }

  async update(id: string, data: {
    name?: string;
    host?: string;
    port?: number;
    password?: string;
    secure?: boolean;
    isEnabled?: boolean;
  }): Promise<typeof lavalinkNodes.$inferSelect> {
    const rows = await (this.db.update(lavalinkNodes) as any).set(data).where(eq(lavalinkNodes.id, id)).returning();
    return rows[0];
  }

  async delete(id: string): Promise<void> {
    await this.db.delete(lavalinkNodes).where(eq(lavalinkNodes.id, id));
  }
}

// ─────────────────────────────────────────
// Bot Global Config Repository
// ─────────────────────────────────────────
export class PgBotGlobalConfigRepo {
  private get db() {
    return getDb();
  }

  async getAll(): Promise<Record<string, string>> {
    const rows = await this.db.select().from(botGlobalConfig);
    const config: Record<string, string> = {};
    for (const r of rows) {
      config[r.key] = r.value;
    }
    return config;
  }

  async get(key: string): Promise<string | null> {
    const rows = await this.db.select().from(botGlobalConfig).where(eq(botGlobalConfig.key, key)).limit(1);
    return rows[0]?.value ?? null;
  }

  async set(key: string, value: string, updatedBy?: string): Promise<void> {
    await (this.db.insert(botGlobalConfig) as any)
      .values({
        key,
        value,
        updatedAt: new Date(),
        updatedBy: updatedBy ?? null,
      })
      .onConflictDoUpdate({
        target: botGlobalConfig.key,
        set: {
          value,
          updatedAt: new Date(),
          updatedBy: updatedBy ?? null,
        },
      });
  }
}

