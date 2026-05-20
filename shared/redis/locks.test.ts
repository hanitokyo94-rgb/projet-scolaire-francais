import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { GenericContainer } from "testcontainers";
import Redis from "ioredis";
import { withLock, LockAcquireError } from "./locks.js";

let container: Awaited<ReturnType<typeof GenericContainer.prototype.start>>;
let redis: Redis;

describe("Redis Locks", () => {
  beforeAll(async () => {
    container = await new GenericContainer("redis:7-alpine").withExposedPorts(6379).start();
    redis = new Redis({ port: container.getMappedPort(6379), host: container.getHost() });
  });

  afterAll(async () => {
    await redis.quit();
    await container.stop();
  });

  it("mutual exclusion across two clients", async () => {
    const key = "test:mutex";
    let inside = 0;

    const p1 = withLock(key, 5000, async () => {
      inside++;
      expect(inside).toBe(1);
      await new Promise((r) => setTimeout(r, 100));
      inside--;
      return "a";
    });

    const p2 = new Promise<void>((resolve) => {
      setTimeout(() => {
        withLock(key, 5000, async () => {
          inside++;
          expect(inside).toBe(1);
          inside--;
          return "b";
        }).catch(() => resolve());
      }, 10);
    });

    await Promise.all([p1, p2]);
    expect(inside).toBe(0);
  });

  it("second call throws LockAcquireError", async () => {
    const key = "test:acquire";
    const p1 = withLock(key, 5000, async () => {
      await new Promise((r) => setTimeout(r, 200));
      return "a";
    });

    const p2 = withLock(key, 5000, async () => "b");

    await expect(p2).rejects.toThrow(LockAcquireError);
    await p1;
  });
});
