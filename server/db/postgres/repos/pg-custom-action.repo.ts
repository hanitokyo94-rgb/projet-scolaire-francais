import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { customActions } from "../schema/domain.js";
import type { ICustomActionRepo } from "../../../../shared/repos/interfaces.js";
import type { GuildId } from "../../../../shared/repos/types.js";

export class PgCustomActionRepo implements ICustomActionRepo {
  private get db() {
    return getDb();
  }

  async getAll(): Promise<Record<GuildId, unknown[]>> {
    const rows = await this.db.select().from(customActions);
    const result: Record<GuildId, unknown[]> = {};
    for (const row of rows) {
      if (!result[row.guildId]) result[row.guildId] = [];
      result[row.guildId].push(row);
    }
    return result;
  }

  async getByGuildId(guildId: GuildId): Promise<unknown[]> {
    return this.db.select().from(customActions).where(eq(customActions.guildId, guildId));
  }

  async save(guildId: GuildId, actions: unknown[]): Promise<void> {
    // Replace all actions for this guild
    await this.db.delete(customActions).where(eq(customActions.guildId, guildId));
    if (actions.length === 0) return;
    for (const action of actions) {
      const a = action as Record<string, unknown>;
      await this.db.insert(customActions).values({
        id: a.id as string | undefined,
        guildId,
        name: a.name as string,
        config: (a.config ?? a) as object,
        enabled: a.enabled !== false,
      } as any);
    }
  }
}
