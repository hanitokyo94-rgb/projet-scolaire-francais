/**
 * Backfill: custom actions (custom-actions.json → MongoDB custom_actions)
 * Phase 6 — Cloud DB Migration
 *
 * Usage: npx ts-node scripts/migrate/backfill-custom-actions.ts [--dry-run]
 */
import mongoose from "mongoose";
import { connectForBackfill, printStats, upsertDoc, log } from "./_backfill-helper.js";
import { JsonCustomActionRepo } from "../../shared/repos/json/json-custom-action.repo.js";

const DRY_RUN = process.argv.includes("--dry-run");

async function run(): Promise<void> {
  await connectForBackfill();
  const db = mongoose.connection.db!;
  const col = db.collection("custom_actions");
  await col.createIndex({ guildId: 1 }, { unique: true, background: true }).catch(() => {});

  const repo = new JsonCustomActionRepo();
  const all = await repo.getAll();
  const guildIds = Object.keys(all);
  const stats = { label: "custom_actions", total: guildIds.length, inserted: 0, skipped: 0, errors: 0 };

  for (const guildId of guildIds) {
    const actions = all[guildId] as unknown[];
    if (DRY_RUN) { log.info({ guildId, count: actions.length }, "dry_run_custom_actions"); stats.inserted++; continue; }
    const result = await upsertDoc(col, { guildId }, { guildId, actions });
    stats[result === "inserted" ? "inserted" : result === "skipped" ? "skipped" : "errors"]++;
  }

  printStats(stats);
  await mongoose.disconnect();
}

run().catch((e) => { console.error(e); process.exit(1); });
