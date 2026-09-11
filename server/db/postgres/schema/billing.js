import { pgTable, uuid, text, timestamp, numeric, integer, boolean, index } from "drizzle-orm/pg-core";
import { guilds } from "./guilds.js";
// ─────────────────────────────────────────
// Guild Credit Balance (per-server AI credits wallet)
// ─────────────────────────────────────────
export const guildBalances = pgTable("guild_balances", {
    guildId: text("guild_id").primaryKey().references(() => guilds.id, { onDelete: "cascade" }),
    balance: numeric("balance", { precision: 18, scale: 6 }).notNull().default("0"),
    currency: text("currency").notNull().default("USD"),
    version: integer("version").notNull().default(0), // optimistic lock
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});
// ─────────────────────────────────────────
// Operation Base Costs (admin-editable)
// keys: ai_message | image | action | voice (open for future ops)
// ─────────────────────────────────────────
export const opCosts = pgTable("op_costs", {
    key: text("key").primaryKey(),
    costUsd: numeric("cost_usd", { precision: 12, scale: 6 }).notNull().default("0"),
    label: text("label"),
    active: boolean("active").notNull().default(true),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});
// ─────────────────────────────────────────
// Model Cost Tiers (multipliers, admin-editable)
// tiers: lite ×1 | standard ×1.5 | pro ×2 | ultra ×3
// Each tier can be mapped to specific models from Model Registry
// ─────────────────────────────────────────
export const modelTiers = pgTable("model_tiers", {
    tier: text("tier").primaryKey(),
    multiplier: numeric("multiplier", { precision: 6, scale: 3 }).notNull().default("1"),
    label: text("label"),
    primaryModelId: text("primary_model_id"), // maps to aiModels.id
    fallbackModelId: text("fallback_model_id"), // maps to aiModels.id
    modelIds: text("model_ids"), // JSON array string of model IDs: ["google/...", "openai/..."]
    sortOrder: integer("sort_order").default(0),
});
// ─────────────────────────────────────────
// Top-Up Packages (admin-editable credit bundles)
// ─────────────────────────────────────────
export const topupPackages = pgTable("topup_packages", {
    id: uuid("id").primaryKey().defaultRandom(),
    amountUsd: numeric("amount_usd", { precision: 12, scale: 2 }).notNull(),
    bonusUsd: numeric("bonus_usd", { precision: 12, scale: 2 }).notNull().default("0"),
    label: text("label"),
    active: boolean("active").notNull().default(true),
    sortOrder: integer("sort_order").default(0),
});
// ─────────────────────────────────────────
// Discount Codes (percentage/fixed off at checkout)
// distinct from redeemCodes (credit-granting) — see domain.ts
// ─────────────────────────────────────────
export const discountCodes = pgTable("discount_codes", {
    code: text("code").primaryKey(),
    kind: text("kind", { enum: ["percent", "fixed"] }).notNull(),
    value: numeric("value", { precision: 12, scale: 2 }).notNull(),
    scope: text("scope", { enum: ["subscription", "topup", "all"] }).notNull().default("all"),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    maxUses: integer("max_uses"),
    usedCount: integer("used_count").notNull().default(0),
    oncePerUser: boolean("once_per_user").notNull().default(false),
    oncePerGuild: boolean("once_per_guild").notNull().default(false),
    active: boolean("active").notNull().default(true),
    createdBy: text("created_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});
// ─────────────────────────────────────────
// Discount Code Redemptions (usage log + once-per enforcement)
// ─────────────────────────────────────────
export const discountRedemptions = pgTable("discount_redemptions", {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull().references(() => discountCodes.code, { onDelete: "cascade" }),
    userId: text("user_id"),
    guildId: text("guild_id"),
    usedAt: timestamp("used_at", { withTimezone: true }).defaultNow(),
}, (item) => ({
    codeIdx: index().on(item.code),
    guildIdx: index().on(item.guildId),
}));
// ─────────────────────────────────────────
// Credit Code Redemptions (for redeemCodes type "credit")
// mirror of discountRedemptions — enforces once-per-user/guild + usage log
// ─────────────────────────────────────────
export const creditCodeRedemptions = pgTable("credit_code_redemptions", {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull(),
    userId: text("user_id"),
    guildId: text("guild_id"),
    redeemedAt: timestamp("redeemed_at", { withTimezone: true }).defaultNow(),
}, (item) => ({
    codeIdx: index().on(item.code),
    guildIdx: index().on(item.guildId),
}));
// ─────────────────────────────────────────
// Data Transfers (server→server move, once per 14 days)
// ─────────────────────────────────────────
export const dataTransfers = pgTable("data_transfers", {
    id: uuid("id").primaryKey().defaultRandom(),
    fromGuildId: text("from_guild_id").notNull(),
    toGuildId: text("to_guild_id").notNull(),
    userId: text("user_id"),
    transferredAt: timestamp("transferred_at", { withTimezone: true }).defaultNow(),
}, (item) => ({
    fromIdx: index().on(item.fromGuildId, item.transferredAt),
}));
