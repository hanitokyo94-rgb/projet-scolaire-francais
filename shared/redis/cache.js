import { LRUCache } from "lru-cache";
import { getRedis } from "../../server/db/redis/client.js";
import { getLogger } from "../log/index.js";
const localLRU = new LRUCache({ max: 5000, ttl: 30000 });
const INVALIDATE_CHANNEL = "cache:invalidate";
let subscribed = false;
function subscribeInvalidations() {
    if (subscribed)
        return;
    const redis = getRedis();
    const subscriber = redis.duplicate();
    subscriber.subscribe(INVALIDATE_CHANNEL, (err) => {
        if (err)
            getLogger().error({ err }, "cache_sub_error");
    });
    subscriber.on("message", (_channel, key) => {
        localLRU.delete(key);
    });
    subscribed = true;
}
export async function cacheGet(key, fallback, ttlSec = 300) {
    subscribeInvalidations();
    const local = localLRU.get(key);
    if (local !== undefined)
        return local;
    const redis = getRedis();
    // Redis may be unreachable or over quota (e.g. Upstash max-requests limit,
    // which makes EVERY command reply with an error). Reads must degrade to the
    // fallback source (Postgres) instead of failing the whole request — this is
    // the same degradation contract as the cache_set write below.
    let raw = null;
    try {
        raw = await redis.get(`cache:${key}`);
    }
    catch (err) {
        getLogger().warn({ err, key }, "cache_get_error");
    }
    if (raw) {
        try {
            const parsed = JSON.parse(raw);
            localLRU.set(key, parsed);
            return parsed;
        }
        catch {
            // fall through
        }
    }
    const value = await fallback();
    localLRU.set(key, value);
    try {
        await redis.set(`cache:${key}`, JSON.stringify(value), "EX", ttlSec);
    }
    catch (err) {
        getLogger().warn({ err, key }, "cache_set_error");
    }
    return value;
}
export async function cacheDel(key) {
    localLRU.delete(key);
    const redis = getRedis();
    // Same degradation contract: the caller has ALREADY persisted the change
    // (Postgres) before invalidating, so a failing Redis (quota/connection)
    // must never bubble up and turn a successful save into a 500 — it only
    // costs cache freshness, which self-heals via the 60s TTL.
    try {
        await redis.del(`cache:${key}`);
    }
    catch (err) {
        getLogger().warn({ err, key }, "cache_del_error");
    }
    try {
        await redis.publish(INVALIDATE_CHANNEL, key);
    }
    catch (err) {
        getLogger().warn({ err, key }, "cache_invalidate_publish_error");
    }
}
export function cacheLocalInvalidate(key) {
    localLRU.delete(key);
}
