import { getRedis } from "../../server/db/redis/client.js";
import { getLogger } from "../log/index.js";
export async function once(key, ttlSec, fn) {
    const redis = getRedis();
    const cacheKey = `idem:${key}`;
    const cached = await redis.get(cacheKey);
    if (cached) {
        try {
            return JSON.parse(cached);
        }
        catch {
            // fall through to recompute
        }
    }
    const result = await fn();
    try {
        await redis.set(cacheKey, JSON.stringify(result), "EX", ttlSec, "NX");
    }
    catch (err) {
        getLogger().warn({ err, key }, "idempotency_set_error");
    }
    return result;
}
