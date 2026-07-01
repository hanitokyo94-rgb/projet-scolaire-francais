import mongoose from "mongoose";
import { TempVoiceConfigSchema } from "../schemas/index.js";
import type { ITempVoiceConfigRepo } from "../../../../shared/repos/interfaces.js";
import type { GuildId } from "../../../../shared/repos/types.js";

function getModel(): any {
  return mongoose.models["temp_voice_config"] ??
    mongoose.model("temp_voice_config", TempVoiceConfigSchema);
}

export class MongoTempVoiceConfigRepo implements ITempVoiceConfigRepo {
  async getAll(): Promise<Record<GuildId, unknown>> {
    const docs = await getModel().find({}).lean();
    const out: Record<string, unknown> = {};
    for (const d of docs as Array<Record<string, unknown>>) {
      out[d.guildId as string] = d.config ?? null;
    }
    return out;
  }

  async getByGuildId(guildId: GuildId): Promise<unknown | null> {
    const doc = await getModel().findOne({ guildId }).lean();
    return (doc as Record<string, unknown> | null)?.config ?? null;
  }

  async save(guildId: GuildId, config: unknown): Promise<void> {
    await getModel().findOneAndUpdate(
      { guildId },
      { $set: { config, updatedAt: new Date() } },
      { upsert: true }
    );
  }

  async delete(guildId: GuildId): Promise<void> {
    await getModel().deleteOne({ guildId });
  }
}
