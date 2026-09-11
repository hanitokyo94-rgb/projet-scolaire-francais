import { eq, desc, and } from "drizzle-orm";
import { getDb } from "../client.js";
import { adminLogs, botConfig, userBans, aiModels, aiProviders, aiModelHealth, lavalinkNodes, botGlobalConfig, } from "../schema/admin.js";
// ─────────────────────────────────────────
// Admin Logs Repo
// ─────────────────────────────────────────
export class PgAdminLogRepo {
    get db() {
        return getDb();
    }
    async create(data) {
        await this.db.insert(adminLogs).values({
            adminDiscordId: data.adminDiscordId,
            adminUsername: data.adminUsername ?? null,
            action: data.action,
            targetType: data.targetType ?? null,
            targetId: data.targetId ?? null,
            detail: data.detail ?? null,
            ip: data.ip ?? null,
        });
    }
    async getAll(limit = 100) {
        return this.db
            .select()
            .from(adminLogs)
            .orderBy(desc(adminLogs.createdAt))
            .limit(limit);
    }
    async getByAdmin(adminDiscordId, limit = 50) {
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
    get db() {
        return getDb();
    }
    async getByGuild(guildId) {
        const rows = await this.db
            .select()
            .from(botConfig)
            .where(eq(botConfig.guildId, guildId))
            .limit(1);
        return rows[0] ?? null;
    }
    async getAll() {
        return this.db.select().from(botConfig).orderBy(desc(botConfig.updatedAt));
    }
    async upsert(guildId, data) {
        const now = new Date();
        await this.db.insert(botConfig)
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
    async delete(guildId) {
        await this.db.delete(botConfig).where(eq(botConfig.guildId, guildId));
    }
}
// ─────────────────────────────────────────
// User Bans Repo
// ─────────────────────────────────────────
export class PgUserBanRepo {
    get db() {
        return getDb();
    }
    async getActiveBan(discordId) {
        const rows = await this.db
            .select()
            .from(userBans)
            .where(and(eq(userBans.discordId, discordId), eq(userBans.active, true)))
            .limit(1);
        return rows[0] ?? null;
    }
    async getAll() {
        return this.db.select().from(userBans).orderBy(desc(userBans.bannedAt));
    }
    async ban(data) {
        await this.db.insert(userBans)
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
    async unban(discordId) {
        await this.db.update(userBans)
            .set({ active: false })
            .where(eq(userBans.discordId, discordId));
    }
}
// ─────────────────────────────────────────
// AI Models Repository
// ─────────────────────────────────────────
export class PgAIModelRepo {
    get db() {
        return getDb();
    }
    async getAll() {
        return this.db.select().from(aiModels).orderBy(desc(aiModels.createdAt));
    }
    async getById(id) {
        const rows = await this.db.select().from(aiModels).where(eq(aiModels.id, id)).limit(1);
        return rows[0] ?? null;
    }
    async getByModelId(modelId) {
        const rows = await this.db.select().from(aiModels).where(eq(aiModels.modelId, modelId)).limit(1);
        return rows[0] ?? null;
    }
    async create(data) {
        const rows = await this.db.insert(aiModels).values(data).returning();
        return rows[0];
    }
    async update(id, data) {
        const rows = await this.db.update(aiModels).set(data).where(eq(aiModels.id, id)).returning();
        return rows[0];
    }
    async delete(id) {
        await this.db.delete(aiModels).where(eq(aiModels.id, id));
    }
    async setPrimary(id) {
        await this.db.transaction(async (tx) => {
            // Find the model to ensure it exists
            const targetModel = await tx.select().from(aiModels).where(eq(aiModels.id, id)).limit(1);
            if (!targetModel[0])
                throw new Error("Model not found");
            // Update all primary models to fallback
            await tx.update(aiModels).set({ role: "fallback" }).where(eq(aiModels.role, "primary"));
            // Set target to primary
            await tx.update(aiModels).set({ role: "primary", isEnabled: true }).where(eq(aiModels.id, id));
        });
    }
    async logHealth(data) {
        await this.db.insert(aiModelHealth).values({
            modelId: data.modelId,
            success: data.success,
            responseMs: data.responseMs ?? null,
            errorMsg: data.errorMsg ?? null,
            checkedAt: new Date(),
        });
    }
    async getHealthStats(modelId) {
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
        let status = "online";
        if (historyRows.length > 0) {
            if (!historyRows[0].success) {
                status = "offline";
            }
            else {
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
    get db() {
        return getDb();
    }
    async getAll() {
        return this.db.select().from(aiProviders).orderBy(desc(aiProviders.createdAt));
    }
    async getById(id) {
        const rows = await this.db.select().from(aiProviders).where(eq(aiProviders.id, id)).limit(1);
        return rows[0] ?? null;
    }
    async create(data) {
        const rows = await this.db.insert(aiProviders).values(data).returning();
        return rows[0];
    }
    async update(id, data) {
        const rows = await this.db.update(aiProviders).set(data).where(eq(aiProviders.id, id)).returning();
        return rows[0];
    }
    async delete(id) {
        await this.db.delete(aiProviders).where(eq(aiProviders.id, id));
    }
}
// ─────────────────────────────────────────
// Lavalink Nodes Repository
// ─────────────────────────────────────────
export class PgLavalinkNodeRepo {
    get db() {
        return getDb();
    }
    async getAll() {
        return this.db.select().from(lavalinkNodes).orderBy(desc(lavalinkNodes.createdAt));
    }
    async getById(id) {
        const rows = await this.db.select().from(lavalinkNodes).where(eq(lavalinkNodes.id, id)).limit(1);
        return rows[0] ?? null;
    }
    async create(data) {
        const rows = await this.db.insert(lavalinkNodes).values(data).returning();
        return rows[0];
    }
    async update(id, data) {
        const rows = await this.db.update(lavalinkNodes).set(data).where(eq(lavalinkNodes.id, id)).returning();
        return rows[0];
    }
    async delete(id) {
        await this.db.delete(lavalinkNodes).where(eq(lavalinkNodes.id, id));
    }
}
// ─────────────────────────────────────────
// Bot Global Config Repository
// ─────────────────────────────────────────
export class PgBotGlobalConfigRepo {
    get db() {
        return getDb();
    }
    async getAll() {
        const rows = await this.db.select().from(botGlobalConfig);
        const config = {};
        for (const r of rows) {
            config[r.key] = r.value;
        }
        return config;
    }
    async get(key) {
        const rows = await this.db.select().from(botGlobalConfig).where(eq(botGlobalConfig.key, key)).limit(1);
        return rows[0]?.value ?? null;
    }
    async set(key, value, updatedBy) {
        await this.db.insert(botGlobalConfig)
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
