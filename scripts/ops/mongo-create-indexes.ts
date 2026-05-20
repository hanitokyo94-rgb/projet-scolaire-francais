// Phase 10.3: MongoDB Performance Indexes
import { connectMongo, getMongoose } from "../../server/db/mongo/client.js";
import { getLogger } from "../../shared/log/index.js";
import {
  AIConversationSchema,
  AIMessageBucketSchema,
  UsageEventSchema,
  AuditLogSchema,
  NotificationHistorySchema,
  TicketTranscriptSchema,
  CharacterChatSchema,
  OwnerDMHistorySchema,
  ServerMemorySchema,
  AnalyticsDailySchema,
  ModerationWarnSchema,
  ImageGenerationHistorySchema,
  JobPayloadSchema,
  WebhookEventRawSchema,
  SystemMetricSchema,
} from "../../server/db/mongo/schemas/index.js";

async function main(): Promise<void> {
  const log = getLogger();
  await connectMongo();
  const mongoose = getMongoose();

  const models = [
    { name: "ai_conversations", schema: AIConversationSchema },
    { name: "ai_messages", schema: AIMessageBucketSchema },
    { name: "usage_events", schema: UsageEventSchema },
    { name: "audit_logs", schema: AuditLogSchema },
    { name: "notification_history", schema: NotificationHistorySchema },
    { name: "ticket_transcripts", schema: TicketTranscriptSchema },
    { name: "character_chats", schema: CharacterChatSchema },
    { name: "owner_dm_history", schema: OwnerDMHistorySchema },
    { name: "server_memory", schema: ServerMemorySchema },
    { name: "analytics_daily", schema: AnalyticsDailySchema },
    { name: "moderation_warns", schema: ModerationWarnSchema },
    { name: "image_generation_history", schema: ImageGenerationHistorySchema },
    { name: "job_payloads", schema: JobPayloadSchema },
    { name: "webhook_events_raw", schema: WebhookEventRawSchema },
    { name: "system_metrics", schema: SystemMetricSchema },
  ];

  for (const { name, schema } of models) {
    const Model = mongoose.model(name, schema);
    await Model.syncIndexes();
    log.info({ collection: name }, "indexes_synced");
  }

  // Phase 10.3: extra performance indexes not in schemas
  const db = mongoose.connection.db;
  await db.collection("audit_logs").createIndex(
    { guildId: 1, timestamp: -1 },
    { background: true, name: "idx_audit_guild_ts" }
  );
  log.info("extra_audit_logs_index_created");

  await mongoose.disconnect();
  log.info("all_indexes_created");
}

main().catch((err: unknown) => {
  getLogger().error({ err }, "mongo_index_creation_failed");
  process.exit(1);
});
