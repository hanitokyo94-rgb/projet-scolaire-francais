
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import fs from "node:fs";
import * as schema from "../../shared/schema.js";
const { Pool } = pg;
import dotenv from 'dotenv';

dotenv.config({ override: true });
if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

/**
 * pg >= 8.20 treats `sslmode=require` as `verify-full`, which fails against
 * providers (e.g. Aiven) whose CA chain is not in Node's trust store.
 * libpq semantics say `require` = encrypt only, no certificate verification.
 * Normalize here: strip `sslmode` from the URL and configure the ssl option
 * explicitly. Deployments that want real verification can set PGSSLROOTCERT
 * to the provider CA bundle.
 */
function buildPoolConfig(connectionString: string): {
  connectionString: string;
  ssl?: { rejectUnauthorized: boolean; ca?: Buffer };
} {
  let ssl: { rejectUnauthorized: boolean; ca?: Buffer } | undefined;
  let normalized = connectionString;
  try {
    const url = new URL(connectionString);
    const sslmode = url.searchParams.get("sslmode");
    if (sslmode) {
      url.searchParams.delete("sslmode");
      normalized = url.toString();
      if (sslmode !== "disable") {
        ssl = { rejectUnauthorized: false };
      }
    }
  } catch {
    // not a parseable URL — hand it to pg as-is
  }
  const rootCertPath = process.env.PGSSLROOTCERT;
  if (ssl && rootCertPath) {
    ssl = { rejectUnauthorized: true, ca: fs.readFileSync(rootCertPath) };
  }
  return { connectionString: normalized, ssl };
}

const { connectionString, ssl } = buildPoolConfig(process.env.DATABASE_URL);
export const pool = new Pool({
  connectionString,
  ssl,
  max: parseInt(process.env.PG_POOL_SIZE || "3", 10),
  idleTimeoutMillis: 20000,
});
export const db = drizzle(pool, { schema });
