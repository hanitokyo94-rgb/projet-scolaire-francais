import { desc, eq, or } from "drizzle-orm";
import { getDb } from "../client.js";
import { dataTransfers } from "../schema/billing.js";
export class PgDataTransferRepo {
    get db() {
        return getDb();
    }
    mapRow(r) {
        return {
            id: r.id,
            fromGuildId: r.fromGuildId,
            toGuildId: r.toGuildId,
            userId: r.userId ?? null,
            transferredAt: r.transferredAt ? new Date(r.transferredAt) : new Date(),
        };
    }
    async getLastTransfer(fromGuildId) {
        const rows = await this.db
            .select()
            .from(dataTransfers)
            .where(eq(dataTransfers.fromGuildId, fromGuildId))
            .orderBy(desc(dataTransfers.transferredAt))
            .limit(1);
        return rows[0] ? this.mapRow(rows[0]) : null;
    }
    async recordTransfer(fromGuildId, toGuildId, userId) {
        const [row] = await this.db
            .insert(dataTransfers)
            .values({
            fromGuildId,
            toGuildId,
            userId: userId ?? null,
        })
            .returning();
        return this.mapRow(row);
    }
    async getHistory(guildId) {
        const rows = await this.db
            .select()
            .from(dataTransfers)
            .where(or(eq(dataTransfers.fromGuildId, guildId), eq(dataTransfers.toGuildId, guildId)))
            .orderBy(desc(dataTransfers.transferredAt));
        return rows.map((r) => this.mapRow(r));
    }
}
