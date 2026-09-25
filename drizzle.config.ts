import { defineConfig } from "drizzle-kit";
import { getEnv } from "./shared/config/env.js";

const env = getEnv();

let dbUrl = env.DATABASE_URL;
try {
  const u = new URL(dbUrl);
  if (u.searchParams.has("sslmode")) {
    u.searchParams.delete("sslmode");
    dbUrl = u.toString();
  }
} catch {}

export default defineConfig({
  schema: "./server/db/postgres/schema/*.ts",
  out: "./server/db/postgres/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: dbUrl,
    ssl: { rejectUnauthorized: false },
  },
});
