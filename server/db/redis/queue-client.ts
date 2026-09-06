import { Redis } from "ioredis";
import { getEnv } from "../../../shared/config/env.js";
import { getLogger } from "../../../shared/log/index.js";
import { createRedisClient } from "./client.js";

let client: Redis | null = null;

export function getQueueRedis(): Redis {
  if (client) return client;
  const env = getEnv();
  const url = env.BULL_REDIS_URL || env.REDIS_URL || "redis://localhost:6379";

  client = createRedisClient(url, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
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
