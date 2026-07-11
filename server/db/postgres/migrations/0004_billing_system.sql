-- Phase 1: Credit-based pricing & billing system
-- New tables + column additions. Idempotent (IF NOT EXISTS / ADD COLUMN IF NOT EXISTS).

-- ── Per-guild credit balance (wallet) ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS "guild_balances" (
  "guild_id" text PRIMARY KEY REFERENCES "guilds"("id") ON DELETE CASCADE,
  "balance" numeric(18,6) NOT NULL DEFAULT '0',
  "currency" text NOT NULL DEFAULT 'USD',
  "version" integer NOT NULL DEFAULT 0,
  "updated_at" timestamp with time zone DEFAULT now()
);

-- ── Operation base costs (admin-editable) ──────────────────────────────────
CREATE TABLE IF NOT EXISTS "op_costs" (
  "key" text PRIMARY KEY,
  "cost_usd" numeric(12,6) NOT NULL DEFAULT '0',
  "label" text,
  "active" boolean NOT NULL DEFAULT true,
  "updated_at" timestamp with time zone DEFAULT now()
);

-- ── Model cost tiers (multipliers) ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "model_tiers" (
  "tier" text PRIMARY KEY,
  "multiplier" numeric(6,3) NOT NULL DEFAULT '1',
  "label" text,
  "sort_order" integer DEFAULT 0
);

-- ── Top-up packages ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "topup_packages" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "amount_usd" numeric(12,2) NOT NULL,
  "bonus_usd" numeric(12,2) NOT NULL DEFAULT '0',
  "label" text,
  "active" boolean NOT NULL DEFAULT true,
  "sort_order" integer DEFAULT 0
);

-- ── Discount codes (percent/fixed off at checkout) ─────────────────────────
CREATE TABLE IF NOT EXISTS "discount_codes" (
  "code" text PRIMARY KEY,
  "kind" text NOT NULL,
  "value" numeric(12,2) NOT NULL,
  "scope" text NOT NULL DEFAULT 'all',
  "starts_at" timestamp with time zone,
  "expires_at" timestamp with time zone,
  "max_uses" integer,
  "used_count" integer NOT NULL DEFAULT 0,
  "once_per_user" boolean NOT NULL DEFAULT false,
  "once_per_guild" boolean NOT NULL DEFAULT false,
  "active" boolean NOT NULL DEFAULT true,
  "created_by" text,
  "created_at" timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "discount_redemptions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "code" text NOT NULL REFERENCES "discount_codes"("code") ON DELETE CASCADE,
  "user_id" text,
  "guild_id" text,
  "used_at" timestamp with time zone DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "discount_redemptions_code_index" ON "discount_redemptions" ("code");
CREATE INDEX IF NOT EXISTS "discount_redemptions_guild_id_index" ON "discount_redemptions" ("guild_id");

-- ── Credit code redemptions (for redeem_codes type "credit") ───────────────
CREATE TABLE IF NOT EXISTS "credit_code_redemptions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "code" text NOT NULL,
  "user_id" text,
  "guild_id" text,
  "redeemed_at" timestamp with time zone DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "credit_code_redemptions_code_index" ON "credit_code_redemptions" ("code");
CREATE INDEX IF NOT EXISTS "credit_code_redemptions_guild_id_index" ON "credit_code_redemptions" ("guild_id");

-- ── Data transfers (server→server move, once per 14 days) ──────────────────
CREATE TABLE IF NOT EXISTS "data_transfers" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "from_guild_id" text NOT NULL,
  "to_guild_id" text NOT NULL,
  "user_id" text,
  "transferred_at" timestamp with time zone DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "data_transfers_from_guild_id_transferred_at_index" ON "data_transfers" ("from_guild_id","transferred_at");

-- ── Column additions to existing tables ────────────────────────────────────
ALTER TABLE "plans" ADD COLUMN IF NOT EXISTS "credit_grant" numeric(12,2) DEFAULT '0';
ALTER TABLE "plans" ADD COLUMN IF NOT EXISTS "sort_order" integer DEFAULT 0;

ALTER TABLE "ai_models" ADD COLUMN IF NOT EXISTS "cost_tier" text DEFAULT 'lite';
ALTER TABLE "ai_models" ADD COLUMN IF NOT EXISTS "allowed_plans" text[] DEFAULT '{}';
