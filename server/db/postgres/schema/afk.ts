import { pgTable, text, timestamp, uuid, index } from "drizzle-orm/pg-core";

/**
 * afk_status
 * Stores AFK state for members per guild.
 * - original_nickname: saved before we prepend [AFK] so we can restore it exactly.
 * - started_at: used to calculate "since X" in mention replies.
 */
export const afkStatus = pgTable("afk_status", {
  guildId: text("guild_id").notNull(),
  userId: text("user_id").notNull(),
  reason: text("reason").notNull().default(""),
  originalNickname: text("original_nickname"),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  pk: index("afk_status_pk").on(t.guildId, t.userId),
  guildIdx: index("afk_status_guild_idx").on(t.guildId),
}));

/**
 * afk_mentions
 * Records each mention of an AFK user so we can report missed pings when they return.
 */
export const afkMentions = pgTable("afk_mentions", {
  id: uuid("id").primaryKey().defaultRandom(),
  guildId: text("guild_id").notNull(),
  afkUserId: text("afk_user_id").notNull(),
  mentionerId: text("mentioner_id").notNull(),
  channelId: text("channel_id").notNull(),
  messageId: text("message_id").notNull(),
  mentionedAt: timestamp("mentioned_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  afkUserIdx: index("afk_mentions_afk_user_idx").on(t.guildId, t.afkUserId),
}));
