import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { subscriptions } from "../schema/subscriptions.js";
import type { ISubscriptionRepo } from "../../../../shared/repos/interfaces.js";
import type { GuildId } from "../../../../shared/repos/types.js";
import { cacheGet, cacheDel } from "../../../../shared/redis/cache.js";

export class PgSubscriptionRepo implements ISubscriptionRepo {
  private get db() {
    return getDb();
  }

  private mapRow(row: any): Record<string, unknown> | null {
    if (!row) return null;
    return {
      ...row,
      plan: row.planCode,
      expiresAt: row.currentPeriodEnd instanceof Date ? row.currentPeriodEnd.toISOString() : row.currentPeriodEnd,
    };
  }

  async getAll(): Promise<{ subscriptions: unknown[] }> {
    const rows = await this.db.select().from(subscriptions);
    return { subscriptions: rows.map((r) => this.mapRow(r)!) };
  }

  async getByGuildId(guildId: GuildId): Promise<unknown | null> {
    return cacheGet(`sub:${guildId}`, async () => {
      const rows = await this.db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.guildId, guildId))
        .limit(1);
      return rows[0] ? this.mapRow(rows[0]) : null;
    }, 300); // Cache for 5 minutes
  }

  async save(sub: unknown): Promise<void> {
    const s = sub as Record<string, unknown>;
    const now = new Date();
    const periodStart = s.currentPeriodStart
      ? new Date(s.currentPeriodStart as string)
      : now;
    const periodEnd = s.currentPeriodEnd
      ? new Date(s.currentPeriodEnd as string)
      : s.expiresAt
        ? new Date(s.expiresAt as string)
        : new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    let existingId = s.id as string | undefined;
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
        .where(eq(subscriptions.guildId, s.guildId as string))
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
          guildId: s.guildId as string,
          planCode: (s.planCode ?? s.plan ?? "free") as string,
          status: (s.status ?? "active") as "active" | "past_due" | "canceled" | "trialing" | "expired",
          currentPeriodStart: periodStart,
          currentPeriodEnd: periodEnd,
          cancelAtPeriodEnd: !!s.cancelAtPeriodEnd,
          updatedAt: now,
        } as any)
        .where(eq(subscriptions.id, existingId));
    } else {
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
        } as any);
    }

    if (s.guildId) {
      await cacheDel(`sub:${s.guildId}`);
    }
  }

  async remove(guildId: GuildId): Promise<void> {
    await this.db.delete(subscriptions).where(eq(subscriptions.guildId, guildId));
    await cacheDel(`sub:${guildId}`);
  }
}

