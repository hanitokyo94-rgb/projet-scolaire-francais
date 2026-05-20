import { LRUCache } from "lru-cache";
import { getRedis } from "../../server/db/redis/client.js";
import { getLogger } from "../log/index.js";

const localLRU = new LRUCache<string, unknown>({ max: 5000, ttl: 30000 });

const INVALIDATE_CHANNEL = "cache:invalidate";

let subscribed = false;

function subscribeInvalidations(): void {
  if (subscribed) return;
  const redis = getRedis();
  const subscriber = redis.duplicate();
  subscriber.subscribe(INVALIDATE_CHANNEL, (err) => {
    if (err) getLogger().error({ err }, "cache_sub_error");
  });
  subscriber.on("message", (_channel, key) => {
    localLRU.delete(key);
  });
  subscribed = true;
}

export async function cacheGet<T>(key: string, fallback: () => Promise<T>, ttlSec = 300): Promise<T> {
  subscribeInvalidations();
  const local = localLRU.get(key) as T | undefined;
  if (local !== undefined) return local;

  const redis = getRedis();
  const raw = await redis.get(`cache:${key}`);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as T;
      localLRU.set(key, parsed);
      return parsed;
    } catch {
      // fall through
    }
  }

  const value = await fallback();
  localLRU.set(key, value);
  try {
    await redis.set(`cache:${key}`, JSON.stringify(value), "EX", ttlSec);
  } catch (err) {
    getLogger().warn({ err, key }, "cache_set_error");
  }
  return value;
}

export async function cacheDel(key: string): Promise<void> {
  localLRU.delete(key);
  const redis = getRedis();
  await redis.del(`cache:${key}`);
  try {
    await redis.publish(INVALIDATE_CHANNEL, key);
  } catch (err) {
    getLogger().warn({ err, key }, "cache_invalidate_publish_error");
  }
}

export function cacheLocalInvalidate(key: string): void {
  localLRU.delete(key);
}
