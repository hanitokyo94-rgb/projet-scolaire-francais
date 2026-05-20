import { pgTable, text, timestamp, jsonb, uuid, smallint, boolean, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const guilds = pgTable("guilds", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  iconHash: text("icon_hash"),
  ownerId: text("owner_id"),
  joinedAt: timestamp("joined_at", { withTimezone: true }).defaultNow(),
  leftAt: timestamp("left_at", { withTimezone: true }),
  shardId: smallint("shard_id"),
});

export const guildSettings = pgTable("guild_settings", {
  guildId: text("guild_id").primaryKey().references(() => guilds.id, { onDelete: "cascade" }),
  language: text("language").default("ar"),
  prefix: text("prefix").default("!"),
  features: jsonb("features").notNull().default(sql`'{}'::jsonb`),
  customSettings: jsonb("custom_settings").default(sql`'{}'::jsonb`),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const guildPermissions = pgTable("guild_permissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  guildId: text("guild_id").notNull().references(() => guilds.id, { onDelete: "cascade" }),
  roleId: text("role_id"),
  userId: text("user_id"),
  permission: text("permission").notNull(),
  granted: boolean("granted").notNull(),
}, (t) => ({
  uniq: uniqueIndex().on(t.guildId, t.roleId, t.userId, t.permission),
}));
