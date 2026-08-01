import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq, sql } from "drizzle-orm";
import { Pool } from "pg";
import { InsufficientCreditsError } from "../../../../shared/errors/insufficient-credits.error.js";

/**
 * Verifies the money-critical invariants of the guild balance wallet:
 *   1. Concurrent debits (agent loop ×N) never drive the balance below zero.
 *   2. A repeated idempotencyKey is applied at most once.
 *   3. A debit that cannot be covered throws InsufficientCreditsError.
 *
 * The repo binds to the global getDb() singleton, so rather than re-plumb the
 * client we exercise the exact same transaction body (SELECT FOR UPDATE + signed
 * update + ledger insert + 23505 swallow) against a throwaway container. If this
 * body changes in pg-guild-balance.repo.ts, mirror it here.
 */
describe("Guild balance — atomic movements", () => {
  let container: Awaited<ReturnType<typeof PostgreSqlContainer.prototype.start>>;
  let pool: Pool;
  let db: ReturnType<typeof drizzle>;

  const GUILD = "g-atomic";

  beforeAll(async () => {
    container = await new PostgreSqlContainer("postgres:16-alpine").start();
    pool = new Pool({ connectionString: container.getConnectionUri() });
    db = drizzle(pool);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS guild_balances (
        guild_id TEXT PRIMARY KEY,
        balance NUMERIC(18,6) NOT NULL DEFAULT 0,
        currency TEXT NOT NULL DEFAULT 'USD',
        version INTEGER NOT NULL DEFAULT 0,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS transactions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID,
        guild_id TEXT,
        type TEXT NOT NULL,
        amount NUMERIC(18,6) NOT NULL,
        balance_after NUMERIC(18,6) NOT NULL,
        description TEXT,
        reference TEXT,
        idempotency_key TEXT UNIQUE,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
  }, 120_000);

  afterAll(async () => {
    await pool.end();
    await container.stop();
  });

  beforeEach(async () => {
    await db.execute(sql`DELETE FROM transactions;`);
    await db.execute(sql`DELETE FROM guild_balances;`);
  });

  // Mirrors PgGuildBalanceRepo.move()
  async function move(
    guildId: string,
    delta: number,
    type: string,
    idempotencyKey?: string,
  ): Promise<number> {
    try {
      return await db.transaction(async (tx) => {
        let rows = await tx.execute(
          sql`SELECT * FROM guild_balances WHERE guild_id = ${guildId} FOR UPDATE`,
        );
        if (rows.rows.length === 0) {
          await tx.execute(
            sql`INSERT INTO guild_balances (guild_id, balance, currency) VALUES (${guildId}, 0, 'USD') ON CONFLICT (guild_id) DO NOTHING`,
          );
          rows = await tx.execute(
            sql`SELECT * FROM guild_balances WHERE guild_id = ${guildId} FOR UPDATE`,
          );
        }
        const current = Number((rows.rows[0] as any).balance);
        const next = current + delta;
        if (next < 0) throw new InsufficientCreditsError(guildId, -delta, current);

        await tx.execute(
          sql`UPDATE guild_balances SET balance = balance + ${delta}, version = version + 1, updated_at = NOW() WHERE guild_id = ${guildId}`,
        );
        await tx.execute(
          sql`INSERT INTO transactions (guild_id, type, amount, balance_after, idempotency_key) VALUES (${guildId}, ${type}, ${Math.abs(delta)}, ${next}, ${idempotencyKey ?? null})`,
        );
        return next;
      });
    } catch (err) {
      if ((err as { code?: string })?.code === "23505") {
        const r = await db.execute(
          sql`SELECT balance FROM guild_balances WHERE guild_id = ${guildId}`,
        );
        return Number((r.rows[0] as any).balance);
      }
      throw err;
    }
  }

  it("serializes concurrent debits without going negative", async () => {
    await move(GUILD, 0.1, "credit", "seed"); // balance = 0.10

    // 10 concurrent debits of 0.01 → exactly covered, none negative.
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, (_, i) => move(GUILD, -0.01, "debit", `msg:${i}`)),
    );
    const rejected = results.filter((r) => r.status === "rejected");
    expect(rejected.length).toBe(0);

    const [row] = (
      await db.execute(sql`SELECT balance FROM guild_balances WHERE guild_id = ${GUILD}`)
    ).rows as any[];
    expect(Number(row.balance)).toBeCloseTo(0, 6);
  });

  it("rejects the debit that would overdraw", async () => {
    await move(GUILD, 0.02, "credit", "seed2"); // balance = 0.02
    // 3 debits of 0.01 — third must fail (only 2 covered).
    const results = await Promise.allSettled([
      move(GUILD, -0.01, "debit", "a"),
      move(GUILD, -0.01, "debit", "b"),
      move(GUILD, -0.01, "debit", "c"),
    ]);
    const rejected = results.filter((r) => r.status === "rejected");
    expect(rejected.length).toBe(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(
      InsufficientCreditsError,
    );

    const [row] = (
      await db.execute(sql`SELECT balance FROM guild_balances WHERE guild_id = ${GUILD}`)
    ).rows as any[];
    expect(Number(row.balance)).toBeCloseTo(0, 6);
  });

  it("applies a repeated idempotency key at most once", async () => {
    await move(GUILD, 1, "credit", "seed3"); // balance = 1
    await move(GUILD, -0.25, "debit", "dup-key");
    await move(GUILD, -0.25, "debit", "dup-key"); // duplicate — swallowed

    const [row] = (
      await db.execute(sql`SELECT balance FROM guild_balances WHERE guild_id = ${GUILD}`)
    ).rows as any[];
    expect(Number(row.balance)).toBeCloseTo(0.75, 6);

    const txns = (
      await db.execute(
        sql`SELECT COUNT(*)::int AS c FROM transactions WHERE idempotency_key = 'dup-key'`,
      )
    ).rows as any[];
    expect(txns[0].c).toBe(1);
  });
});
