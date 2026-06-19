import mongoose from "mongoose";
import { ServerMemorySchema } from "../schemas/index.js";
import type { IServerMemoryRepo } from "../../../../shared/repos/interfaces.js";
import type { GuildId } from "../../../../shared/repos/types.js";

function getServerMemoryModel(): any {
  return mongoose.models["server_memory"] ??
    mongoose.model("server_memory", ServerMemorySchema);
}

export class MongoServerMemoryRepo implements IServerMemoryRepo {
  async get(guildId: GuildId, key: string): Promise<unknown | null> {
    const doc = await getServerMemoryModel().findOne({ guildId, key }).lean();
    return (doc as Record<string, unknown> | null)?.data ?? null;
  }

  async save(guildId: GuildId, key: string, data: unknown): Promise<void> {
    await getServerMemoryModel().findOneAndUpdate(
      { guildId, key },
      { $set: { data, updatedAt: new Date() } },
      { upsert: true }
    );
  }

  async delete(guildId: GuildId, key: string): Promise<void> {
    await getServerMemoryModel().deleteOne({ guildId, key });
  }
}
