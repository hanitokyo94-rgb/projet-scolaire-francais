import { pgTable, uuid, text, timestamp, index, uniqueIndex, boolean } from "drizzle-orm/pg-core";
export const users = pgTable("users", {
    id: uuid("id").primaryKey().defaultRandom(),
    discordId: text("discord_id").unique().notNull(),
    username: text("username").notNull(),
    displayName: text("display_name"),
    avatarHash: text("avatar_hash"),
    emailEnc: text("email_enc"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    tourFinished: boolean("tour_finished").default(false),
    theme: text("theme").default("dark"),
    language: text("language").default("ar"),
}, (item) => ({
    discordIdx: index("users_discord_idx").on(item.discordId),
    lastSeenIdx: index("users_last_seen_idx").on(item.lastSeenAt),
}));
export const userTokens = pgTable("user_tokens", {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    accessTokenEnc: text("access_token_enc").notNull(),
    refreshTokenEnc: text("refresh_token_enc"),
    scopes: text("scopes"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (item) => ({
    uniq: uniqueIndex("user_tokens_user_provider_idx").on(item.userId, item.provider),
}));
export const sessions = pgTable("sessions", {
    id: text("id").primaryKey(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    ip: text("ip"),
    userAgent: text("user_agent"),
    accessToken: text("access_token"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
}, (item) => ({
    userIdx: index("sessions_user_idx").on(item.userId),
    expiresIdx: index("sessions_expires_idx").on(item.expiresAt),
}));
