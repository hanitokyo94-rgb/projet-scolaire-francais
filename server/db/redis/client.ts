import { Redis } from "ioredis";
import { getEnv } from "../../../shared/config/env.js";
import { getLogger } from "../../../shared/log/index.js";

let client: Redis | null = null;

function parseSentinels(s: string | undefined): { host: string; port: number }[] | undefined {
  if (!s) return undefined;
  return s.split(",").map((pair) => {
    const [host, port] = pair.trim().split(":");
    return { host, port: parseInt(port, 10) };
  });
}

export function getRedis(): Redis {
  if (client) return client;
  const env = getEnv();
  const sentinels = parseSentinels(env.REDIS_SENTINELS);

  if (sentinels && sentinels.length > 0) {
    client = new Redis({
      sentinels,
      name: env.REDIS_MASTER_NAME,
      password: env.REDIS_PASSWORD,
      enableAutoPipelining: true,
      maxRetriesPerRequest: 3,
      retryStrategy: (times) => Math.min(times * 100, 3000),
      lazyConnect: true,
    });
  } else {
    const url = env.REDIS_URL || "redis://localhost:6379";
    client = new Redis(url, {
      enableAutoPipelining: true,
      maxRetriesPerRequest: 3,
      retryStrategy: (times) => Math.min(times * 100, 3000),
      lazyConnect: true,
    });
  }

  client.on("error", (err) => {
    getLogger().error({ err }, "redis_error");
  });

  return client;
}

export async function closeRedis(): Promise<void> {
  if (client) {
    await client.quit();
    client = null;
  }
}
