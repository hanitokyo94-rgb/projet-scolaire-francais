/**
 * Seed 30 days of realistic usage_events for the preview user so the new
 * /dashboard chart can be visually verified (in-memory preview mongo only).
 * Usage: npx tsx scripts/seed-preview-usage.ts <userId>
 */
import mongoose from "mongoose";

const userId = process.argv[2] || "012ae81b-bc1e-4f58-82d0-2559fb87c221";
const uri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/dorx";

const UsageEventSchema = new mongoose.Schema(
  {
    guildId: { type: String, required: true },
    userId: String,
    type: String,
    timestamp: { type: Date },
  },
  { collection: "usage_events" }
);

async function main() {
  await mongoose.connect(uri);
  const UsageEvent = mongoose.model("usage_events", UsageEventSchema);
  await UsageEvent.deleteMany({ userId });

  const docs: Record<string, unknown>[] = [];
  const now = new Date();
  for (let d = 29; d >= 0; d--) {
    // a believable wave: weekday activity, a spike last week, quiet weekends
    const day = new Date(now);
    day.setUTCDate(day.getUTCDate() - d);
    const dow = day.getUTCDay();
    const base = dow === 5 || dow === 6 ? 2 : 6;
    const wave = Math.round(4 * Math.sin((29 - d) / 3.2) + 3);
    const spike = d >= 8 && d <= 12 ? 9 : 0;
    const count = Math.max(1, base + wave + spike + (d % 3));
    for (let i = 0; i < count; i++) {
      const ts = new Date(day);
      ts.setUTCHours(8 + (i % 14), (i * 17) % 60, 0, 0);
      docs.push({
        guildId: "preview-guild",
        userId,
        type: ["ai_call", "action", "image_gen", "tool"][i % 4],
        timestamp: ts,
      });
    }
  }
  await UsageEvent.insertMany(docs);
  console.log(`seeded ${docs.length} events across 30 days for ${userId}`);
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
