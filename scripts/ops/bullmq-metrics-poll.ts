/**
 * BullMQ Metrics Polling Loop
 * Run alongside the server to push queue depths into Prometheus gauges.
 * Usage: ts-node scripts/ops/bullmq-metrics-poll.ts
 *
 * Phase 5 — Cloud DB Migration
 */
import {
  aiGenerationQueue,
  imageGenerationQueue,
  notificationsQueue,
  transcriptsQueue,
  cleanupQueue,
  analyticsRollupQueue,
  webhooksOutQueue,
} from "../../server/queues/setup.js";
import {
  recordBullMQWaiting,
  recordBullMQActive,
} from "../../shared/observability/metrics.js";
import { getLogger } from "../../shared/log/index.js";

const log = getLogger();
const POLL_INTERVAL_MS = 15_000;

const queues = [
  { name: "ai-generation", q: aiGenerationQueue },
  { name: "image-generation", q: imageGenerationQueue },
  { name: "notifications", q: notificationsQueue },
  { name: "transcripts", q: transcriptsQueue },
  { name: "cleanup", q: cleanupQueue },
  { name: "analytics-rollup", q: analyticsRollupQueue },
  { name: "webhooks-out", q: webhooksOutQueue },
];

async function pollOnce(): Promise<void> {
  await Promise.all(
    queues.map(async ({ name, q }) => {
      try {
        const [waiting, active] = await Promise.all([
          q.getWaitingCount(),
          q.getActiveCount(),
        ]);
        recordBullMQWaiting(name, waiting);
        recordBullMQActive(name, active);
      } catch (err) {
        log.warn({ queue: name, err }, "bullmq_poll_error");
      }
    })
  );
}

async function startPolling(): Promise<void> {
  log.info({ intervalMs: POLL_INTERVAL_MS }, "bullmq_metrics_poll_started");
  await pollOnce();
  setInterval(pollOnce, POLL_INTERVAL_MS);
}

startPolling().catch((err) => {
  log.error({ err }, "bullmq_metrics_poll_fatal");
  process.exit(1);
});
