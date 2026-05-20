import { Worker } from "bullmq";
import { getQueueRedis } from "../db/redis/queue-client.js";
import { once } from "../../shared/redis/idempotency.js";
import { getLogger } from "../../shared/log/index.js";
import { recordRedisOp } from "../../shared/observability/metrics.js";

const log = getLogger();

export const notificationWorker = new Worker(
  "notifications",
  async (job) => {
    const { guildId, platform, contentId, embed } = job.data as {
      guildId: string;
      platform: string;
      contentId: string;
      embed: unknown;
    };

    const start = Date.now();
    const idemKey = `${platform}:${contentId}`;

    try {
      await once(
        idemKey,
        3600,
        async () => {
          log.info({ guildId, platform, contentId }, "notification_posting");
          // Actual posting logic would go here (Discord channel.send)
          return { posted: true, ts: new Date().toISOString() };
        }
      );
    } catch (err) {
      log.error({ err, guildId, platform, contentId }, "notification_error");
      throw err;
    } finally {
      recordRedisOp("once", Date.now() - start);
    }
  },
  { connection: getQueueRedis() }
);
