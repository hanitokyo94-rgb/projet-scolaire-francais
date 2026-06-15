import { Redis } from "ioredis";
import { getEnv } from "../../../shared/config/env.js";
import { getLogger } from "../../../shared/log/index.js";

let client: Redis | null = null;

export function getQueueRedis(): Redis {
  if (client) return client;
  const env = getEnv();
  const url = env.BULL_REDIS_URL || env.REDIS_URL || "redis://localhost:6380";

  client = new Redis(url, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    retryStrategy: (times) => Math.min(times * 200, 5000),
    lazyConnect: true,
  });

  client.on("error", (err) => {
    getLogger().error({ err }, "queue_redis_error");
  });

  return client;
}

export async function closeQueueRedis(): Promise<void> {
  if (client) {
    await client.quit();
    client = null;
  }
}
