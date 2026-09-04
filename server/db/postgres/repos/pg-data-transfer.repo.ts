import { desc, eq, or } from "drizzle-orm";
import { getDb } from "../client.js";
import { dataTransfers } from "../schema/billing.js";
import type {
  IDataTransferRepo,
  DataTransferRecord,
} from "../../../../shared/repos/interfaces.js";

export class PgDataTransferRepo implements IDataTransferRepo {
  private get db() {
    return getDb();
  }

  private mapRow(r: any): DataTransferRecord {
    return {
      id: r.id,
      fromGuildId: r.fromGuildId,
      toGuildId: r.toGuildId,
      userId: r.userId ?? null,
      transferredAt: r.transferredAt ? new Date(r.transferredAt) : new Date(),
    };
  }

  async getLastTransfer(fromGuildId: string): Promise<DataTransferRecord | null> {
    const rows = await this.db
      .select()
      .from(dataTransfers)
      .where(eq(dataTransfers.fromGuildId, fromGuildId))
      .orderBy(desc(dataTransfers.transferredAt))
      .limit(1);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async recordTransfer(
    fromGuildId: string,
    toGuildId: string,
    userId?: string | null
  ): Promise<DataTransferRecord> {
    const [row] = await this.db
      .insert(dataTransfers)
      .values({
        fromGuildId,
        toGuildId,
        userId: userId ?? null,
      } as any)
      .returning();
    return this.mapRow(row);
  }

  async getHistory(guildId: string): Promise<DataTransferRecord[]> {
    const rows = await this.db
      .select()
      .from(dataTransfers)
      .where(
        or(
          eq(dataTransfers.fromGuildId, guildId),
          eq(dataTransfers.toGuildId, guildId)
        )
      )
      .orderBy(desc(dataTransfers.transferredAt));
    return rows.map((r) => this.mapRow(r));
  }
}
