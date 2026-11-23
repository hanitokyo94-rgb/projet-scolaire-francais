/* Preview launcher — runs the full API + dashboard with an in-memory MongoDB.
 *
 * Sandbox/preview environments have no docker stack (postgres/mongo/redis),
 * and the server exits if MongoDB is unreachable on boot. This launcher boots
 * a real in-memory mongod first, points MONGO_URI at it, then starts the
 * Express server, so the whole project runs end-to-end locally.
 *
 * Postgres and Discord remain unreachable from the sandbox: API calls that
 * need them fail gracefully per request; everything else (static dashboard,
 * mongo-backed routes like banners/news) works for real.
 *
 * Usage: npx tsx scripts/run-preview.ts
 */
import { MongoMemoryServer } from "mongodb-memory-server";
import { RedisMemoryServer } from "redis-memory-server";

process.env.NODE_ENV = process.env.NODE_ENV || "production";
process.env.PORT = process.env.PORT || "1096";
process.env.HOST = process.env.HOST || "127.0.0.1";

console.log("[run-preview] starting in-memory mongodb...");
const mongod = await MongoMemoryServer.create({
  // Fixed port: .env's MONGO_URI points at 127.0.0.1:27017, and dotenvx
  // re-injects .env values over inherited env vars, so the memory server
  // must live exactly where the server expects to find it.
  instance: { port: 27017, ip: "127.0.0.1" },
});
process.env.MONGO_URI = mongod.getUri("dorx").replace(/\/$/, "");
console.log(`[run-preview] mongodb ready at ${process.env.MONGO_URI}`);

console.log("[run-preview] starting in-memory redis...");
// The API rate limiter awaits redis.eval() with ioredis retry-forever, so a
// missing redis hangs every /api request. Run a real local redis on 6379
// (the port getRedis() falls back to when REDIS_URL is unset).
const redis = await RedisMemoryServer.create({ instance: { port: 6379, ip: "127.0.0.1" } });
console.log(`[run-preview] redis ready at ${await redis.getHost()}:${await redis.getPort()}`);

try {
  await import("../server/index.js");
  console.log("[run-preview] server entry loaded");
} catch (err) {
  console.error("[run-preview] server failed to start:", err);
  await mongod.stop();
  process.exit(1);
}

const stop = async (sig: string) => {
  console.log(`[run-preview] ${sig} — shutting down`);
  await Promise.allSettled([mongod.stop(), redis.stop()]);
  process.exit(0);
};
process.on("SIGTERM", () => void stop("SIGTERM"));
process.on("SIGINT", () => void stop("SIGINT"));
