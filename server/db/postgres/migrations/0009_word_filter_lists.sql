-- Migration: 0009_word_filter_lists
-- Stores word filter severity tiers (mild, profanity, slur) per guild.

CREATE TABLE IF NOT EXISTS "word_filter_lists" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "guild_id" text NOT NULL,
  "word" text NOT NULL,
  "severity" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "word_filter_guild_severity_idx" ON "word_filter_lists" ("guild_id", "severity");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "word_filter_guild_word_idx" ON "word_filter_lists" ("guild_id", "word");
