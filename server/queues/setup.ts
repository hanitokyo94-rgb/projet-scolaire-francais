import { Queue } from "bullmq";
import { getQueueRedis } from "../db/redis/queue-client.js";

const defaultOpts = {
  attempts: 5,
  backoff: { type: "exponential", delay: 2000 },
  removeOnComplete: { age: 3600, count: 50 }, // Keep last 50 completed jobs for 1 hour to prevent Redis OOM
  removeOnFail: { age: 12 * 3600, count: 50 }, // Keep last 50 failed jobs for 12 hours
};

const conn = { connection: getQueueRedis() };

export const aiGenerationQueue = new Queue("ai-generation", {
  ...conn,
  defaultJobOptions: defaultOpts,
});

export const imageGenerationQueue = new Queue("image-generation", { ...conn, defaultJobOptions: defaultOpts });
export const notificationsQueue = new Queue("notifications", { ...conn, defaultJobOptions: defaultOpts });
export const transcriptsQueue = new Queue("transcripts", { ...conn, defaultJobOptions: defaultOpts });
export const cleanupQueue = new Queue("cleanup", { ...conn, defaultJobOptions: defaultOpts });
export const analyticsRollupQueue = new Queue("analytics-rollup", { ...conn, defaultJobOptions: defaultOpts });
export const webhooksOutQueue = new Queue("webhooks-out", { ...conn, defaultJobOptions: defaultOpts });
export const scheduledTasksQueue = new Queue("scheduled-tasks", { ...conn, defaultJobOptions: defaultOpts });

export async function closeQueues(): Promise<void> {
  await Promise.all([
    aiGenerationQueue.close(),
    imageGenerationQueue.close(),
    notificationsQueue.close(),
    transcriptsQueue.close(),
    cleanupQueue.close(),
    analyticsRollupQueue.close(),
    webhooksOutQueue.close(),
    scheduledTasksQueue.close(),
  ]);
}
