import { Queue } from "bullmq";
import { getRedis } from "../db/redis/client.js";

const defaultOpts = {
  attempts: 5,
  backoff: { type: "exponential", delay: 2000 },
  removeOnComplete: { age: 24 * 3600, count: 1000 },
  removeOnFail: { age: 7 * 24 * 3600 },
};

export const aiGenerationQueue = new Queue("ai-generation", {
  connection: getRedis(),
  defaultJobOptions: defaultOpts,
});

export const imageGenerationQueue = new Queue("image-generation", {
  connection: getRedis(),
  defaultJobOptions: defaultOpts,
});

export const notificationsQueue = new Queue("notifications", {
  connection: getRedis(),
  defaultJobOptions: defaultOpts,
});

export const transcriptsQueue = new Queue("transcripts", {
  connection: getRedis(),
  defaultJobOptions: defaultOpts,
});

export const cleanupQueue = new Queue("cleanup", {
  connection: getRedis(),
  defaultJobOptions: defaultOpts,
});

export const analyticsRollupQueue = new Queue("analytics-rollup", {
  connection: getRedis(),
  defaultJobOptions: defaultOpts,
});

export const webhooksOutQueue = new Queue("webhooks-out", {
  connection: getRedis(),
  defaultJobOptions: defaultOpts,
});

export async function closeQueues(): Promise<void> {
  await Promise.all([
    aiGenerationQueue.close(),
    imageGenerationQueue.close(),
    notificationsQueue.close(),
    transcriptsQueue.close(),
    cleanupQueue.close(),
    analyticsRollupQueue.close(),
    webhooksOutQueue.close(),
  ]);
}
