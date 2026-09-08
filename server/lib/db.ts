
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "../../shared/schema.js";
const { Pool } = pg;
import dotenv from 'dotenv';

dotenv.config();
if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

export const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: parseInt(process.env.PG_POOL_SIZE || "3", 10), idleTimeoutMillis: 20000 });
export const db = drizzle(pool, { schema });
