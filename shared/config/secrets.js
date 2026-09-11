/**
 * Secrets Manager — Phase 8, Cloud DB Migration
 *
 * Provides a unified interface to read secrets from:
 *   1. Doppler (via @dopplerhq/node-sdk) — production
 *   2. Environment variables — fallback / dev
 *
 * Usage:
 *   const token = await getSecret("DISCORD_BOT_TOKEN");
 */
import { getLogger } from "../log/index.js";
const log = getLogger();
// ── Doppler provider ──────────────────────────────────────────────────────────
function makeDopplerProvider() {
    const token = process.env.DOPPLER_TOKEN;
    if (!token)
        return null;
    let DopplerSDK;
    try {
        DopplerSDK = require("@dopplerhq/node-sdk");
    }
    catch {
        return null; // SDK not installed yet
    }
    const client = new DopplerSDK.default({ accessToken: token });
    let _cache = null;
    return {
        async get(key) {
            const all = await this.getAll();
            return all[key];
        },
        async getAll() {
            if (_cache)
                return _cache;
            try {
                const project = process.env.DOPPLER_PROJECT ?? "dorx";
                const config = process.env.DOPPLER_CONFIG ?? (process.env.NODE_ENV === "production" ? "prd" : "dev");
                const res = await client.secrets.list(project, config);
                _cache = Object.fromEntries(Object.entries(res.secrets)
                    .map(([k, v]) => [k, v.raw]));
                log.info({ project, config, count: Object.keys(_cache).length }, "doppler_secrets_loaded");
                return _cache;
            }
            catch (e) {
                log.warn({ err: e.message }, "doppler_fetch_failed_falling_back");
                return {};
            }
        },
    };
}
// ── Env provider ──────────────────────────────────────────────────────────────
function makeEnvProvider() {
    return {
        async get(key) { return process.env[key]; },
        async getAll() { return Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== undefined)); },
    };
}
let _provider = null;
function getProvider() {
    if (!_provider) {
        _provider = makeDopplerProvider() ?? makeEnvProvider();
        log.debug({ providerType: _provider === null ? "env" : "doppler" }, "secrets_provider_init");
    }
    return _provider;
}
/**
 * Get a secret by key. Falls back to env var if Doppler is not configured.
 * Throws if the key is not found and `required` is true.
 */
export async function getSecret(key, required = false) {
    const value = await getProvider().get(key) ?? process.env[key];
    if (!value && required)
        throw new Error(`Required secret "${key}" is not set`);
    return value;
}
/** Get all secrets as a flat map. */
export async function getAllSecrets() {
    return getProvider().getAll();
}
/** Reset provider (for tests). */
export function resetSecretsProvider() {
    _provider = null;
}
