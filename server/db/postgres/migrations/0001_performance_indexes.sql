-- Phase 10.2: Performance indexes
-- Run with: psql $DATABASE_URL < server/db/postgres/migrations/0001_performance_indexes.sql

-- Leaderboard: guild + xp desc (covers ORDER BY xp DESC LIMIT N per guild)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_levels_guild_xp
  ON levels (guild_id, xp DESC);

-- Active subscriptions expiry sweep (partial index — only active rows indexed)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_subscriptions_active_expiry
  ON subscriptions (current_period_end)
  WHERE status = 'active';

-- Recent transactions per user
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_transactions_user_created
  ON transactions (user_id, created_at DESC);

-- Open tickets per guild (partial — only open tickets)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tickets_guild_open
  ON tickets (guild_id, created_at DESC)
  WHERE status = 'open';

-- Subscriptions by guild (already exists per schema, verify)
-- CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_subscriptions_guild
--   ON subscriptions (guild_id);
