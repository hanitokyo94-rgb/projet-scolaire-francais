import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { protection } from "../schema/domain.js";
import type { IProtectionRepo } from "../../../../shared/repos/interfaces.js";
import type { GuildId } from "../../../../shared/repos/types.js";

export class PgProtectionRepo implements IProtectionRepo {
  private get db() {
    return getDb();
  }

  async getAll(): Promise<Record<GuildId, unknown>> {
    const rows = await this.db.select().from(protection);
    return Object.fromEntries(rows.map((r) => [r.guildId, r.config]));
  }

  async getByGuildId(guildId: GuildId): Promise<unknown | null> {
    const rows = await this.db
      .select()
      .from(protection)
      .where(eq(protection.guildId, guildId))
      .limit(1);
    return rows[0]?.config ?? null;
  }

  async save(guildId: GuildId, config: unknown): Promise<void> {
    await this.db
      .insert(protection)
      .values({
        guildId,
        config: config as object,
        enabled: true,
      } as any)
      .onConflictDoUpdate({
        target: protection.guildId,
        set: {
          config: config as object,
          updatedAt: new Date(),
        } as any,
      });
  }
}
