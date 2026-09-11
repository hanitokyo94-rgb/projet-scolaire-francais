import { pgTable, text, timestamp, jsonb, uuid, bigint, integer, smallint, boolean, index, primaryKey, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
export const levels = pgTable("levels", {
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    xp: bigint("xp", { mode: "number" }).notNull().default(0),
    level: integer("level").notNull().default(1),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
    textXp: integer("text_xp").default(0),
    textLevel: integer("text_level").default(0),
    voiceXp: integer("voice_xp").default(0),
    voiceLevel: integer("voice_level").default(0),
    reactionXp: integer("reaction_xp").default(0),
    reactionLevel: integer("reaction_level").default(0),
    lastTextMsg: bigint("last_text_msg", { mode: "number" }).default(0),
    lastReaction: bigint("last_reaction", { mode: "number" }).default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
}, (item) => ({
    pk: primaryKey({ columns: [item.guildId, item.userId] }),
    leaderboardIdx: index().on(item.guildId, item.xp),
}));
export const setupLevels = pgTable("setup_levels", {
    guildId: text("guild_id").primaryKey(),
    enabled: boolean("enabled").default(false),
    xpPerMessage: integer("xp_per_message").default(15),
    cooldownSec: integer("cooldown_sec").default(60),
    levelUpChannel: text("level_up_channel"),
    rewardRoles: jsonb("reward_roles").default(sql `'[]'::jsonb`),
});
export const tickets = pgTable("tickets", {
    id: uuid("id").primaryKey().defaultRandom(),
    guildId: text("guild_id").notNull(),
    channelId: text("channel_id").unique(),
    userId: text("user_id").notNull(),
    category: text("category"),
    status: text("status", { enum: ["open", "claimed", "closed"] }).default("open"),
    claimedBy: text("claimed_by"),
    rating: smallint("rating"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    transcriptKey: text("transcript_key"),
}, (item) => ({
    guildStatusIdx: index().on(item.guildId, item.status),
}));
export const ticketSettings = pgTable("ticket_settings", {
    guildId: text("guild_id").primaryKey(),
    panelChannel: text("panel_channel"),
    logChannel: text("log_channel"),
    feedbackChannel: text("feedback_channel"),
    categories: jsonb("categories").default(sql `'[]'::jsonb`),
    supportRoles: text("support_roles").array(),
});
export const protection = pgTable("protection", {
    guildId: text("guild_id").primaryKey(),
    config: jsonb("config").notNull().default(sql `'{}'::jsonb`),
    enabled: boolean("enabled").default(true),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});
export const welcomeSettings = pgTable("welcome_settings", {
    guildId: text("guild_id").primaryKey(),
    enabled: boolean("enabled").default(false),
    channel: text("channel"),
    message: text("message"),
    backgroundUrl: text("background_url"),
    config: jsonb("config").default(sql `'{}'::jsonb`),
});
export const customActions = pgTable("custom_actions", {
    id: uuid("id").primaryKey().defaultRandom(),
    guildId: text("guild_id").notNull(),
    name: text("name").notNull(),
    config: jsonb("config").notNull(),
    enabled: boolean("enabled").default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (item) => ({
    guildIdx: index().on(item.guildId),
}));
export const autoroles = pgTable("autoroles", {
    guildId: text("guild_id").primaryKey(),
    config: jsonb("config").notNull().default(sql `'{}'::jsonb`),
});
export const warns = pgTable("warns", {
    id: uuid("id").primaryKey().defaultRandom(),
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    moderatorId: text("moderator_id").notNull(),
    reason: text("reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (item) => ({
    userIdx: index().on(item.guildId, item.userId, item.createdAt),
}));
export const redeemCodes = pgTable("redeem_codes", {
    code: text("code").primaryKey(),
    type: text("type").notNull(),
    value: jsonb("value").notNull(),
    maxRedemptions: integer("max_redemptions"),
    redeemedCount: integer("redeemed_count").default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});
export const characterPersonas = pgTable("character_personas", {
    id: uuid("id").primaryKey().defaultRandom(),
    guildId: text("guild_id").notNull(),
    name: text("name").notNull(),
    config: jsonb("config").notNull(),
    createdBy: text("created_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (item) => ({
    guildIdx: index().on(item.guildId),
}));
export const cloudJsonDocuments = pgTable("cloud_json_documents", {
    namespace: text("namespace").notNull(),
    key: text("key").notNull(),
    data: jsonb("data").notNull().default(sql `'{}'::jsonb`),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
}, (item) => ({
    pk: primaryKey({ columns: [item.namespace, item.key] }),
    namespaceIdx: index().on(item.namespace),
}));
export const streamingSubscriptions = pgTable("streaming_subscriptions", {
    id: uuid("id").primaryKey().defaultRandom(),
    guildId: text("guild_id").notNull(),
    platform: text("platform", { enum: ["youtube", "tiktok", "twitch", "kick"] }).notNull(),
    channelExternalId: text("channel_external_id").notNull(),
    channelHandle: text("channel_handle"),
    discordChannelId: text("discord_channel_id").notNull(),
    mentionRoles: text("mention_roles").array(),
    customEmbed: jsonb("custom_embed"),
    active: boolean("active").default(true),
    // Full dashboard entry blob (streamerName, avatar, followerCount, message…)
    // so the UI round-trips losslessly on the cloud backend.
    entry: jsonb("entry"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (item) => ({
    uniq: uniqueIndex().on(item.guildId, item.platform, item.channelExternalId),
}));
