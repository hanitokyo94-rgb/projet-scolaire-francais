import { connectMongo, getMongoose } from "../../server/db/mongo/client.js";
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

async function main() {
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
    console.log(`Synced indexes for ${name}`);
  }

  await mongoose.disconnect();
  console.log("All indexes created.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
