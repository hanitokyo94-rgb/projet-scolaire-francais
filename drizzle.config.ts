import { defineConfig } from "drizzle-kit";
import { getEnv } from "./shared/config/env.js";

const env = getEnv();

export default defineConfig({
  schema: "./server/db/postgres/schema/*.ts",
  out: "./server/db/postgres/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: env.DATABASE_URL,
  },
});
