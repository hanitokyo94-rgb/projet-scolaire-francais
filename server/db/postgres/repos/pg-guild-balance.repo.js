import { eq, sql } from "drizzle-orm";
import { getDb } from "../client.js";
import { guildBalances } from "../schema/billing.js";
import { transactions } from "../schema/subscriptions.js";
import { InsufficientCreditsError } from "../../../../shared/errors/insufficient-credits.error.js";
import { cacheDel } from "../../../../shared/redis/cache.js";
/**
 * Per-guild AI credit wallet. The financial core of the pricing system.
 *
 * debit()/credit() run inside a single DB transaction using
 * `SELECT ... FOR UPDATE` to serialize concurrent movements on the same guild
 * (the agent loop fires up to 8 charges per message). Each movement writes a
 * ledger row into `transactions`; a unique `idempotencyKey` makes retries and
 * duplicate webhook deliveries safe — a repeated key is swallowed, never
 * double-applied.
 */
export class PgGuildBalanceRepo {
    get db() {
        return getDb();
    }
    mapRow(row) {
        if (!row)
            return null;
        return {
            guildId: row.guildId,
            balance: Number(row.balance),
            currency: row.currency,
            version: row.version,
            updatedAt: row.updatedAt ?? null,
        };
    }
    async getByGuildId(guildId) {
        const rows = await this.db
            .select()
            .from(guildBalances)
            .where(eq(guildBalances.guildId, guildId))
            .limit(1);
        return this.mapRow(rows[0]);
    }
    async ensure(guildId) {
        await this.db
            .insert(guildBalances)
            .values({ guildId, balance: "0", currency: "USD" })
            .onConflictDoNothing({ target: guildBalances.guildId });
        const bal = await this.getByGuildId(guildId);
        // onConflictDoNothing means the row exists either way.
        return bal;
    }
    /**
     * Detects a unique-violation on idempotency_key so a duplicate movement is a
     * no-op rather than an error (Postgres SQLSTATE 23505).
     */
    isDuplicateKey(err) {
        return err?.code === "23505";
    }
    async credit(guildId, amount, meta) {
        if (!(amount > 0))
            throw new Error("credit amount must be > 0");
        return this.move(guildId, amount, meta.type, meta);
    }
    async debit(guildId, amount, meta) {
        if (!(amount > 0))
            throw new Error("debit amount must be > 0");
        return this.move(guildId, -amount, meta.type === "debit" ? "debit" : meta.type, meta);
    }
    /**
     * Core atomic movement. `delta` is signed (credit > 0, debit < 0).
     * Throws InsufficientCreditsError when a debit would drive the balance below 0.
     */
    async move(guildId, delta, ledgerType, meta) {
        let result;
        try {
            result = await this.db.transaction(async (tx) => {
                // Lock (or create) the wallet row.
                let rows = await tx
                    .select()
                    .from(guildBalances)
                    .where(eq(guildBalances.guildId, guildId))
                    .for("update");
                if (rows.length === 0) {
                    await tx
                        .insert(guildBalances)
                        .values({ guildId, balance: "0", currency: "USD" })
                        .onConflictDoNothing({ target: guildBalances.guildId });
                    rows = await tx
                        .select()
                        .from(guildBalances)
                        .where(eq(guildBalances.guildId, guildId))
                        .for("update");
                }
                const current = Number(rows[0].balance);
                const next = current + delta;
                if (next < 0) {
                    throw new InsufficientCreditsError(guildId, -delta, current);
                }
                await tx
                    .update(guildBalances)
                    .set({
                    balance: sql `${guildBalances.balance} + ${delta}`,
                    version: sql `${guildBalances.version} + 1`,
                    updatedAt: new Date(),
                })
                    .where(eq(guildBalances.guildId, guildId));
                const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
                const validUserId = meta.userId && UUID_REGEX.test(meta.userId) ? meta.userId : null;
                await tx.insert(transactions).values({
                    userId: validUserId,
                    guildId,
                    type: ledgerType,
                    amount: String(Math.abs(delta)),
                    balanceAfter: String(next),
                    description: meta.description,
                    reference: meta.reference,
                    idempotencyKey: meta.idempotencyKey,
                });
                return {
                    guildId,
                    balance: next,
                    currency: rows[0].currency,
                    version: rows[0].version + 1,
                    updatedAt: new Date(),
                };
            });
        }
        catch (err) {
            if (this.isDuplicateKey(err)) {
                // Movement already applied under this idempotency key — return current state.
                const existing = await this.getByGuildId(guildId);
                if (existing)
                    return existing;
            }
            throw err;
        }
        await cacheDel(`balance:${guildId}`);
        return result;
    }
}
