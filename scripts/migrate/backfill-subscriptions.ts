/**
 * Backfill: subscriptions (subs.json → MongoDB subscriptions)
 * Phase 6 — Cloud DB Migration
 *
 * Usage: npx ts-node scripts/migrate/backfill-subscriptions.ts [--dry-run]
 */
import mongoose from "mongoose";
import { connectForBackfill, printStats, upsertDoc, log } from "./_backfill-helper.js";
import { JsonSubscriptionRepo } from "../../shared/repos/json/json-subscription.repo.js";

const DRY_RUN = process.argv.includes("--dry-run");

async function run(): Promise<void> {
  await connectForBackfill();
  const db = mongoose.connection.db!;
  const col = db.collection("subscriptions");
  await col.createIndex({ guildId: 1 }, { unique: true, background: true }).catch(() => {});

  const repo = new JsonSubscriptionRepo();
  const { subscriptions } = await repo.getAll();
  const stats = { label: "subscriptions", total: subscriptions.length, inserted: 0, skipped: 0, errors: 0 };

  for (const sub of subscriptions) {
    const s = sub as Record<string, unknown>;
    if (DRY_RUN) { log.info({ guildId: s.guildId }, "dry_run_sub"); stats.inserted++; continue; }
    const result = await upsertDoc(col, { guildId: s.guildId }, { ...s });
    stats[result === "inserted" ? "inserted" : result === "skipped" ? "skipped" : "errors"]++;
  }

  printStats(stats);
  await mongoose.disconnect();
}

run().catch((e) => { console.error(e); process.exit(1); });
