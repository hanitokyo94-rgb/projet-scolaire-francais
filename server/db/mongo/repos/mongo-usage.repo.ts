import mongoose from "mongoose";
import { UsageEventSchema } from "../schemas/index.js";
import type { IUsageRepo } from "../../../../shared/repos/interfaces.js";
import type { GuildId } from "../../../../shared/repos/types.js";

function getUsageEventModel(): any {
  return mongoose.models["usage_events"] ??
    mongoose.model("usage_events", UsageEventSchema);
}

export class MongoUsageRepo implements IUsageRepo {
  async get(guildId: GuildId): Promise<unknown | null> {
    // Return all usage events for the guild (no limit for analytics accuracy)
    const docs = await getUsageEventModel()
      .find({ guildId })
      .sort({ timestamp: -1 })
      .lean();
    return docs.length ? { guildId, events: docs } : null;
  }

  async save(guildId: GuildId, data: unknown): Promise<void> {
    const d = data as Record<string, unknown>;
    await getUsageEventModel().create({
      guildId,
      userId: d.userId,
      type: d.type ?? "ai_call",
      model: d.model,
      inputTokens: d.inputTokens,
      outputTokens: d.outputTokens,
      costMicroCredits: d.costMicroCredits,
      balanceBefore: d.balanceBefore,
      balanceAfter: d.balanceAfter,
      durationMs: d.durationMs,
      success: d.success !== false,
      errorCode: d.errorCode,
      metadata: d.metadata,
      timestamp: d.timestamp ? new Date(d.timestamp as string) : new Date(),
    });
  }

  async getByGuild(guildId: GuildId, limit?: number): Promise<unknown[]> {
    const q = getUsageEventModel().find({ guildId }).sort({ timestamp: -1 });
    if (limit) {
      q.limit(limit);
    }
    return q.lean();
  }

  async getByUser(userId: string, limit?: number): Promise<unknown[]> {
    const q = getUsageEventModel().find({ userId }).sort({ timestamp: -1 });
    if (limit) {
      q.limit(limit);
    }
    return q.lean();
  }
}
