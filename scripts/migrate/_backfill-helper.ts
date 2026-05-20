/**
 * Shared backfill helper — Phase 6, Cloud DB Migration
 * Provides connect/disconnect helpers and progress reporting.
 */
import { connectMongo } from "../../server/db/mongo/client.js";
import { getLogger } from "../../shared/log/index.js";

export const log = getLogger();

export interface BackfillStats {
  label: string;
  total: number;
  inserted: number;
  skipped: number;
  errors: number;
}

export async function connectForBackfill(): Promise<void> {
  await connectMongo();
}

export function printStats(s: BackfillStats): void {
  console.log(`\n[Backfill] ${s.label}`);
  console.log(`  total   : ${s.total}`);
  console.log(`  inserted: ${s.inserted}`);
  console.log(`  skipped : ${s.skipped} (already existed)`);
  console.log(`  errors  : ${s.errors}`);
  if (s.errors > 0) {
    console.log(`  ⚠️  ${s.errors} errors — check logs`);
    process.exitCode = 1;
  } else {
    console.log(`  ✅ done`);
  }
}

/** Upsert a single document (no-op if already present by filter). */
export async function upsertDoc(
  collection: import("mongoose").Collection,
  filter: Record<string, unknown>,
  doc: Record<string, unknown>
): Promise<"inserted" | "skipped" | "error"> {
  try {
    const existing = await collection.findOne(filter);
    if (existing) return "skipped";
    await collection.insertOne({ ...doc, _migratedAt: new Date() });
    return "inserted";
  } catch (e) {
    log.error({ filter, err: (e as Error).message }, "upsert_error");
    return "error";
  }
}
