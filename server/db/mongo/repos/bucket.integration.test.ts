import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { MongoDBContainer } from "@testcontainers/mongodb";
import mongoose from "mongoose";
import { AIMessageBucketSchema } from "../schemas/ai-message.schema.js";

describe("Mongo Bucket Inserts", () => {
  let container: Awaited<ReturnType<typeof MongoDBContainer.prototype.start>>;
  let conn: typeof mongoose;

  beforeAll(async () => {
    container = await new MongoDBContainer("mongo:7").start();
    const uri = container.getConnectionString();
    conn = await mongoose.connect(uri, { dbName: "dorx_test" });
  });

  afterAll(async () => {
    await conn.disconnect();
    await container.stop();
  });

  it("inserts and reads message buckets", async () => {
    const Bucket = conn.model("ai_messages", AIMessageBucketSchema);

    await Bucket.create({
      _id: "conv1:0",
      conversationId: "conv1",
      bucketIndex: 0,
      messages: [
        { id: "m1", role: "user", content: "hello", tokens: 2, createdAt: new Date() },
      ],
      count: 1,
      startAt: new Date(),
      endAt: new Date(),
    });

    const found = await Bucket.findOne({ conversationId: "conv1" }).sort({ bucketIndex: -1 });
    expect(found).toBeTruthy();
    expect(found?.bucketIndex).toBe(0);
    expect(found?.messages).toHaveLength(1);
  });
});
