-- 0007: streaming_subscriptions full-entry blob
-- The dashboard notifications UI round-trips rich entries (streamer name,
-- avatar, follower count, message config). Store the original payload in a
-- jsonb column alongside the normalized columns so reads are lossless.
ALTER TABLE streaming_subscriptions ADD COLUMN IF NOT EXISTS entry jsonb;

-- The repo's upsert targets (guild_id, platform, channel_external_id);
-- the unique index was missing on the live cloud table.
CREATE UNIQUE INDEX IF NOT EXISTS streaming_subscriptions_uniq
  ON streaming_subscriptions (guild_id, platform, channel_external_id);

