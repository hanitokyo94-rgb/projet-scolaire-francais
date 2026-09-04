import { and, desc, eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { transactions, userBalances } from "../schema/subscriptions.js";
import { users } from "../schema/identity.js";
import type { ITransactionRepo, GuildId } from "../../../../shared/repos/interfaces.js";

export class PgTransactionRepo implements ITransactionRepo {
  private get db() {
    return getDb();
  }

  async getAll(): Promise<unknown[]> {
    return this.db.select().from(transactions);
  }

  async getByUserId(userId: string): Promise<unknown[]> {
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

  async getByGuildId(
    guildId: GuildId,
    opts?: { type?: string; limit?: number },
  ): Promise<unknown[]> {
    const where = opts?.type
      ? and(eq(transactions.guildId, guildId), eq(transactions.type, opts.type as any))
      : eq(transactions.guildId, guildId);
    const q = this.db
      .select()
      .from(transactions)
      .where(where)
      .orderBy(desc(transactions.createdAt));
    if (opts?.limit) return q.limit(opts.limit);
    return q;
  }

  async add(txn: unknown): Promise<void> {
    const t = txn as Record<string, unknown>;
    const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const validUserId = typeof t.userId === "string" && UUID_REGEX.test(t.userId) ? t.userId : null;

    await this.db.insert(transactions).values({
      id: t.id as string | undefined,
      userId: validUserId,
      guildId: t.guildId as string | undefined,
      type: t.type as "credit" | "debit" | "refund" | "gift" | "redeem" | "subscription",
      amount: String(t.amount ?? "0"),
      balanceAfter: String(t.balanceAfter ?? "0"),
      description: t.description as string | undefined,
      reference: t.reference as string | undefined,
      idempotencyKey: t.idempotencyKey as string | undefined,
    } as any);
  }
}
