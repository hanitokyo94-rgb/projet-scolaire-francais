import type { Request, Response, NextFunction } from "express";
import { RateLimitError } from "./error-handler.js";
import { incRateLimited } from "../../shared/observability/metrics.js";

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const stores = new Map<string, Map<string, RateLimitEntry>>();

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

  if (!stores.has(keyPrefix)) {
    stores.set(keyPrefix, new Map());
  }
  const store = stores.get(keyPrefix)!;

  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of store) {
      if (entry.resetAt <= now) store.delete(key);
    }
  }, windowMs).unref();

  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip}-${req.path}`;
    const now = Date.now();
    const entry = store.get(key);

    if (!entry || entry.resetAt <= now) {
      store.set(key, { count: 1, resetAt: now + windowMs });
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

/**
 * Global anonymous rate limiter: 30 req/min per IP on /api/* routes.
 * Applied only to unauthenticated requests.
 */
export const globalAnonLimiter = rateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
  keyPrefix: "anon-global",
});

export function clearRateLimitStore(prefix?: string): void {
  if (prefix) stores.delete(prefix);
  else stores.clear();
}
