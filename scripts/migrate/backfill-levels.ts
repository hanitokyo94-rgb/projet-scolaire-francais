/**
 * Backfill: levels (level.json → MongoDB levels)
 * Phase 6 — Cloud DB Migration
 *
 * Usage: npx ts-node scripts/migrate/backfill-levels.ts [--dry-run]
 */
import mongoose from "mongoose";
import { connectForBackfill, printStats, upsertDoc, log } from "./_backfill-helper.js";
import { JsonLevelRepo } from "../../shared/repos/json/json-level.repo.js";

const DRY_RUN = process.argv.includes("--dry-run");

async function run(): Promise<void> {
  await connectForBackfill();
  const db = mongoose.connection.db!;
  const col = db.collection("levels");
  await col.createIndex({ guildId: 1, userId: 1 }, { unique: true, background: true }).catch(() => {});

  const repo = new JsonLevelRepo();
  const all = await repo.getAll();
  const stats = { label: "levels", total: 0, inserted: 0, skipped: 0, errors: 0 };

  for (const [guildId, users] of Object.entries(all)) {
    for (const [userId, data] of Object.entries(users as Record<string, unknown>)) {
      stats.total++;
      if (DRY_RUN) { log.info({ guildId, userId }, "dry_run_level"); stats.inserted++; continue; }
      const result = await upsertDoc(col, { guildId, userId }, { guildId, userId, data });
      stats[result === "inserted" ? "inserted" : result === "skipped" ? "skipped" : "errors"]++;
    }
  }

  printStats(stats);
  await mongoose.disconnect();
}

run().catch((e) => { console.error(e); process.exit(1); });
