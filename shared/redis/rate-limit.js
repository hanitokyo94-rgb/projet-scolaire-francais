import { getRedis } from "../../server/db/redis/client.js";
const LUA_SLIDING_WINDOW = `
  local current = redis.call('INCR', KEYS[1])
  if current == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
  if current > tonumber(ARGV[2]) then return 0 else return 1 end
`;
export async function checkRateLimit(key, windowSec, maxRequests) {
    const redis = getRedis();
    const result = await redis.eval(LUA_SLIDING_WINDOW, 1, `ratelimit:${key}`, String(windowSec), String(maxRequests));
    return Boolean(result);
}
export function rateLimitMiddleware(limits) {
    return async (req, res, next) => {
        const route = req.route?.path ?? req.path;
        const method = req.method;
        const key = `${method}:${route}:${req.ip ?? "unknown"}`;
        let matched = limits[`${method} ${route}`];
        if (!matched)
            matched = limits["*"];
        if (!matched)
            return next();
        const ok = await checkRateLimit(key, matched.windowSec, matched.maxRequests);
        if (!ok) {
            res.status(429).json({ error: "Rate limit exceeded" });
            return;
        }
        next();
    };
}
