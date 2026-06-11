import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { subscriptions } from "../schema/subscriptions.js";
import type { ISubscriptionRepo } from "../../../../shared/repos/interfaces.js";
import type { GuildId } from "../../../../shared/repos/types.js";

export class PgSubscriptionRepo implements ISubscriptionRepo {
  private get db() {
    return getDb();
  }

  async getAll(): Promise<{ subscriptions: unknown[] }> {
    const rows = await this.db.select().from(subscriptions);
    return { subscriptions: rows };
  }

  async getByGuildId(guildId: GuildId): Promise<unknown | null> {
    const rows = await this.db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.guildId, guildId))
      .limit(1);
    return rows[0] ?? null;
  }

  async save(sub: unknown): Promise<void> {
    const s = sub as Record<string, unknown>;
    const now = new Date();
    const periodStart = s.currentPeriodStart
      ? new Date(s.currentPeriodStart as string)
      : now;
    const periodEnd = s.currentPeriodEnd
      ? new Date(s.currentPeriodEnd as string)
      : new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    await this.db
      .insert(subscriptions)
      .values({
        id: s.id as string | undefined,
        guildId: s.guildId as string,
        planCode: (s.planCode ?? s.plan ?? "free") as string,
        status: (s.status ?? "active") as "active" | "past_due" | "canceled" | "trialing" | "expired",
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
        cancelAtPeriodEnd: !!s.cancelAtPeriodEnd,
      })
      .onConflictDoUpdate({
        target: subscriptions.id,
        set: {
          planCode: (s.planCode ?? s.plan ?? "free") as string,
          status: (s.status ?? "active") as "active" | "past_due" | "canceled" | "trialing" | "expired",
          currentPeriodEnd: periodEnd,
          cancelAtPeriodEnd: !!s.cancelAtPeriodEnd,
          updatedAt: now,
        },
      });
  }

  async remove(guildId: GuildId): Promise<void> {
    await this.db.delete(subscriptions).where(eq(subscriptions.guildId, guildId));
  }
}
