import { and, eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { warns } from "../schema/domain.js";
import type { IWarnRepo } from "../../../../shared/repos/interfaces.js";
import type { GuildId } from "../../../../shared/repos/types.js";

export class PgWarnRepo implements IWarnRepo {
  private get db() {
    return getDb();
  }

  async getAll(): Promise<Record<GuildId, unknown[]>> {
    const rows = await this.db.select().from(warns);
    const result: Record<GuildId, unknown[]> = {};
    for (const row of rows) {
      if (!result[row.guildId]) result[row.guildId] = [];
      result[row.guildId].push(row);
    }
    return result;
  }

  async getByGuildId(guildId: GuildId): Promise<unknown[]> {
    return this.db.select().from(warns).where(eq(warns.guildId, guildId));
  }

  async add(guildId: GuildId, warn: unknown): Promise<void> {
    const w = warn as Record<string, unknown>;
    await this.db.insert(warns).values({
      id: w.id as string | undefined,
      guildId,
      userId: w.userId as string,
      moderatorId: (w.moderatorId ?? w.moderator) as string,
      reason: w.reason as string | undefined,
    } as any);
  }

  async save(guildId: GuildId, warnList: unknown[]): Promise<void> {
    await this.db.delete(warns).where(eq(warns.guildId, guildId));
    for (const w of warnList) {
      await this.add(guildId, w);
    }
  }
}
