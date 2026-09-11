import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { getEnv } from "../../../shared/config/env.js";
import { getLogger } from "../../../shared/log/index.js";
let pool = null;
let db = null;
function getPgPool() {
  if (pool) return pool;
  const env = getEnv();
  const requiresSsl = env.DATABASE_URL.includes("sslmode=require") || env.DATABASE_URL.includes("ssl=true") || env.DATABASE_URL.includes("neon.tech") || env.DATABASE_URL.includes("supabase.co") || env.DATABASE_URL.includes("aivencloud.com");
  let connectionString = env.DATABASE_URL;
  try {
    const u = new URL(connectionString);
    if (u.searchParams.has("sslmode")) {
      u.searchParams.delete("sslmode");
      connectionString = u.toString();
    }
  } catch {
  }
  pool = new Pool({
    connectionString,
    max: parseInt(env.PG_POOL_SIZE, 10),
    idleTimeoutMillis: 3e4,
    connectionTimeoutMillis: 3e4,
    ssl: requiresSsl ? { rejectUnauthorized: false } : void 0
  });
  pool.on("error", (err) => {
    getLogger().error({ err }, "pg_pool_error");
  });
  return pool;
}
function getDb() {
  if (db) return db;
  db = drizzle(getPgPool());
  return db;
}
async function closePgPool() {
  if (pool) {
    await pool.end();
    pool = null;
    db = null;
  }
}
export {
  closePgPool,
  getDb,
  getPgPool
};
