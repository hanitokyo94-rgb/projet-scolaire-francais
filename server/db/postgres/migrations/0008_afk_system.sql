-- ─── AFK System Tables ───────────────────────────────────────────────────────
-- afk_status: one row per (guild_id, user_id) when a member is AFK.
-- afk_mentions: logged every time an AFK user is mentioned; drained on return.

CREATE TABLE IF NOT EXISTS afk_status (
  guild_id          TEXT        NOT NULL,
  user_id           TEXT        NOT NULL,
  reason            TEXT        NOT NULL DEFAULT '',
  original_nickname TEXT,
  started_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Unique constraint lets us UPSERT cleanly
CREATE UNIQUE INDEX IF NOT EXISTS afk_status_pk      ON afk_status (guild_id, user_id);
CREATE        INDEX IF NOT EXISTS afk_status_guild_idx ON afk_status (guild_id);

CREATE TABLE IF NOT EXISTS afk_mentions (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  guild_id     TEXT        NOT NULL,
  afk_user_id  TEXT        NOT NULL,
  mentioner_id TEXT        NOT NULL,
  channel_id   TEXT        NOT NULL,
  message_id   TEXT        NOT NULL,
  mentioned_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS afk_mentions_afk_user_idx ON afk_mentions (guild_id, afk_user_id);
