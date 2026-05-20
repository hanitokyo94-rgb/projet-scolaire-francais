import type { Request, Response, NextFunction } from "express";
import { RateLimitError } from "./error-handler.js";
import { incRateLimited } from "../../shared/observability/metrics.js";
import { getRedis } from "../db/redis/client.js";
import { getLogger } from "../../shared/log/index.js";

const log = getLogger();
let redisOk = true;

const LUA_SLIDING_WINDOW = `
  local current = redis.call('INCR', KEYS[1])
  if current == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
  if current > tonumber(ARGV[2]) then return 0 else return 1 end
`;

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const fallbackStores = new Map<string, Map<string, RateLimitEntry>>();

const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_MAX_REQUESTS = 60;

export function rateLimiter(options?: {
  windowMs?: number;
  maxRequests?: number;
  keyPrefix?: string;
}) {
  const windowMs = options?.windowMs ?? DEFAULT_WINDOW_MS;
  const maxRequests = options?.maxRequests ?? DEFAULT_MAX_REQUESTS;
  const keyPrefix = options?.keyPrefix ?? "global";
  const windowSec = Math.ceil(windowMs / 1000);

  if (!fallbackStores.has(keyPrefix)) {
    fallbackStores.set(keyPrefix, new Map());
    setInterval(() => {
      const now = Date.now();
      const store = fallbackStores.get(keyPrefix)!;
      for (const [key, entry] of store) {
        if (entry.resetAt <= now) store.delete(key);
      }
    }, windowMs).unref();
  }

  return async (req: Request, _res: Response, next: NextFunction) => {
    const routeKey = `${req.ip}-${keyPrefix}-${req.path}`;

    if (redisOk) {
      try {
        const redis = getRedis();
        const ok = await redis.eval(LUA_SLIDING_WINDOW, 1, `ratelimit:${routeKey}`, String(windowSec), String(maxRequests));
        if (!ok) {
          incRateLimited(req.path);
          throw new RateLimitError("Too many requests, please try again later");
        }
        return next();
      } catch (err: any) {
        if (err instanceof RateLimitError) throw err;
        redisOk = false;
        log.warn({ err: err.message }, "rate_limiter_redis_failover_memory");
      }
    }

    const store = fallbackStores.get(keyPrefix)!;
    const now = Date.now();
    const entry = store.get(routeKey);

    if (!entry || entry.resetAt <= now) {
      store.set(routeKey, { count: 1, resetAt: now + windowMs });
      return next();
    }

    entry.count++;
    if (entry.count > maxRequests) {
      incRateLimited(req.path);
      throw new RateLimitError("Too many requests, please try again later");
    }

    next();
  };
}

export const globalAnonLimiter = rateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
  keyPrefix: "anon-global",
});

export function clearRateLimitStore(prefix?: string): void {
  if (prefix) fallbackStores.delete(prefix);
  else fallbackStores.clear();
}

export function resetRedisOk(): void {
  redisOk = true;
}
