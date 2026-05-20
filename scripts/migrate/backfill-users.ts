/**
 * Backfill: users → MongoDB users
 * Phase 6 — Cloud DB Migration
 *
 * Usage: npx ts-node scripts/migrate/backfill-users.ts [--dry-run]
 */
import mongoose from "mongoose";
import { connectForBackfill, printStats, upsertDoc, log } from "./_backfill-helper.js";
import { JsonUserRepo } from "../../shared/repos/json/json-user.repo.js";

const DRY_RUN = process.argv.includes("--dry-run");

async function run(): Promise<void> {
  await connectForBackfill();
  const db = mongoose.connection.db!;
  const col = db.collection("users");
  await col.createIndex({ discordId: 1 }, { unique: true, sparse: true, background: true }).catch(() => {});

  const repo = new JsonUserRepo();
  const all = await repo.getAll();
  const stats = { label: "users", total: all.length, inserted: 0, skipped: 0, errors: 0 };

  for (const user of all) {
    const u = user as Record<string, unknown>;
    const discordId = (u.discordId ?? u.id) as string | undefined;
    if (!discordId) { stats.errors++; continue; }
    if (DRY_RUN) { log.info({ discordId }, "dry_run_user"); stats.inserted++; continue; }
    const result = await upsertDoc(col, { discordId }, { ...u });
    stats[result === "inserted" ? "inserted" : result === "skipped" ? "skipped" : "errors"]++;
  }

  printStats(stats);
  await mongoose.disconnect();
}

run().catch((e) => { console.error(e); process.exit(1); });
