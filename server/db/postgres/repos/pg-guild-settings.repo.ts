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
    return Object.fromEntries(
      rows.map((r) => {
        const custom = (r.customSettings || {}) as Record<string, unknown>;
        const mapped = {
          ...custom,
          guildId: r.guildId,
          prefix: r.prefix ?? "!",
          language: r.language ?? "ar",
          features: r.features ?? {},
        };
        return [r.guildId, mapped];
      })
    );
  }

  async getByGuildId(guildId: GuildId): Promise<unknown | null> {
    const rows = await this.db
      .select()
      .from(guildSettings)
      .where(eq(guildSettings.guildId, guildId))
      .limit(1);
    if (!rows[0]) return null;
    const r = rows[0];
    const custom = (r.customSettings || {}) as Record<string, unknown>;
    return {
      ...custom,
      guildId: r.guildId,
      prefix: r.prefix ?? "!",
      language: r.language ?? "ar",
      features: r.features ?? {},
    };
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
      } as any)
      .onConflictDoNothing();

    // Read existing customSettings to merge with incoming data (safe merge)
    const existing = await this.db
      .select()
      .from(guildSettings)
      .where(eq(guildSettings.guildId, guildId))
      .limit(1);

    const existingCustom = (existing[0]?.customSettings || {}) as Record<string, unknown>;
    const rawCustom = (s.customSettings && typeof s.customSettings === "object") ? (s.customSettings as Record<string, unknown>) : {};
    const { language, prefix, features, customSettings: _c, name, iconHash, ownerId, guildId: _g, ...extraFields } = s;
    const incomingCustom = { ...extraFields, ...rawCustom };
    const mergedCustom = { ...existingCustom, ...incomingCustom };

    await this.db
      .insert(guildSettings)
      .values({
        guildId,
        language: (s.language as string) ?? "ar",
        prefix: (s.prefix as string) ?? "!",
        features: (s.features as object) ?? {},
        customSettings: mergedCustom,
      } as any)
      .onConflictDoUpdate({
        target: guildSettings.guildId,
        set: {
          language: (s.language as string) ?? "ar",
          prefix: (s.prefix as string) ?? "!",
          features: (s.features as object) ?? {},
          customSettings: mergedCustom,
          updatedAt: new Date(),
        } as any,
      });
  }

  async delete(guildId: GuildId): Promise<void> {
    await this.db.delete(guildSettings).where(eq(guildSettings.guildId, guildId));
  }
}
