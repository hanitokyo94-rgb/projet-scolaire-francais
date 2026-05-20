import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { GenericContainer } from "testcontainers";
import Redis from "ioredis";
import { once } from "./idempotency.js";

let container: Awaited<ReturnType<typeof GenericContainer.prototype.start>>;
let redis: Redis;

describe("Redis Idempotency", () => {
  beforeAll(async () => {
    container = await new GenericContainer("redis:7-alpine").withExposedPorts(6379).start();
    redis = new Redis({ port: container.getMappedPort(6379), host: container.getHost() });
  });

  afterAll(async () => {
    await redis.quit();
    await container.stop();
  });

  it("returns cached result on second call", async () => {
    let calls = 0;
    const fn = async () => {
      calls++;
      return { value: calls };
    };

    const r1 = await once("idem:test:1", 60, fn);
    expect(r1).toEqual({ value: 1 });
    expect(calls).toBe(1);

    const r2 = await once("idem:test:1", 60, fn);
    expect(r2).toEqual({ value: 1 });
    expect(calls).toBe(1);
  });
});
