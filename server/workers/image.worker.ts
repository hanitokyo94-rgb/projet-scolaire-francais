import { Worker } from "bullmq";
import { getQueueRedis } from "../db/redis/queue-client.js";
import { getRedis } from "../db/redis/client.js";
import { getLogger } from "../../shared/log/index.js";
import { recordBullMQFailed } from "../../shared/observability/metrics.js";
import axios from "axios";

const log = getLogger();
export const IMAGE_RESULT_CHANNEL = "image:result";

export const imageWorker = new Worker(
  "image-generation",
  async (job) => {
    const { sessionId, prompt, size, model, apiKey, apiUrl } = job.data as {
      sessionId: string;
      prompt: string;
      size: string;
      model: string;
      apiKey: string;
      apiUrl: string;
    };

    log.info({ sessionId, model }, "image_job_start");

    const res = await axios.post(
      apiUrl,
      { model, prompt, n: 1, size },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        timeout: 180_000,
      }
    );

    const imageUrl: string =
      (res.data as { data?: Array<{ url?: string }> })?.data?.[0]?.url ?? "";

    const redis = getRedis();
    await redis.publish(
      `${IMAGE_RESULT_CHANNEL}:${sessionId}`,
      JSON.stringify({ imageUrl, done: true })
    );

    log.info({ sessionId }, "image_job_done");
    return { imageUrl };
  },
  { connection: getQueueRedis() }
);

imageWorker.on("failed", (job, err) => {
  recordBullMQFailed("image-generation", err?.message ?? "unknown");
  log.error({ jobId: job?.id, err }, "image_job_failed");
});
