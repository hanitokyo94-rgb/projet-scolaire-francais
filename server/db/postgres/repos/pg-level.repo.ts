import { and, eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { levels, setupLevels } from "../schema/domain.js";
import type { ILevelRepo } from "../../../../shared/repos/interfaces.js";
import type { GuildId, UserId } from "../../../../shared/repos/types.js";

export class PgLevelRepo implements ILevelRepo {
  private get db() {
    return getDb();
  }

  async getAll(): Promise<Record<GuildId, Record<UserId, unknown>>> {
    const rows = await this.db.select().from(levels);
    const result: Record<GuildId, Record<UserId, unknown>> = {};
    for (const row of rows) {
      if (!result[row.guildId]) result[row.guildId] = {};
      result[row.guildId][row.userId] = row;
    }
    return result;
  }

  async getByGuildId(guildId: GuildId): Promise<Record<UserId, unknown> | null> {
    const rows = await this.db.select().from(levels).where(eq(levels.guildId, guildId));
    if (!rows.length) return null;
    return Object.fromEntries(rows.map((r) => [r.userId, r]));
  }

  async getByUserId(guildId: GuildId, userId: UserId): Promise<unknown | null> {
    const rows = await this.db
      .select()
      .from(levels)
      .where(and(eq(levels.guildId, guildId), eq(levels.userId, userId)))
      .limit(1);
    return rows[0] ?? null;
  }

  async save(guildId: GuildId, userId: UserId, data: unknown): Promise<void> {
    const d = data as Record<string, unknown>;
    await this.db
      .insert(levels)
      .values({
        guildId,
        userId,
        xp: typeof d.xp === "number" ? d.xp : 0,
        level: typeof d.level === "number" ? d.level : 1,
        lastMessageAt: d.lastMessageAt ? new Date(d.lastMessageAt as string) : undefined,
      })
      .onConflictDoUpdate({
        target: [levels.guildId, levels.userId],
        set: {
          xp: typeof d.xp === "number" ? d.xp : 0,
          level: typeof d.level === "number" ? d.level : 1,
          lastMessageAt: d.lastMessageAt ? new Date(d.lastMessageAt as string) : undefined,
          updatedAt: new Date(),
        },
      });
  }

  async saveGuild(guildId: GuildId, data: Record<UserId, unknown>): Promise<void> {
    for (const [userId, entry] of Object.entries(data)) {
      await this.save(guildId, userId, entry);
    }
  }
}
