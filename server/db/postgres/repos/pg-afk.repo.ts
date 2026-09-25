import { and, eq, sql } from "drizzle-orm";
import { getDb } from "../client.js";
import { afkStatus, afkMentions } from "../schema/afk.js";

export interface AfkStatusData {
  guildId: string;
  userId: string;
  reason: string;
  originalNickname?: string | null;
  startedAt: Date;
}

export interface AfkMentionData {
  id: string;
  guildId: string;
  afkUserId: string;
  mentionerId: string;
  channelId: string;
  messageId: string;
  mentionedAt: Date;
}

export class PgAfkRepo {
  private get db() {
    return getDb();
  }

  /** Set or update a user's AFK status. */
  async setAfk(
    guildId: string,
    userId: string,
    reason: string,
    originalNickname?: string | null
  ): Promise<AfkStatusData> {
    const now = new Date();
    // Delete any existing row then insert fresh — simpler than dealing with
    // drizzle's onConflictDoUpdate on a non-PK unique index.
    await this.db
      .delete(afkStatus)
      .where(and(eq(afkStatus.guildId, guildId), eq(afkStatus.userId, userId)));
    await this.db.insert(afkStatus).values({
      guildId,
      userId,
      reason,
      originalNickname: originalNickname ?? null,
      startedAt: now,
    });

    return { guildId, userId, reason, originalNickname, startedAt: now };
  }

  /** Remove a user's AFK status. Returns the removed row or null. */
  async removeAfk(guildId: string, userId: string): Promise<AfkStatusData | null> {
    const rows = await this.db
      .delete(afkStatus)
      .where(and(eq(afkStatus.guildId, guildId), eq(afkStatus.userId, userId)))
      .returning();

    if (!rows.length) return null;
    const r = rows[0];
    return {
      guildId: r.guildId,
      userId: r.userId,
      reason: r.reason,
      originalNickname: r.originalNickname,
      startedAt: r.startedAt,
    };
  }

  /** Get a user's current AFK status, or null if not AFK. */
  async getAfk(guildId: string, userId: string): Promise<AfkStatusData | null> {
    const rows = await this.db
      .select()
      .from(afkStatus)
      .where(and(eq(afkStatus.guildId, guildId), eq(afkStatus.userId, userId)))
      .limit(1);

    if (!rows.length) return null;
    const r = rows[0];
    return {
      guildId: r.guildId,
      userId: r.userId,
      reason: r.reason,
      originalNickname: r.originalNickname,
      startedAt: r.startedAt,
    };
  }

  /** Log a mention of an AFK user. */
  async logMention(data: {
    guildId: string;
    afkUserId: string;
    mentionerId: string;
    channelId: string;
    messageId: string;
  }): Promise<void> {
    await this.db.insert(afkMentions).values({
      guildId: data.guildId,
      afkUserId: data.afkUserId,
      mentionerId: data.mentionerId,
      channelId: data.channelId,
      messageId: data.messageId,
      mentionedAt: new Date(),
    });
  }

  /** Get all pending mentions for an AFK user, then clear them. */
  async drainMentions(guildId: string, afkUserId: string): Promise<AfkMentionData[]> {
    const rows = await this.db
      .delete(afkMentions)
      .where(and(eq(afkMentions.guildId, guildId), eq(afkMentions.afkUserId, afkUserId)))
      .returning();

    return rows.map((r) => ({
      id: r.id,
      guildId: r.guildId,
      afkUserId: r.afkUserId,
      mentionerId: r.mentionerId,
      channelId: r.channelId,
      messageId: r.messageId,
      mentionedAt: r.mentionedAt,
    }));
  }

  /** Count pending mentions for a user (without draining). */
  async countMentions(guildId: string, afkUserId: string): Promise<number> {
    const res = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(afkMentions)
      .where(and(eq(afkMentions.guildId, guildId), eq(afkMentions.afkUserId, afkUserId)));
    return Number(res[0]?.count ?? 0);
  }
}

export const pgAfkRepo = new PgAfkRepo();
