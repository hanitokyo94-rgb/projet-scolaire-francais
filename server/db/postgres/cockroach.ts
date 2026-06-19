import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { getEnv } from "../../../shared/config/env.js";
import { getLogger } from "../../../shared/log/index.js";

let _pool: pg.Pool | null = null;

export function getCockroachPool(): pg.Pool {
  if (_pool) return _pool;
  const env = getEnv();
  const url = env.DATABASE_REPLICA_URL || env.DATABASE_URL;

  _pool = new pg.Pool({
    connectionString: url,
    max: parseInt(env.PG_POOL_SIZE, 10) || 20,
    statement_timeout: 30000,
    // CockroachDB-specific: retry serialisation failures
    retry: {
      max: 3,
      backoff: (i: number) => Math.min(100 * Math.pow(2, i), 2000),
    },
  } as any);

  _pool.on("error", (err) => {
    getLogger().error({ err }, "cockroach_pool_error");
  });

  return _pool;
}

export function getCockroachDb() {
  return drizzle(getCockroachPool());
}

export async function closeCockroach(): Promise<void> {
  if (_pool) {
    await _pool.end();
    _pool = null;
  }
}
