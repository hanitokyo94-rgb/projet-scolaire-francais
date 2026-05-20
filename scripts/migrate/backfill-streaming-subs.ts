/**
 * Backfill: streaming subscriptions → MongoDB streaming_subscriptions
 * Phase 6 — Cloud DB Migration
 *
 * Usage: npx ts-node scripts/migrate/backfill-streaming-subs.ts [--dry-run]
 */
import mongoose from "mongoose";
import { connectForBackfill, printStats, upsertDoc, log } from "./_backfill-helper.js";
import { JsonStreamingSubscriptionRepo } from "../../shared/repos/json/json-streaming-subscription.repo.js";

const DRY_RUN = process.argv.includes("--dry-run");

async function run(): Promise<void> {
  await connectForBackfill();
  const db = mongoose.connection.db!;
  const col = db.collection("streaming_subscriptions");
  await col.createIndex({ id: 1 }, { unique: true, background: true }).catch(() => {});

  const repo = new JsonStreamingSubscriptionRepo();
  const all = await repo.getAll();
  const stats = { label: "streaming_subscriptions", total: all.length, inserted: 0, skipped: 0, errors: 0 };

  for (const sub of all) {
    const s = sub as Record<string, unknown>;
    const id = s.id as string;
    if (!id) { stats.errors++; continue; }
    if (DRY_RUN) { log.info({ id }, "dry_run_streaming_sub"); stats.inserted++; continue; }
    const result = await upsertDoc(col, { id }, { id, ...s });
    stats[result === "inserted" ? "inserted" : result === "skipped" ? "skipped" : "errors"]++;
  }

  printStats(stats);
  await mongoose.disconnect();
}

run().catch((e) => { console.error(e); process.exit(1); });
