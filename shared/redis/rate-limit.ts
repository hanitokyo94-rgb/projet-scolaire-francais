import { getRedis } from "../../server/db/redis/client.js";

const LUA_SLIDING_WINDOW = `
  local current = redis.call('INCR', KEYS[1])
  if current == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
  if current > tonumber(ARGV[2]) then return 0 else return 1 end
`;

export async function checkRateLimit(
  key: string,
  windowSec: number,
  maxRequests: number
): Promise<boolean> {
  try {
    const redis = getRedis();
    const result = await redis.eval(LUA_SLIDING_WINDOW, 1, `ratelimit:${key}`, String(windowSec), String(maxRequests));
    return Boolean(result);
  } catch (err) {
    return true; // Fail-open on Redis OOM or connection issues
  }
}

export function rateLimitMiddleware(limits: Record<string, { windowSec: number; maxRequests: number }>) {
  return async (req: any, res: any, next: any) => {
    const route = req.route?.path ?? req.path;
    const method = req.method;
    const key = `${method}:${route}:${req.ip ?? "unknown"}`;

    let matched = limits[`${method} ${route}`];
    if (!matched) matched = limits["*"];
    if (!matched) return next();

    const ok = await checkRateLimit(key, matched.windowSec, matched.maxRequests);
    if (!ok) {
      res.status(429).json({ error: "Rate limit exceeded" });
      return;
    }
    next();
  };
}
