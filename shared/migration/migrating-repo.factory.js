/**
 * Phase 6 — Dual-Write Repo Factory
 *
 * Wraps a JSON (primary) repo and a cloud (secondary) repo.
 * Behaviour is controlled by MigrationStage for each repo key:
 *
 *   JSON_ONLY    → all ops go to jsonRepo only
 *   DUAL_WRITE   → writes to both; reads from jsonRepo (shadow)
 *   CLOUD_READS  → writes to both; reads from cloudRepo (validation)
 *   CLOUD_ONLY   → all ops go to cloudRepo only
 *
 * Read errors in CLOUD_READS fall back to jsonRepo automatically.
 * Shadow write errors (DUAL_WRITE) are swallowed + logged.
 */
import { getLogger } from "../log/index.js";
import { getMigrationConfig, MigrationStage } from "./migration.js";
const log = getLogger();
export function createMigratingRepo(repoKey, jsonRepo, cloudRepo) {
    const { stage, shadowWrite, label } = getMigrationConfig(repoKey);
    // JSON_ONLY — return jsonRepo as-is
    if (stage === MigrationStage.JSON_ONLY)
        return jsonRepo;
    // CLOUD_ONLY — return cloudRepo as-is
    if (stage === MigrationStage.CLOUD_ONLY)
        return cloudRepo;
    // Build a proxy that intercepts method calls
    const proxy = new Proxy(jsonRepo, {
        get(target, prop) {
            const jsonFn = target[prop];
            const cloudFn = cloudRepo[prop];
            if (typeof jsonFn !== "function")
                return jsonFn;
            return async (...args) => {
                const isWrite = isWriteMethod(prop);
                if (stage === MigrationStage.DUAL_WRITE) {
                    if (isWrite) {
                        // Write to both; swallow cloud errors in shadow mode
                        const [jsonResult] = await Promise.all([
                            jsonFn.call(target, ...args),
                            shadowWrite
                                ? cloudFn?.call(cloudRepo, ...args).catch((e) => log.warn({ label, method: String(prop), err: e.message }, "shadow_write_error"))
                                : cloudFn?.call(cloudRepo, ...args),
                        ]);
                        return jsonResult;
                    }
                    // Read from JSON
                    return jsonFn.call(target, ...args);
                }
                if (stage === MigrationStage.CLOUD_READS) {
                    if (isWrite) {
                        const [jsonResult] = await Promise.all([
                            jsonFn.call(target, ...args),
                            cloudFn?.call(cloudRepo, ...args).catch((e) => log.warn({ label, method: String(prop), err: e.message }, "cloud_write_error")),
                        ]);
                        return jsonResult;
                    }
                    // Read from cloud; fall back to JSON on error
                    try {
                        return await cloudFn.call(cloudRepo, ...args);
                    }
                    catch (e) {
                        log.warn({ label, method: String(prop), err: e.message }, "cloud_read_fallback");
                        return jsonFn.call(target, ...args);
                    }
                }
                // Fallback — should not reach here
                return jsonFn.call(target, ...args);
            };
        },
    });
    return proxy;
}
/** Heuristic: a method is a write if its name starts with save/add/update/delete/remove/upsert */
function isWriteMethod(name) {
    return /^(save|add|update|delete|remove|upsert|create|set)/i.test(name);
}
