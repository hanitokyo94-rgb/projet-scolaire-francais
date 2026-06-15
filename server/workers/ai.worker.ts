import { Worker } from "bullmq";
import { getQueueRedis } from "../db/redis/queue-client.js";
import { getRedis } from "../db/redis/client.js";
import { getLogger } from "../../shared/log/index.js";
import { recordBullMQFailed } from "../../shared/observability/metrics.js";
import axios from "axios";

const log = getLogger();
export const AI_RESULT_CHANNEL = "ai:stream";

export const aiWorker = new Worker(
  "ai-generation",
  async (job) => {
    const { sessionId, model, messages, apiKey, apiUrl } = job.data as {
      sessionId: string;
      model: string;
      messages: unknown[];
      apiKey: string;
      apiUrl: string;
    };

    log.info({ sessionId, model }, "ai_job_start");

    const res = await axios.post(
      apiUrl,
      { model, messages, stream: false },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        timeout: 120_000,
      }
    );

    const content: string =
      (res.data as { choices?: Array<{ message?: { content?: string } }> })
        ?.choices?.[0]?.message?.content ?? "";

    const redis = getRedis();
    await redis.publish(
      `${AI_RESULT_CHANNEL}:${sessionId}`,
      JSON.stringify({ content, done: true })
    );

    log.info({ sessionId }, "ai_job_done");
    return { content };
  },
  { connection: getQueueRedis() }
);

aiWorker.on("failed", (job, err) => {
  recordBullMQFailed("ai-generation", err?.message ?? "unknown");
  log.error({ jobId: job?.id, err }, "ai_job_failed");
});
