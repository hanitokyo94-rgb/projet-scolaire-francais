/**
 * Backfill: warns (warn.json → MongoDB warns)
 * Phase 6 — Cloud DB Migration
 *
 * Usage: npx ts-node scripts/migrate/backfill-warns.ts [--dry-run]
 */
import mongoose from "mongoose";
import { connectForBackfill, printStats, log } from "./_backfill-helper.js";
import { JsonWarnRepo } from "../../shared/repos/json/json-warn.repo.js";

const DRY_RUN = process.argv.includes("--dry-run");

async function run(): Promise<void> {
  await connectForBackfill();
  const db = mongoose.connection.db!;
  const col = db.collection("warns");
  await col.createIndex({ guildId: 1, userId: 1 }, { background: true }).catch(() => {});

  const repo = new JsonWarnRepo();
  const all = await repo.getAll();
  const stats = { label: "warns", total: 0, inserted: 0, skipped: 0, errors: 0 };

  for (const [guildId, userWarnsMap] of Object.entries(all)) {
    if (!userWarnsMap || typeof userWarnsMap !== "object") continue;
    for (const [userId, warnsList] of Object.entries(userWarnsMap as Record<string, unknown[]>)) {
      if (!Array.isArray(warnsList)) continue;
      for (const warn of warnsList) {
        const w = warn as Record<string, unknown>;
        stats.total++;
        if (DRY_RUN) {
          log.info({ guildId, userId, warnId: w.id }, "dry_run_warn");
          stats.inserted++;
          continue;
        }
        try {
          await col.insertOne({ guildId, userId, ...w, _migratedAt: new Date() });
          stats.inserted++;
        } catch (e) {
          log.error({ guildId, userId, err: (e as Error).message }, "warn_insert_error");
          stats.errors++;
        }
      }
    }
  }

  printStats(stats);
  await mongoose.disconnect();
}

run().catch((e) => { console.error(e); process.exit(1); });
