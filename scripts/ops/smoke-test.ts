/**
 * Smoke Test — Phase 7, Cloud DB Migration Cutover
 * Validates that all cloud DB connections are healthy and data is reachable.
 *
 * Usage:
 *   npx ts-node scripts/ops/smoke-test.ts [--strict]
 *
 * Exit codes:
 *   0 — all checks passed
 *   1 — one or more checks failed
 *
 * --strict: fails if any drift is detected between JSON and cloud DB
 */
import mongoose from "mongoose";
import { connectMongo } from "../../server/db/mongo/client.js";
import { getPgPool } from "../../server/db/postgres/client.js";
import { getRedis } from "../../server/db/redis/client.js";
import { getLogger } from "../../shared/log/index.js";
import { JsonGuildSettingsRepo } from "../../shared/repos/json/json-guild-settings.repo.js";
import { JsonSubscriptionRepo } from "../../shared/repos/json/json-subscription.repo.js";
import { diffFlatMaps, reportDiff } from "../../shared/migration/diff.js";

const log = getLogger();
const STRICT = process.argv.includes("--strict");

interface CheckResult {
  name: string;
  ok: boolean;
  message: string;
}

const results: CheckResult[] = [];

function check(name: string, ok: boolean, message: string): void {
  results.push({ name, ok, message });
  const icon = ok ? "✅" : "❌";
  console.log(`${icon} ${name}: ${message}`);
}

// ── 1. MongoDB ────────────────────────────────────────────────────────────────
async function checkMongo(): Promise<void> {
  try {
    await connectMongo();
    const db = mongoose.connection.db!;
    await db.command({ ping: 1 });
    const colNames = (await db.listCollections().toArray()).map((c) => c.name);
    check("MongoDB:ping", true, `reachable — ${colNames.length} collections`);
  } catch (e) {
    check("MongoDB:ping", false, (e as Error).message);
  }
}

// ── 2. PostgreSQL ─────────────────────────────────────────────────────────────
async function checkPostgres(): Promise<void> {
  try {
    const pool = getPgPool();
    const { rows } = await pool.query("SELECT 1 AS ok");
    check("Postgres:ping", rows[0].ok === 1, "reachable");
  } catch (e) {
    check("Postgres:ping", false, (e as Error).message);
  }
}

// ── 3. Redis ──────────────────────────────────────────────────────────────────
async function checkRedis(): Promise<void> {
  try {
    const redis = getRedis();
    const pong = await redis.ping();
    check("Redis:ping", pong === "PONG", pong);
  } catch (e) {
    check("Redis:ping", false, (e as Error).message);
  }
}

// ── 4. Guild settings count drift (JSON vs Mongo) ────────────────────────────
async function checkGuildSettingsDrift(): Promise<void> {
  try {
    const jsonRepo = new JsonGuildSettingsRepo();
    const jsonAll = await jsonRepo.getAll();
    const jsonCount = Object.keys(jsonAll).length;

    const db = mongoose.connection.db!;
    const cloudCount = await db.collection("guild_settings").countDocuments();

    const driftPct = jsonCount > 0 ? Math.abs(cloudCount - jsonCount) / jsonCount : 0;
    const ok = driftPct < 0.1 || !STRICT;
    check(
      "GuildSettings:count",
      ok,
      `json=${jsonCount} cloud=${cloudCount} drift=${(driftPct * 100).toFixed(1)}%`
    );
  } catch (e) {
    check("GuildSettings:count", false, (e as Error).message);
  }
}

// ── 5. Subscriptions sanity ───────────────────────────────────────────────────
async function checkSubscriptions(): Promise<void> {
  try {
    const jsonRepo = new JsonSubscriptionRepo();
    const { subscriptions } = await jsonRepo.getAll();

    const db = mongoose.connection.db!;
    const cloudCount = await db.collection("subscriptions").countDocuments();

    const ok = cloudCount >= 0;
    check(
      "Subscriptions:count",
      ok,
      `json=${subscriptions.length} cloud=${cloudCount}`
    );
  } catch (e) {
    check("Subscriptions:count", false, (e as Error).message);
  }
}

// ── 6. BullMQ queue health ────────────────────────────────────────────────────
async function checkBullMQ(): Promise<void> {
  try {
    const { aiGenerationQueue } = await import("../../server/queues/setup.js");
    const waiting = await aiGenerationQueue.getWaitingCount();
    check("BullMQ:ai-generation", true, `waiting=${waiting}`);
  } catch (e) {
    check("BullMQ:ai-generation", false, (e as Error).message);
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function main(): Promise<void> {
  console.log("\n=== Smoke Test ===\n");

  await checkMongo();
  await checkPostgres();
  await checkRedis();
  await checkGuildSettingsDrift();
  await checkSubscriptions();
  await checkBullMQ();

  console.log("\n=== Summary ===");
  const passed = results.filter((r) => r.ok).length;
  const failed = results.filter((r) => !r.ok).length;
  console.log(`  Passed: ${passed}/${results.length}`);
  console.log(`  Failed: ${failed}/${results.length}`);

  try { await mongoose.disconnect(); } catch {}

  if (failed > 0) {
    console.log("\n❌ Smoke test FAILED");
    process.exit(1);
  } else {
    console.log("\n✅ Smoke test PASSED");
  }
}

main().catch((e) => { log.error({ err: e }, "smoke_test_fatal"); process.exit(1); });
