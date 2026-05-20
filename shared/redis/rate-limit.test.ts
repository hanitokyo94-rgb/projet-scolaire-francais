import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { GenericContainer } from "testcontainers";
import Redis from "ioredis";
import { checkRateLimit } from "./rate-limit.js";

let container: Awaited<ReturnType<typeof GenericContainer.prototype.start>>;
let redis: Redis;

describe("Redis Rate Limiter", () => {
  beforeAll(async () => {
    container = await new GenericContainer("redis:7-alpine").withExposedPorts(6379).start();
    redis = new Redis({ port: container.getMappedPort(6379), host: container.getHost() });
  });

  afterAll(async () => {
    await redis.quit();
    await container.stop();
  });

  it("rejects beyond configured bucket size", async () => {
    const key = "ratelimit:test";
    for (let i = 0; i < 3; i++) {
      const ok = await checkRateLimit(key, 10, 3);
      expect(ok).toBe(true);
    }
    const fail = await checkRateLimit(key, 10, 3);
    expect(fail).toBe(false);
  });
});
