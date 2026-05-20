/**
 * Phase 6 — Drift Detection Utility
 * Compares JSON snapshot data against cloud DB records and reports discrepancies.
 *
 * Used by smoke-test and backfill validation scripts.
 */
import { getLogger } from "../log/index.js";

const log = getLogger();

export interface DiffResult {
  key: string;
  type: "missing_in_cloud" | "missing_in_json" | "value_mismatch";
  jsonValue?: unknown;
  cloudValue?: unknown;
}

/**
 * Shallow diff of two flat key→value maps.
 * Returns list of discrepancies.
 */
export function diffFlatMaps(
  label: string,
  json: Record<string, unknown>,
  cloud: Record<string, unknown>
): DiffResult[] {
  const results: DiffResult[] = [];
  const allKeys = new Set([...Object.keys(json), ...Object.keys(cloud)]);

  for (const key of allKeys) {
    const inJson = key in json;
    const inCloud = key in cloud;

    if (inJson && !inCloud) {
      results.push({ key, type: "missing_in_cloud", jsonValue: json[key] });
    } else if (!inJson && inCloud) {
      results.push({ key, type: "missing_in_json", cloudValue: cloud[key] });
    } else {
      const jStr = JSON.stringify(json[key]);
      const cStr = JSON.stringify(cloud[key]);
      if (jStr !== cStr) {
        results.push({ key, type: "value_mismatch", jsonValue: json[key], cloudValue: cloud[key] });
      }
    }
  }

  if (results.length > 0) {
    log.warn({ label, count: results.length, sample: results.slice(0, 3) }, "drift_detected");
  } else {
    log.info({ label }, "drift_clean");
  }

  return results;
}

/**
 * Diff two arrays of objects by a key field.
 */
export function diffArraysById(
  label: string,
  idField: string,
  jsonArr: unknown[],
  cloudArr: unknown[]
): DiffResult[] {
  const toMap = (arr: unknown[]) =>
    Object.fromEntries((arr as Record<string, unknown>[]).map((r) => [r[idField] as string, r]));

  return diffFlatMaps(label, toMap(jsonArr), toMap(cloudArr));
}

/**
 * Log a summary of diff results, return exit-code-like number (0=clean, 1=drift).
 */
export function reportDiff(label: string, results: DiffResult[]): 0 | 1 {
  if (results.length === 0) {
    console.log(`[Drift] ✅ ${label}: no drift`);
    return 0;
  }
  console.log(`[Drift] ⚠️  ${label}: ${results.length} discrepancies`);
  for (const r of results.slice(0, 10)) {
    console.log(`  ${r.type} key=${r.key}`);
  }
  if (results.length > 10) console.log(`  ... and ${results.length - 10} more`);
  return 1;
}
