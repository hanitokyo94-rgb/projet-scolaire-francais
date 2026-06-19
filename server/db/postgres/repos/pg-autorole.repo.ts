import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { autoroles } from "../schema/domain.js";
import type { IAutoroleRepo } from "../../../../shared/repos/interfaces.js";
import type { GuildId } from "../../../../shared/repos/types.js";

export class PgAutoroleRepo implements IAutoroleRepo {
  private get db() {
    return getDb();
  }

  async getAll(): Promise<Record<GuildId, unknown>> {
    const rows = await this.db.select().from(autoroles);
    return Object.fromEntries(rows.map((r) => [r.guildId, r.config]));
  }

  async getByGuildId(guildId: GuildId): Promise<unknown | null> {
    const rows = await this.db
      .select()
      .from(autoroles)
      .where(eq(autoroles.guildId, guildId))
      .limit(1);
    return rows[0]?.config ?? null;
  }

  async save(guildId: GuildId, config: unknown): Promise<void> {
    await this.db
      .insert(autoroles)
      .values({ guildId, config: config as object } as any)
      .onConflictDoUpdate({
        target: autoroles.guildId,
        set: { config: config as object } as any,
      });
  }
}
