import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { getEnv } from "../../../shared/config/env.js";
import { getLogger } from "../../../shared/log/index.js";

let pool: Pool | null = null;
let db: ReturnType<typeof drizzle> | null = null;

export function getPgPool(): Pool {
  if (pool) return pool;
  const env = getEnv();
  const requiresSsl = env.DATABASE_URL.includes("sslmode=require") || env.DATABASE_URL.includes("ssl=true") || env.DATABASE_URL.includes("neon.tech") || env.DATABASE_URL.includes("supabase.co") || env.DATABASE_URL.includes("aivencloud.com");
  // pg >= 8.20 treats `sslmode=require` in the URL as `verify-full`, and the
  // URL's sslmode overrides the `ssl` object — strip it so the explicit ssl
  // option below (libpq semantics: require = encrypt only) takes effect.
  let connectionString = env.DATABASE_URL;
  try {
    const u = new URL(connectionString);
    if (u.searchParams.has("sslmode")) {
      u.searchParams.delete("sslmode");
      connectionString = u.toString();
    }
  } catch {
    // not a parseable URL — hand it to pg as-is
  }
  pool = new Pool({
    connectionString,
    max: parseInt(env.PG_POOL_SIZE, 10),
    // Release idle connections quickly — the managed Postgres instance has a
    // tiny max_connections budget shared by the server AND bot processes.
    idleTimeoutMillis: 15000,
    connectionTimeoutMillis: 30000,
    ssl: requiresSsl ? { rejectUnauthorized: false } : undefined,
  });
  pool.on("error", (err) => {
    getLogger().error({ err }, "pg_pool_error");
  });
  return pool;
}

export function getDb() {
  if (db) return db;
  db = drizzle(getPgPool());
  return db;
}

export async function closePgPool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
    db = null;
  }
}
