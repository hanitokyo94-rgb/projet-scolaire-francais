import dotenv from "dotenv";
dotenv.config();
import { Pool } from "pg";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("No DATABASE_URL");

  let connectionString = url;
  try {
    const u = new URL(connectionString);
    if (u.searchParams.has("sslmode")) {
      u.searchParams.delete("sslmode");
      connectionString = u.toString();
    }
  } catch {}

  const pool = new Pool({
    connectionString,
    max: 1,
    ssl: url.includes("sslmode=require") || url.includes("neon.tech") || url.includes("supabase.co")
      ? { rejectUnauthorized: false }
      : undefined,
  });

  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS invite_points (
        guild_id text NOT NULL,
        user_id text NOT NULL,
        regular integer NOT NULL DEFAULT 0,
        fake integer NOT NULL DEFAULT 0,
        leaves integer NOT NULL DEFAULT 0,
        bonus integer NOT NULL DEFAULT 0,
        updated_at timestamptz DEFAULT now(),
        PRIMARY KEY (guild_id, user_id)
      );
      CREATE INDEX IF NOT EXISTS invite_points_guild_idx ON invite_points(guild_id);

      CREATE TABLE IF NOT EXISTS invite_logs (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        guild_id text NOT NULL,
        invited_id text NOT NULL,
        inviter_id text,
        invite_code text,
        joined_at timestamptz DEFAULT now(),
        left_at timestamptz,
        is_fake boolean DEFAULT false
      );
      CREATE INDEX IF NOT EXISTS invite_logs_guild_joined_idx ON invite_logs(guild_id, joined_at);
      CREATE INDEX IF NOT EXISTS invite_logs_invited_idx ON invite_logs(guild_id, invited_id);
      CREATE INDEX IF NOT EXISTS invite_logs_inviter_idx ON invite_logs(guild_id, inviter_id);

      CREATE TABLE IF NOT EXISTS invite_tracker_settings (
        guild_id text PRIMARY KEY,
        enabled boolean DEFAULT true,
        min_account_age_days integer DEFAULT 3,
        count_leaves boolean DEFAULT true,
        reward_role_id text,
        reward_threshold integer DEFAULT 5,
        reward_roles jsonb DEFAULT '[]'::jsonb,
        welcome_enabled boolean DEFAULT false,
        welcome_channel_id text,
        welcome_message_type text DEFAULT 'classic',
        welcome_content_json jsonb DEFAULT '{}'::jsonb,
        updated_at timestamptz DEFAULT now()
      );
    `);
    console.log("PostgreSQL invite tables created successfully!");
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((e) => {
  console.error("Migration error:", e.message);
  process.exit(1);
});
