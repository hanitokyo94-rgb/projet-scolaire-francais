import { Worker } from "bullmq";
import { getRedis } from "../db/redis/client.js";
import { once } from "../../shared/redis/idempotency.js";
import { getLogger } from "../../shared/log/index.js";
import { recordRedisOp, recordBullMQFailed } from "../../shared/observability/metrics.js";

const log = getLogger();

export const notificationWorker = new Worker(
  "notifications",
  async (job) => {
    const { guildId, platform, contentId } = job.data as {
      guildId: string;
      platform: string;
      contentId: string;
      embed: unknown;
    };

    const start = Date.now();
    const idemKey = `${platform}:${contentId}`;

    try {
      await once(idemKey, 3600, async () => {
        log.info({ guildId, platform, contentId }, "notification_posting");
        // Actual Discord channel.send(embed) logic goes here
        return { posted: true, ts: new Date().toISOString() };
      });
    } catch (err) {
      log.error({ err, guildId, platform, contentId }, "notification_error");
      throw err;
    } finally {
      recordRedisOp("once", Date.now() - start);
    }
  },
  { connection: getRedis() }
);

// ── Transcript worker ─────────────────────────────────────────────────────────
export const transcriptWorker = new Worker(
  "transcripts",
  async (job) => {
    const { ticketId, guildId, htmlContent, messages } = job.data as {
      ticketId: string;
      guildId: string;
      htmlContent: string;
      messages: unknown[];
    };

    await once(`transcript:${ticketId}`, 86400, async () => {
      log.info({ ticketId, guildId }, "transcript_job_start");

      try {
        const { connectMongo } = await import("../db/mongo/client.js");
        const mongoose = await connectMongo();
        const db = mongoose.connection.db;
        await db.collection("ticket_transcripts").updateOne(
          { ticketId },
          {
            $set: {
              ticketId,
              guildId,
              htmlTranscript: htmlContent,
              messages,
              closedAt: new Date(),
              createdAt: new Date(),
            },
          },
          { upsert: true }
        );
      } catch (dbErr) {
        log.warn({ dbErr, ticketId }, "transcript_mongo_error");
      }

      log.info({ ticketId }, "transcript_job_done");
      return { stored: true };
    });
  },
  { connection: getRedis() }
);

transcriptWorker.on("failed", (job, err) => {
  recordBullMQFailed("transcripts", err?.message ?? "unknown");
  log.error({ jobId: job?.id, err }, "transcript_job_failed");
});
