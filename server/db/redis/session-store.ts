import { getRedis } from "./client.js";
import { getLogger } from "../../../shared/log/index.js";

const log = getLogger();

export interface SessionRecord {
  discordId: string;
  accessToken?: string;
}

const KEY_PREFIX = "session:";
// Sessions live 30 days; refreshed on each successful read.
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

let redisOk = true;

// In-memory fallback used only when Redis is unreachable, mirroring the
// rate-limiter's failover approach so auth keeps working in degraded mode.
interface FallbackEntry {
  record: SessionRecord;
  expiresAt: number;
}
const fallbackStore = new Map<string, FallbackEntry>();

function fallbackSet(token: string, record: SessionRecord): void {
  fallbackStore.set(token, { record, expiresAt: Date.now() + SESSION_TTL_SECONDS * 1000 });
}

function fallbackGet(token: string): SessionRecord | undefined {
  const entry = fallbackStore.get(token);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) {
    fallbackStore.delete(token);
    return undefined;
  }
  return entry.record;
}

export async function setSession(token: string, record: SessionRecord): Promise<void> {
  fallbackSet(token, record);
  if (!redisOk) return;
  try {
    const redis = getRedis();
    await redis.set(KEY_PREFIX + token, JSON.stringify(record), "EX", SESSION_TTL_SECONDS);
  } catch (err: any) {
    redisOk = false;
    log.warn({ err: err?.message }, "session_store_redis_failover_memory");
  }
}

export async function getSession(token: string): Promise<SessionRecord | undefined> {
  if (redisOk) {
    try {
      const redis = getRedis();
      const raw = await redis.get(KEY_PREFIX + token);
      if (!raw) return fallbackGet(token);
      const record = JSON.parse(raw) as SessionRecord;
      // Sliding expiration: refresh TTL on access.
      await redis.expire(KEY_PREFIX + token, SESSION_TTL_SECONDS);
      return record;
    } catch (err: any) {
      redisOk = false;
      log.warn({ err: err?.message }, "session_store_redis_failover_memory");
    }
  }
  return fallbackGet(token);
}

export async function deleteSession(token: string): Promise<void> {
  fallbackStore.delete(token);
  if (!redisOk) return;
  try {
    const redis = getRedis();
    await redis.del(KEY_PREFIX + token);
  } catch (err: any) {
    redisOk = false;
    log.warn({ err: err?.message }, "session_store_redis_failover_memory");
  }
}

export function resetSessionRedisOk(): void {
  redisOk = true;
}
