import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { characterPersonas } from "../schema/domain.js";
import type { ICharacterPersonaRepo } from "../../../../shared/repos/interfaces.js";
import type { GuildId } from "../../../../shared/repos/types.js";

export class PgCharacterPersonaRepo implements ICharacterPersonaRepo {
  private get db() {
    return getDb();
  }

  async getAll(): Promise<Record<string, unknown>> {
    const rows = await this.db.select().from(characterPersonas);
    return Object.fromEntries(rows.map((r) => [r.id, r]));
  }

  async getByGuildId(guildId: GuildId): Promise<unknown[]> {
    return this.db
      .select()
      .from(characterPersonas)
      .where(eq(characterPersonas.guildId, guildId));
  }

  async getById(id: string): Promise<unknown | null> {
    const rows = await this.db
      .select()
      .from(characterPersonas)
      .where(eq(characterPersonas.id, id))
      .limit(1);
    return rows[0] ?? null;
  }

  async save(id: string, data: unknown): Promise<void> {
    const d = data as Record<string, unknown>;
    await this.db
      .insert(characterPersonas)
      .values({
        id,
        guildId: d.guildId as string,
        name: d.name as string,
        config: (d.config ?? d) as object,
        createdBy: d.createdBy as string | undefined,
      })
      .onConflictDoUpdate({
        target: characterPersonas.id,
        set: {
          name: d.name as string,
          config: (d.config ?? d) as object,
        },
      });
  }

  async delete(id: string): Promise<void> {
    await this.db.delete(characterPersonas).where(eq(characterPersonas.id, id));
  }
}
