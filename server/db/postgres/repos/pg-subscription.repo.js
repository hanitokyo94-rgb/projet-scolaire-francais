import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { subscriptions } from "../schema/subscriptions.js";
import { cacheGet, cacheDel } from "../../../../shared/redis/cache.js";
export class PgSubscriptionRepo {
    get db() {
        return getDb();
    }
    mapRow(row) {
        if (!row)
            return null;
        return {
            ...row,
            plan: row.planCode,
            expiresAt: row.currentPeriodEnd instanceof Date ? row.currentPeriodEnd.toISOString() : row.currentPeriodEnd,
        };
    }
    async getAll() {
        const rows = await this.db.select().from(subscriptions);
        return { subscriptions: rows.map((r) => this.mapRow(r)) };
    }
    async getByGuildId(guildId) {
        return cacheGet(`sub:${guildId}`, async () => {
            const rows = await this.db
                .select()
                .from(subscriptions)
                .where(eq(subscriptions.guildId, guildId))
                .limit(1);
            return rows[0] ? this.mapRow(rows[0]) : null;
        }, 300); // Cache for 5 minutes
    }
    async save(sub) {
        const s = sub;
        const now = new Date();
        const periodStart = s.currentPeriodStart
            ? new Date(s.currentPeriodStart)
            : now;
        const periodEnd = s.currentPeriodEnd
            ? new Date(s.currentPeriodEnd)
            : s.expiresAt
                ? new Date(s.expiresAt)
                : new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
        let existingId = s.id;
        let exists = false;
        if (existingId) {
            const existingRow = await this.db
                .select({ id: subscriptions.id })
                .from(subscriptions)
                .where(eq(subscriptions.id, existingId))
                .limit(1);
            if (existingRow.length > 0) {
                exists = true;
            }
        }
        if (!exists && s.guildId) {
            const existingRow = await this.db
                .select({ id: subscriptions.id })
                .from(subscriptions)
                .where(eq(subscriptions.guildId, s.guildId))
                .limit(1);
            if (existingRow.length > 0) {
                existingId = existingRow[0].id;
                exists = true;
            }
        }
        if (exists && existingId) {
            await this.db
                .update(subscriptions)
                .set({
                guildId: s.guildId,
                planCode: (s.planCode ?? s.plan ?? "free"),
                status: (s.status ?? "active"),
                currentPeriodStart: periodStart,
                currentPeriodEnd: periodEnd,
                cancelAtPeriodEnd: !!s.cancelAtPeriodEnd,
                updatedAt: now,
            })
                .where(eq(subscriptions.id, existingId));
        }
        else {
            await this.db
                .insert(subscriptions)
                .values({
                id: s.id,
                guildId: s.guildId,
                planCode: (s.planCode ?? s.plan ?? "free"),
                status: (s.status ?? "active"),
                currentPeriodStart: periodStart,
                currentPeriodEnd: periodEnd,
                cancelAtPeriodEnd: !!s.cancelAtPeriodEnd,
            });
        }
        if (s.guildId) {
            await cacheDel(`sub:${s.guildId}`);
        }
    }
    async remove(guildId) {
        await this.db.delete(subscriptions).where(eq(subscriptions.guildId, guildId));
        await cacheDel(`sub:${guildId}`);
    }
}
