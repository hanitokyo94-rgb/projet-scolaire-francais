import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { welcomeSettings } from "../schema/domain.js";
import type { IWelcomeRepo } from "../../../../shared/repos/interfaces.js";
import type { GuildId } from "../../../../shared/repos/types.js";

export class PgWelcomeRepo implements IWelcomeRepo {
  private get db() {
    return getDb();
  }

  async getAll(): Promise<Record<GuildId, unknown>> {
    const rows = await this.db.select().from(welcomeSettings);
    return Object.fromEntries(rows.map((r) => [r.guildId, r]));
  }

  async getByGuildId(guildId: GuildId): Promise<unknown | null> {
    const rows = await this.db
      .select()
      .from(welcomeSettings)
      .where(eq(welcomeSettings.guildId, guildId))
      .limit(1);
    return rows[0] ?? null;
  }

  async save(guildId: GuildId, config: unknown): Promise<void> {
    const c = config as Record<string, unknown>;
    await this.db
      .insert(welcomeSettings)
      .values({
        guildId,
        enabled: !!c.enabled,
        channel: c.channel as string | undefined,
        message: c.message as string | undefined,
        backgroundUrl: (c.backgroundUrl ?? c.background_url) as string | undefined,
        config: (c.config ?? c) as object,
      } as any)
      .onConflictDoUpdate({
        target: welcomeSettings.guildId,
        set: {
          enabled: !!c.enabled,
          channel: c.channel as string | undefined,
          message: c.message as string | undefined,
          backgroundUrl: (c.backgroundUrl ?? c.background_url) as string | undefined,
          config: (c.config ?? c) as object,
        } as any,
      });
  }
}
