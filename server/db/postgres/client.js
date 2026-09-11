import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { getEnv } from "../../../shared/config/env.js";
import { getLogger } from "../../../shared/log/index.js";
let pool = null;
let db = null;
export function getPgPool() {
    if (pool)
        return pool;
    const env = getEnv();
    const requiresSsl = env.DATABASE_URL.includes("sslmode=require") || env.DATABASE_URL.includes("ssl=true") || env.DATABASE_URL.includes("neon.tech") || env.DATABASE_URL.includes("supabase.co") || env.DATABASE_URL.includes("aivencloud.com");
    pool = new Pool({
        connectionString: env.DATABASE_URL,
        max: parseInt(env.PG_POOL_SIZE, 10),
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 30000,
        ssl: requiresSsl ? { rejectUnauthorized: false } : undefined,
    });
    pool.on("error", (err) => {
        getLogger().error({ err }, "pg_pool_error");
    });
    return pool;
}
export function getDb() {
    if (db)
        return db;
    db = drizzle(getPgPool());
    return db;
}
export async function closePgPool() {
    if (pool) {
        await pool.end();
        pool = null;
        db = null;
    }
}
