import { and, desc, eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { transactions } from "../schema/subscriptions.js";
import { users } from "../schema/identity.js";
export class PgTransactionRepo {
    get db() {
        return getDb();
    }
    async getAll() {
        return this.db.select().from(transactions);
    }
    async getByUserId(userId) {
        // userId could be either the internal UUID or a Discord ID
        // Try to resolve by discord ID first
        const userRows = await this.db
            .select({ id: users.id })
            .from(users)
            .where(eq(users.discordId, userId))
            .limit(1);
        const internalId = userRows[0]?.id ?? userId;
        return this.db
            .select()
            .from(transactions)
            .where(eq(transactions.userId, internalId));
    }
    async getByGuildId(guildId, opts) {
        const where = opts?.type
            ? and(eq(transactions.guildId, guildId), eq(transactions.type, opts.type))
            : eq(transactions.guildId, guildId);
        const q = this.db
            .select()
            .from(transactions)
            .where(where)
            .orderBy(desc(transactions.createdAt));
        if (opts?.limit)
            return q.limit(opts.limit);
        return q;
    }
    async add(txn) {
        const t = txn;
        const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
        const validUserId = typeof t.userId === "string" && UUID_REGEX.test(t.userId) ? t.userId : null;
        await this.db.insert(transactions).values({
            id: t.id,
            userId: validUserId,
            guildId: t.guildId,
            type: t.type,
            amount: String(t.amount ?? "0"),
            balanceAfter: String(t.balanceAfter ?? "0"),
            description: t.description,
            reference: t.reference,
            idempotencyKey: t.idempotencyKey,
        });
    }
}
