import { getRedis } from "../../server/db/redis/client.js";
import { getLogger } from "../log/index.js";
export class LockAcquireError extends Error {
    constructor(key) {
        super(`Failed to acquire lock: ${key}`);
        this.name = "LockAcquireError";
    }
}
const LUA_EXTEND = `
  if redis.call("get", KEYS[1]) == ARGV[1] then
    return redis.call("pexpire", KEYS[1], ARGV[2]);
  else
    return 0;
  end
`;
const LUA_RELEASE = `
  if redis.call("get", KEYS[1]) == ARGV[1] then
    return redis.call("del", KEYS[1]);
  else
    return 0;
  end
`;
export async function withLock(key, ttlMs, fn) {
    const redis = getRedis();
    const token = crypto.randomUUID();
    const lockKey = `lock:${key}`;
    const acquired = await redis.set(lockKey, token, "PX", ttlMs, "NX");
    if (!acquired) {
        throw new LockAcquireError(key);
    }
    const controller = new AbortController();
    const renewInterval = setInterval(async () => {
        try {
            const ok = await redis.eval(LUA_EXTEND, 1, lockKey, token, String(ttlMs));
            if (!ok)
                controller.abort();
        }
        catch {
            controller.abort();
        }
    }, ttlMs / 3);
    try {
        return await fn(controller.signal);
    }
    finally {
        clearInterval(renewInterval);
        try {
            await redis.eval(LUA_RELEASE, 1, lockKey, token);
        }
        catch (err) {
            getLogger().warn({ err, key }, "lock_release_error");
        }
    }
}
