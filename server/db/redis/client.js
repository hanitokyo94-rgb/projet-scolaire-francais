import { Redis } from "ioredis";
import { getEnv } from "../../../shared/config/env.js";
import { getLogger } from "../../../shared/log/index.js";
let client = null;
function parseSentinels(s) {
    if (!s)
        return undefined;
    return s.split(",").map((pair) => {
        const [host, port] = pair.trim().split(":");
        return { host, port: parseInt(port, 10) };
    });
}
export function parseRedisOptions(rawUrl, customOptions) {
    let isTls = false;
    let host = "";
    let effectiveUrl = rawUrl;
    try {
        const parsed = new URL(rawUrl);
        host = parsed.hostname;
        const isUpstash = host.toLowerCase().includes("upstash.io");
        const isRedisCloud = host.toLowerCase().includes("redislabs.com") ||
            host.toLowerCase().includes("redis.cache.windows.net");
        const querySsl = parsed.searchParams.get("ssl") === "true" ||
            parsed.searchParams.get("tls") === "true";
        const envTls = process.env.REDIS_TLS === "true" || process.env.REDIS_USE_TLS === "true";
        const isPort6380 = parsed.port === "6380";
        if (parsed.protocol === "rediss:" ||
            isUpstash ||
            isRedisCloud ||
            querySsl ||
            envTls ||
            isPort6380) {
            isTls = true;
            // Auto-upgrade protocol scheme if host requires TLS but redis:// was provided
            if (parsed.protocol === "redis:") {
                effectiveUrl = "rediss://" + rawUrl.slice("redis://".length);
            }
        }
    }
    catch {
        if (rawUrl.startsWith("rediss://") ||
            rawUrl.includes("upstash.io") ||
            process.env.REDIS_TLS === "true") {
            isTls = true;
        }
    }
    const options = {
        enableAutoPipelining: true,
        enableReadyCheck: false,
        maxRetriesPerRequest: null,
        retryStrategy: (times) => Math.min(times * 150, 5000),
        reconnectOnError: (err) => {
            const targetErrors = ["READONLY", "ETIMEDOUT", "ECONNRESET", "ECONNREFUSED", "closed"];
            return targetErrors.some((target) => err.message.includes(target));
        },
        keepAlive: 10000,
        family: 0,
        lazyConnect: true,
        ...customOptions,
    };
    if (isTls) {
        const rejectUnauthorized = process.env.REDIS_REJECT_UNAUTHORIZED === "true";
        options.tls = {
            rejectUnauthorized,
            ...(host ? { servername: host } : {}),
            ...(customOptions?.tls || {}),
        };
    }
    return { url: effectiveUrl, options };
}
export function createRedisClient(rawUrl, customOptions) {
    const { url, options } = parseRedisOptions(rawUrl, customOptions);
    const instance = new Redis(url, options);
    instance.on("error", (err) => {
        getLogger().error({ err }, "redis_error");
    });
    return instance;
}
export function getRedis() {
    if (client)
        return client;
    const env = getEnv();
    const sentinels = parseSentinels(env.REDIS_SENTINELS);
    if (sentinels && sentinels.length > 0) {
        client = new Redis({
            sentinels,
            name: env.REDIS_MASTER_NAME,
            password: env.REDIS_PASSWORD,
            enableAutoPipelining: true,
            enableReadyCheck: false,
            maxRetriesPerRequest: null,
            retryStrategy: (times) => Math.min(times * 150, 5000),
            reconnectOnError: (err) => {
                const targetErrors = ["READONLY", "ETIMEDOUT", "ECONNRESET", "ECONNREFUSED", "closed"];
                return targetErrors.some((target) => err.message.includes(target));
            },
            keepAlive: 10000,
            family: 0,
            lazyConnect: true,
        });
        client.on("error", (err) => {
            getLogger().error({ err }, "redis_error");
        });
    }
    else {
        const url = env.REDIS_URL || "redis://localhost:6379";
        client = createRedisClient(url);
    }
    return client;
}
export async function closeRedis() {
    if (client) {
        await client.quit();
        client = null;
    }
}
