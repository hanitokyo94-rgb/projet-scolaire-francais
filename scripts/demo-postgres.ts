/* Demo postgres — boots an embedded PostgreSQL on 127.0.0.1:5432 so the demo
 * build can log in: the users table lives in Postgres (createUser → pg), and
 * run-preview.ts only covers mongo + redis. Credentials match .env's
 * DATABASE_URL (demo:demo@127.0.0.1:5432/demo).
 *
 * Usage: npx tsx scripts/demo-postgres.ts   (keep running while demo is up)
 */
import EmbeddedPostgres from "embedded-postgres";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), ".pgdata-demo");

const pg = new EmbeddedPostgres({
  databaseDir: DATA_DIR,
  user: "demo",
  password: "demo",
  port: 5432,
  host: "127.0.0.1",
  persistent: true,
});

async function main() {
  console.log("[demo-pg] initialising cluster at", DATA_DIR);
  await pg.initialise();
  console.log("[demo-pg] starting postgres on 127.0.0.1:5432");
  await pg.start();
  console.log("[demo-pg] creating database 'demo' (owner demo)");
  await pg.createDatabase("demo");
  console.log("[demo-pg] ready — now run: npm run db:push");
}

main().catch((err) => {
  console.error("[demo-pg] failed:", err.message);
  process.exit(1);
});

const stop = async (sig: string) => {
  console.log(`[demo-pg] ${sig} — stopping postgres`);
  try {
    await pg.stop();
  } catch {}
  process.exit(0);
};
process.on("SIGTERM", () => void stop("SIGTERM"));
process.on("SIGINT", () => void stop("SIGINT"));
