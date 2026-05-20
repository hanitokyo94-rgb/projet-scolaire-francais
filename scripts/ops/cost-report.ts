import { connectMongo } from "../../server/db/mongo/client.js";
import { getLogger } from "../../shared/log/index.js";
import { setCostMetrics, setS3BucketSize } from "../../shared/observability/metrics.js";

interface CostRow {
  guildId: string;
  plan: string;
  aiCostMicroCredits: number;
}

interface GuildCostAgg {
  _id: { guildId: string; plan: string };
  totalCost: number;
}

async function getAiCosts(
  mongoose: Awaited<ReturnType<typeof connectMongo>>
): Promise<CostRow[]> {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const results = (await mongoose.connection.db
    .collection("usage_events")
    .aggregate([
      { $match: { timestamp: { $gte: thirtyDaysAgo }, type: "ai_call" } },
      {
        $group: {
          _id: { guildId: "$guildId", plan: "$plan" },
          totalCost: { $sum: "$costMicroCredits" },
        },
      },
      { $sort: { totalCost: -1 } },
      { $limit: 100 },
    ])
    .toArray()) as GuildCostAgg[];

  return results.map((r) => ({
    guildId: r._id.guildId,
    plan: r._id.plan ?? "free",
    aiCostMicroCredits: r.totalCost,
  }));
}

async function getS3TotalBytes(): Promise<number> {
  try {
    const { S3Client, ListObjectsV2Command } = await import("@aws-sdk/client-s3");
    const s3 = new S3Client({
      region: process.env.S3_REGION ?? "us-east-1",
      endpoint: process.env.S3_ENDPOINT,
    });
    const buckets = [
      process.env.S3_BUCKET ?? "dorx-uploads",
      process.env.S3_BACKUP_BUCKET ?? "dorx-backups",
      process.env.S3_TRANSCRIPTS_BUCKET ?? "dorx-transcripts",
    ];
    let total = 0;
    for (const bucket of buckets) {
      let token: string | undefined;
      do {
        const cmd = new ListObjectsV2Command({
          Bucket: bucket,
          ContinuationToken: token,
        });
        const resp = await s3.send(cmd);
        for (const obj of resp.Contents ?? []) {
          total += obj.Size ?? 0;
        }
        token = resp.NextContinuationToken;
        setS3BucketSize(bucket, total);
      } while (token);
    }
    return total;
  } catch {
    return 0;
  }
}

async function main(): Promise<void> {
  const log = getLogger();
  log.info("Starting cost report");

  const mongoose = await connectMongo();
  const rows = await getAiCosts(mongoose);
  const storageBytes = await getS3TotalBytes();

  const totalAi = rows.reduce((s, r) => s + r.aiCostMicroCredits, 0);
  const storageMb = Math.round(storageBytes / 1024 / 1024);

  setCostMetrics(totalAi, storageBytes);

  log.info(
    { totalAiMicroCredits: totalAi, storageMb, guildCount: rows.length },
    "cost_report_summary"
  );

  for (const row of rows.slice(0, 20)) {
    log.info(row, "cost_report_row");
  }

  process.exit(0);
}

main().catch((err: unknown) => {
  getLogger().error({ err }, "cost_report_failed");
  process.exit(1);
});
