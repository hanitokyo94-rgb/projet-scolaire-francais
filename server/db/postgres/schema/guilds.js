import { pgTable, text, timestamp, jsonb, uuid, smallint, boolean, uniqueIndex, index } from "drizzle-orm/pg-core";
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
    features: jsonb("features").notNull().default(sql `'{}'::jsonb`),
    customSettings: jsonb("custom_settings").default(sql `'{}'::jsonb`),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});
export const guildPermissions = pgTable("guild_permissions", {
    id: uuid("id").primaryKey().defaultRandom(),
    guildId: text("guild_id").notNull().references(() => guilds.id, { onDelete: "cascade" }),
    roleId: text("role_id"),
    userId: text("user_id"),
    permission: text("permission").notNull(),
    granted: boolean("granted").notNull(),
}, (item) => ({
    uniq: uniqueIndex().on(item.guildId, item.roleId, item.userId, item.permission),
}));
// Dashboard custom roles — owner-defined permission bundles
export const dashboardRoles = pgTable("dashboard_roles", {
    id: uuid("id").primaryKey().defaultRandom(),
    guildId: text("guild_id").notNull().references(() => guilds.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    level: text("level").notNull(),
    permissions: jsonb("permissions").notNull().default(sql `'[]'::jsonb`),
    color: text("color"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    createdBy: text("created_by").notNull(),
}, (item) => ({
    guildIdx: index("dashboard_roles_guild_idx").on(item.guildId),
}));
// Assignment of a dashboard role to a Discord user OR a Discord role
export const dashboardRoleAssignments = pgTable("dashboard_role_assignments", {
    id: uuid("id").primaryKey().defaultRandom(),
    guildId: text("guild_id").notNull().references(() => guilds.id, { onDelete: "cascade" }),
    discordUserId: text("discord_user_id"),
    discordRoleId: text("discord_role_id"),
    dashboardRoleId: uuid("dashboard_role_id").notNull()
        .references(() => dashboardRoles.id, { onDelete: "cascade" }),
    assignedBy: text("assigned_by").notNull(),
    assignedAt: timestamp("assigned_at", { withTimezone: true }).defaultNow(),
}, (item) => ({
    guildIdx: index("role_assign_guild_idx").on(item.guildId),
    userIdx: index("role_assign_user_idx").on(item.discordUserId),
    roleIdx: index("role_assign_role_idx").on(item.discordRoleId),
}));
