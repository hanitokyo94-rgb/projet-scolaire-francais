import {
  pgTable,
  uuid,
  text,
  timestamp,
  boolean,
  jsonb,
  index,
  integer,
} from "drizzle-orm/pg-core";

// ─────────────────────────────────────────
// Global Admin Action Log (audit trail)
// ─────────────────────────────────────────
export const adminLogs = pgTable(
  "admin_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Discord ID of the admin who performed the action */
    adminDiscordId: text("admin_discord_id").notNull(),
    adminUsername: text("admin_username"),
    action: text("action").notNull(), // e.g. "ban_user", "update_bot_config"
    targetType: text("target_type"), // "user" | "guild" | "bot"
    targetId: text("target_id"),
    detail: jsonb("detail"), // extra JSON metadata
    ip: text("ip"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
  (item) => ({
    adminIdx: index("admin_logs_admin_idx").on(item.adminDiscordId),
    createdIdx: index("admin_logs_created_idx").on(item.createdAt),
  })
);

// ─────────────────────────────────────────
// Bot Config (per-guild settings managed by global admins)
// ─────────────────────────────────────────
export const botConfig = pgTable(
  "bot_config",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    guildId: text("guild_id").notNull().unique(),
    /** JSON blob of all guild-level bot settings */
    config: jsonb("config").notNull().default({}),
    /** Whether the bot is enabled in this guild */
    botEnabled: boolean("bot_enabled").notNull().default(true),
    /** Optional note set by admin */
    adminNote: text("admin_note"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
    updatedBy: text("updated_by"), // admin Discord ID
  },
  (item) => ({
    guildIdx: index("bot_config_guild_idx").on(item.guildId),
  })
);

// ─────────────────────────────────────────
// Global User Bans (dashboard-level bans)
// ─────────────────────────────────────────
export const userBans = pgTable(
  "user_bans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Discord ID of the banned user */
    discordId: text("discord_id").notNull().unique(),
    reason: text("reason"),
    bannedBy: text("banned_by").notNull(), // admin Discord ID
    bannedAt: timestamp("banned_at", { withTimezone: true }).defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }), // null = permanent
    active: boolean("active").notNull().default(true),
  },
  (item) => ({
    discordIdx: index("user_bans_discord_idx").on(item.discordId),
    activeIdx: index("user_bans_active_idx").on(item.active),
  })
);

// ─────────────────────────────────────────
// AI Models (Model Registry)
// ─────────────────────────────────────────
export const aiModels = pgTable("ai_models", {
  id: uuid("id").primaryKey().defaultRandom(),
  modelId: text("model_id").notNull().unique(),      // e.g. "google/gemini-2.5-pro"
  displayName: text("display_name").notNull(),        // e.g. "Gemini 2.5 Pro"
  providerId: uuid("provider_id"),                    // FK to ai_providers
  apiKeyLabel: text("api_key_label").default("default"),
  avatarUrl: text("avatar_url"),
  emoji: text("emoji").default("🤖"),
  rpm: integer("rpm").default(1000),
  role: text("role").default("fallback"),             // "primary" | "fallback" | "disabled"
  priority: integer("priority").default(99),          // priority order for fallback
  accessLevel: text("access_level").default("public"), // "public" | "vip"
  capabilities: text("capabilities").array().default([]), // ["vision", "streaming", etc.]
  costTier: text("cost_tier").default("lite"),         // FK-ish → model_tiers.tier (cost multiplier)
  allowedPlans: text("allowed_plans").array().default([]), // plan codes allowed to use this model (empty = derive from tier)
  isEnabled: boolean("is_enabled").default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

// ─────────────────────────────────────────
// AI Providers
// ─────────────────────────────────────────
export const aiProviders = pgTable("ai_providers", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),                       // e.g. "KTAI Primary"
  baseUrlEncrypted: text("base_url_encrypted").notNull(), // encrypted URL
  apiKeysEncrypted: text("api_keys_encrypted").default("[]"), // encrypted JSON string array
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

// ─────────────────────────────────────────
// Health Checks Log (for uptime & response time)
// ─────────────────────────────────────────
export const aiModelHealth = pgTable("ai_model_health", {
  id: uuid("id").primaryKey().defaultRandom(),
  modelId: uuid("model_id").notNull(),                // UUID reference to aiModels
  checkedAt: timestamp("checked_at", { withTimezone: true }).defaultNow(),
  success: boolean("success").notNull(),
  responseMs: integer("response_ms"),
  errorMsg: text("error_msg"),
});

// ─────────────────────────────────────────
// Lavalink Nodes
// ─────────────────────────────────────────
export const lavalinkNodes = pgTable("lavalink_nodes", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),                       // e.g. "jirayu"
  host: text("host").notNull(),                       // e.g. "lavalink.example.com"
  port: integer("port").default(2333),
  password: text("password").notNull(),               // plain text password
  secure: boolean("secure").default(false),
  isEnabled: boolean("is_enabled").default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

// ─────────────────────────────────────────
// Bot Global Config (key-value store)
// ─────────────────────────────────────────
export const botGlobalConfig = pgTable("bot_global_config", {
  key: text("key").primaryKey(),                      // e.g., "primaryModel", "temperature"...
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  updatedBy: text("updated_by"),                      // admin Discord ID
});

