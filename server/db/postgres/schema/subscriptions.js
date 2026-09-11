import { pgTable, uuid, text, timestamp, numeric, integer, boolean, index } from "drizzle-orm/pg-core";
import { guilds } from "./guilds.js";
import { users } from "./identity.js";
export const plans = pgTable("plans", {
    code: text("code").primaryKey(),
    name: text("name").notNull(),
    monthlyPrice: numeric("monthly_price", { precision: 10, scale: 2 }),
    yearlyPrice: numeric("yearly_price", { precision: 10, scale: 2 }),
    creditGrant: numeric("credit_grant", { precision: 12, scale: 2 }).default("0"), // AI credit granted per billing period
    features: text("features").notNull().$type(), // { creditRenewal, limits, features, allowedModelTiers }
    sortOrder: integer("sort_order").default(0),
    active: boolean("active").default(true),
});
export const subscriptions = pgTable("subscriptions", {
    id: uuid("id").primaryKey().defaultRandom(),
    guildId: text("guild_id").notNull().references(() => guilds.id, { onDelete: "cascade" }),
    planCode: text("plan_code").notNull().references(() => plans.code),
    status: text("status", { enum: ["active", "past_due", "canceled", "trialing", "expired"] }).notNull(),
    currentPeriodStart: timestamp("current_period_start", { withTimezone: true }).notNull(),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }).notNull(),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
}, (item) => ({
    guildIdx: index().on(item.guildId),
    statusIdx: index().on(item.status, item.currentPeriodEnd),
}));
export const transactions = pgTable("transactions", {
    id: uuid("id").primaryKey().defaultRandom(),
    // Nullable: bot-initiated guild credit debits are server-scoped and have no
    // dashboard user. Dashboard-initiated txns (purchase/topup/redeem) still set it.
    userId: uuid("user_id").references(() => users.id),
    guildId: text("guild_id").references(() => guilds.id),
    type: text("type", { enum: ["credit", "debit", "refund", "gift", "redeem", "subscription"] }).notNull(),
    amount: numeric("amount", { precision: 18, scale: 6 }).notNull(),
    balanceAfter: numeric("balance_after", { precision: 18, scale: 6 }).notNull(),
    description: text("description"),
    reference: text("reference"),
    idempotencyKey: text("idempotency_key").unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (item) => ({
    userIdx: index().on(item.userId, item.createdAt),
}));
export const userBalances = pgTable("user_balances", {
    userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
    balance: numeric("balance", { precision: 18, scale: 6 }).notNull().default("0"),
    currency: text("currency").notNull().default("USD"),
    version: integer("version").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});
