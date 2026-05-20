/**
 * Backfill: character personas (charcters.json → MongoDB character_personas)
 * Phase 6 — Cloud DB Migration
 *
 * Usage: npx ts-node scripts/migrate/backfill-character-personas.ts [--dry-run]
 */
import mongoose from "mongoose";
import { connectForBackfill, printStats, upsertDoc, log } from "./_backfill-helper.js";
import { JsonCharacterPersonaRepo } from "../../shared/repos/json/json-character-persona.repo.js";

const DRY_RUN = process.argv.includes("--dry-run");

async function run(): Promise<void> {
  await connectForBackfill();
  const db = mongoose.connection.db!;
  const col = db.collection("character_personas");
  await col.createIndex({ id: 1 }, { unique: true, background: true }).catch(() => {});
  await col.createIndex({ guildId: 1 }, { background: true }).catch(() => {});

  const repo = new JsonCharacterPersonaRepo();
  const all = await repo.getAll();
  const ids = Object.keys(all);
  const stats = { label: "character_personas", total: ids.length, inserted: 0, skipped: 0, errors: 0 };

  for (const id of ids) {
    const persona = all[id] as Record<string, unknown>;
    if (DRY_RUN) { log.info({ id }, "dry_run_persona"); stats.inserted++; continue; }
    const result = await upsertDoc(col, { id }, { id, ...persona });
    stats[result === "inserted" ? "inserted" : result === "skipped" ? "skipped" : "errors"]++;
  }

  printStats(stats);
  await mongoose.disconnect();
}

run().catch((e) => { console.error(e); process.exit(1); });
