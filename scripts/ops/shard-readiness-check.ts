import { connectMongo } from "../../server/db/mongo/client.js";
import { getLogger } from "../../shared/log/index.js";

const HOTSPOT_THRESHOLD = 0.2; // 20% of total docs = hotspot warning

interface GuildCount {
  _id: string;
  count: number;
}

interface DateRange {
  _id: null;
  minDate: Date;
  maxDate: Date;
}

async function checkConversations(
  db: ReturnType<typeof connectMongo> extends Promise<infer T> ? T : never,
  log: ReturnType<typeof getLogger>
): Promise<void> {
  const total = await db.connection.db
    .collection("ai_conversations")
    .countDocuments();
  log.info({ total }, "ai_conversations_total");

  const topGuilds = (await db.connection.db
    .collection("ai_conversations")
    .aggregate([
      { $group: { _id: "$guildId", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ])
    .toArray()) as GuildCount[];

  for (const g of topGuilds) {
    const pct = total > 0 ? g.count / total : 0;
    const hotspot = pct > HOTSPOT_THRESHOLD;
    log.info(
      {
        guildId: g._id,
        count: g.count,
        pct: `${(pct * 100).toFixed(1)}%`,
        hotspot,
      },
      hotspot ? "HOTSPOT_WARNING" : "ai_conversations_guild"
    );
  }
}

async function checkUsageEvents(
  db: ReturnType<typeof connectMongo> extends Promise<infer T> ? T : never,
  log: ReturnType<typeof getLogger>
): Promise<void> {
  const range = (await db.connection.db
    .collection("usage_events")
    .aggregate([
      {
        $group: {
          _id: null,
          minDate: { $min: "$timestamp" },
          maxDate: { $max: "$timestamp" },
        },
      },
    ])
    .toArray()) as DateRange[];

  if (range.length === 0) {
    log.info("usage_events_empty");
    return;
  }

  const { minDate, maxDate } = range[0];
  const spanDays =
    minDate && maxDate
      ? Math.round((maxDate.getTime() - minDate.getTime()) / 86400000)
      : 0;
  log.info({ minDate, maxDate, spanDays }, "usage_events_date_range");
}

async function main(): Promise<void> {
  const log = getLogger();
  log.info("Starting shard readiness check");

  try {
    const mongoose = await connectMongo();
    await checkConversations(mongoose, log);
    await checkUsageEvents(mongoose, log);
    log.info("Shard readiness check complete");
    process.exit(0);
  } catch (err: unknown) {
    log.error({ err }, "shard_check_failed");
    process.exit(1);
  }
}

main();
