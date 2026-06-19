import { and, eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { tickets } from "../schema/domain.js";
import type { ITicketRepo } from "../../../../shared/repos/interfaces.js";
import type { GuildId } from "../../../../shared/repos/types.js";

export class PgTicketRepo implements ITicketRepo {
  private get db() {
    return getDb();
  }

  async getAll(): Promise<Record<string, unknown>> {
    const rows = await this.db.select().from(tickets);
    return Object.fromEntries(rows.map((r) => [r.id, r]));
  }

  async getById(id: string): Promise<unknown | null> {
    const rows = await this.db.select().from(tickets).where(eq(tickets.id, id)).limit(1);
    return rows[0] ?? null;
  }

  async getByGuildId(guildId: GuildId): Promise<Record<string, unknown>> {
    const rows = await this.db.select().from(tickets).where(eq(tickets.guildId, guildId));
    return Object.fromEntries(rows.map((r) => [r.id, r]));
  }

  async save(_id: string, ticket: unknown): Promise<void> {
    const t = ticket as Record<string, unknown>;
    await this.db
      .insert(tickets)
      .values({
        id: t.id as string,
        guildId: t.guildId as string,
        channelId: t.channelId as string | undefined,
        userId: t.userId as string,
        category: t.category as string | undefined,
        status: (t.status as "open" | "claimed" | "closed") ?? "open",
        claimedBy: t.claimedBy as string | undefined,
        rating: typeof t.rating === "number" ? t.rating : undefined,
        transcriptKey: t.transcriptKey as string | undefined,
      } as any)
      .onConflictDoUpdate({
        target: tickets.id,
        set: {
          status: (t.status as "open" | "claimed" | "closed") ?? "open",
          claimedBy: t.claimedBy as string | undefined,
          rating: typeof t.rating === "number" ? t.rating : undefined,
          closedAt: t.closedAt ? new Date(t.closedAt as string) : undefined,
          transcriptKey: t.transcriptKey as string | undefined,
        } as any,
      });
  }

  async delete(id: string): Promise<void> {
    await this.db.delete(tickets).where(eq(tickets.id, id));
  }
}
