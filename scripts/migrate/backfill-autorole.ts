/**
 * Backfill: autorole (autorole.json → MongoDB autorole)
 * Phase 6 — Cloud DB Migration
 *
 * Usage: npx ts-node scripts/migrate/backfill-autorole.ts [--dry-run]
 */
import mongoose from "mongoose";
import { connectForBackfill, printStats, upsertDoc, log } from "./_backfill-helper.js";
import { JsonAutoroleRepo } from "../../shared/repos/json/json-autorole.repo.js";

const DRY_RUN = process.argv.includes("--dry-run");

async function run(): Promise<void> {
  await connectForBackfill();
  const db = mongoose.connection.db!;
  const col = db.collection("autorole");
  await col.createIndex({ guildId: 1 }, { unique: true, background: true }).catch(() => {});

  const repo = new JsonAutoroleRepo();
  const all = await repo.getAll();
  const guildIds = Object.keys(all);
  const stats = { label: "autorole", total: guildIds.length, inserted: 0, skipped: 0, errors: 0 };

  for (const guildId of guildIds) {
    const config = all[guildId] as Record<string, unknown>;
    if (DRY_RUN) { log.info({ guildId }, "dry_run_autorole"); stats.inserted++; continue; }
    const result = await upsertDoc(col, { guildId }, { guildId, config });
    stats[result === "inserted" ? "inserted" : result === "skipped" ? "skipped" : "errors"]++;
  }

  printStats(stats);
  await mongoose.disconnect();
}

run().catch((e) => { console.error(e); process.exit(1); });
