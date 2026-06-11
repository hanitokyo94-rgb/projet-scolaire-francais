import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { guildSettings, guilds } from "../schema/guilds.js";
import type { IGuildSettingsRepo } from "../../../../shared/repos/interfaces.js";
import type { GuildId } from "../../../../shared/repos/types.js";

export class PgGuildSettingsRepo implements IGuildSettingsRepo {
  private get db() {
    return getDb();
  }

  async getAll(): Promise<Record<GuildId, unknown>> {
    const rows = await this.db.select().from(guildSettings);
    return Object.fromEntries(rows.map((r) => [r.guildId, r]));
  }

  async getByGuildId(guildId: GuildId): Promise<unknown | null> {
    const rows = await this.db
      .select()
      .from(guildSettings)
      .where(eq(guildSettings.guildId, guildId))
      .limit(1);
    return rows[0] ?? null;
  }

  async save(guildId: GuildId, settings: unknown): Promise<void> {
    const s = settings as Record<string, unknown>;
    // Ensure guild row exists first (upsert)
    await this.db
      .insert(guilds)
      .values({
        id: guildId,
        name: (s.name as string) ?? guildId,
        iconHash: s.iconHash as string | undefined,
        ownerId: s.ownerId as string | undefined,
      })
      .onConflictDoNothing();

    await this.db
      .insert(guildSettings)
      .values({
        guildId,
        language: (s.language as string) ?? "ar",
        prefix: (s.prefix as string) ?? "!",
        features: (s.features as object) ?? {},
        customSettings: (s.customSettings ?? s) as object,
      })
      .onConflictDoUpdate({
        target: guildSettings.guildId,
        set: {
          language: (s.language as string) ?? "ar",
          prefix: (s.prefix as string) ?? "!",
          features: (s.features as object) ?? {},
          customSettings: (s.customSettings ?? s) as object,
          updatedAt: new Date(),
        },
      });
  }

  async delete(guildId: GuildId): Promise<void> {
    await this.db.delete(guildSettings).where(eq(guildSettings.guildId, guildId));
  }
}
