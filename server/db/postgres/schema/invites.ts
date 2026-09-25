import { pgTable, text, timestamp, jsonb, uuid, integer, boolean, index, primaryKey } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/**
 * invite_points
 * Stores invite metrics per member per guild:
 * regular (valid joins), fake (suspicious/young accounts), leaves, bonus (manual reward).
 */
export const invitePoints = pgTable("invite_points", {
  guildId: text("guild_id").notNull(),
  userId: text("user_id").notNull(),
  regular: integer("regular").notNull().default(0),
  fake: integer("fake").notNull().default(0),
  leaves: integer("leaves").notNull().default(0),
  bonus: integer("bonus").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
}, (item) => ({
  pk: primaryKey({ columns: [item.guildId, item.userId] }),
  guildIdx: index("invite_points_guild_idx").on(item.guildId),
}));

/**
 * invite_logs
 * Audit history of each member join & leave event with tracking attribution.
 */
export const inviteLogs = pgTable("invite_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  guildId: text("guild_id").notNull(),
  invitedId: text("invited_id").notNull(),
  inviterId: text("inviter_id"), // null if vanity or unknown
  inviteCode: text("invite_code"),
  joinedAt: timestamp("joined_at", { withTimezone: true }).defaultNow(),
  leftAt: timestamp("left_at", { withTimezone: true }),
  isFake: boolean("is_fake").default(false),
}, (item) => ({
  guildJoinedIdx: index("invite_logs_guild_joined_idx").on(item.guildId, item.joinedAt),
  invitedIdx: index("invite_logs_invited_idx").on(item.guildId, item.invitedId),
  inviterIdx: index("invite_logs_inviter_idx").on(item.guildId, item.inviterId),
}));

/**
 * invite_tracker_settings
 * Guild-level configuration for tracking, anti-fake rules, reward roles, and welcome message.
 */
export const inviteTrackerSettings = pgTable("invite_tracker_settings", {
  guildId: text("guild_id").primaryKey(),
  enabled: boolean("enabled").default(true),
  minAccountAgeDays: integer("min_account_age_days").default(3),
  countLeaves: boolean("count_leaves").default(true),
  rewardRoleId: text("reward_role_id"),
  rewardThreshold: integer("reward_threshold").default(5),
  rewardRoles: jsonb("reward_roles").default(sql`'[]'::jsonb`),
  welcomeEnabled: boolean("welcome_enabled").default(false),
  welcomeChannelId: text("welcome_channel_id"),
  welcomeMessageType: text("welcome_message_type").default("classic"), // "text_only" | "classic" | "v2"
  welcomeContentJson: jsonb("welcome_content_json").default(sql`'{}'::jsonb`),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});
