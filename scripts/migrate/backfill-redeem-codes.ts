/**
 * Backfill: redeem codes (codes.json → MongoDB redeem_codes)
 * Phase 6 — Cloud DB Migration
 *
 * Usage: npx ts-node scripts/migrate/backfill-redeem-codes.ts [--dry-run]
 */
import mongoose from "mongoose";
import { connectForBackfill, printStats, upsertDoc, log } from "./_backfill-helper.js";
import { JsonRedeemCodeRepo } from "../../shared/repos/json/json-redeem-code.repo.js";

const DRY_RUN = process.argv.includes("--dry-run");

async function run(): Promise<void> {
  await connectForBackfill();
  const db = mongoose.connection.db!;
  const col = db.collection("redeem_codes");
  await col.createIndex({ code: 1 }, { unique: true, background: true }).catch(() => {});

  const repo = new JsonRedeemCodeRepo();
  const all = await repo.getAll();
  const codes = Object.keys(all);
  const stats = { label: "redeem_codes", total: codes.length, inserted: 0, skipped: 0, errors: 0 };

  for (const code of codes) {
    const data = all[code] as Record<string, unknown>;
    if (DRY_RUN) { log.info({ code }, "dry_run_redeem_code"); stats.inserted++; continue; }
    const result = await upsertDoc(col, { code }, { code, ...data });
    stats[result === "inserted" ? "inserted" : result === "skipped" ? "skipped" : "errors"]++;
  }

  printStats(stats);
  await mongoose.disconnect();
}

run().catch((e) => { console.error(e); process.exit(1); });
