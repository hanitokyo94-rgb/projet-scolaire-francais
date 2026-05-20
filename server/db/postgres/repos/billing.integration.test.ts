import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq, sql } from "drizzle-orm";
import { Pool } from "pg";
import { plans, subscriptions, transactions, userBalances } from "../schema/subscriptions.js";
import { users } from "../schema/identity.js";

describe("PG Billing Flow", () => {
  let container: Awaited<ReturnType<typeof PostgreSqlContainer.prototype.start>>;
  let pool: Pool;
  let db: ReturnType<typeof drizzle>;

  beforeAll(async () => {
    container = await new PostgreSqlContainer("postgres:16-alpine").start();
    pool = new Pool({ connectionString: container.getConnectionUri() });
    db = drizzle(pool);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        discord_id TEXT UNIQUE NOT NULL,
        username TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS plans (
        code TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        monthly_price NUMERIC(10,2),
        yearly_price NUMERIC(10,2),
        features TEXT NOT NULL,
        active BOOLEAN DEFAULT true
      );
      CREATE TABLE IF NOT EXISTS subscriptions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        guild_id TEXT NOT NULL,
        plan_code TEXT NOT NULL,
        status TEXT NOT NULL,
        current_period_start TIMESTAMPTZ NOT NULL,
        current_period_end TIMESTAMPTZ NOT NULL,
        cancel_at_period_end BOOLEAN DEFAULT false,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS transactions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL,
        guild_id TEXT,
        type TEXT NOT NULL,
        amount NUMERIC(18,6) NOT NULL,
        balance_after NUMERIC(18,6) NOT NULL,
        description TEXT,
        reference TEXT,
        idempotency_key TEXT UNIQUE,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS user_balances (
        user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        balance NUMERIC(18,6) NOT NULL DEFAULT 0,
        currency NUMERIC(18,6) NOT NULL DEFAULT 0,
        version INTEGER NOT NULL DEFAULT 0,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
  });

  afterAll(async () => {
    await pool.end();
    await container.stop();
  });

  it("transactional purchase with SELECT FOR UPDATE", async () => {
    const [user] = await db.insert(users).values({ discordId: "d1", username: "test" }).returning();
    await db.insert(plans).values({ code: "pro", name: "Pro", features: "{}" });
    await db.insert(userBalances).values({ userId: user.id, balance: "100", currency: "0" });

    const idempotencyKey = "purchase:1";

    await db.transaction(async (tx) => {
      const [bal] = await tx.select().from(userBalances).where(eq(userBalances.userId, user.id)).for("update");
      expect(bal.balance).toBe("100");

      const price = 50;
      await tx.update(userBalances).set({
        balance: sql`${userBalances.balance} - ${price}`,
        version: sql`${userBalances.version} + 1`,
      }).where(eq(userBalances.userId, user.id));

      await tx.insert(subscriptions).values({
        guildId: "g1",
        planCode: "pro",
        status: "active",
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 3600 * 1000),
      });

      await tx.insert(transactions).values({
        userId: user.id,
        guildId: "g1",
        type: "subscription",
        amount: String(price),
        balanceAfter: String(Number(bal.balance) - price),
        description: "Pro plan purchase",
        idempotencyKey,
      });
    });

    const [updatedBal] = await db.select().from(userBalances).where(eq(userBalances.userId, user.id));
    expect(updatedBal.balance).toBe("50");

    const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.guildId, "g1"));
    expect(sub).toBeDefined();
  });
});
