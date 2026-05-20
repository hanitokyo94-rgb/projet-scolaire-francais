import { Schema } from "mongoose";

export const JobPayloadSchema = new Schema({
  jobId: { type: String, index: true, unique: true },
  queue: String,
  payload: Schema.Types.Mixed,
  createdAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, index: true },
}, { collection: "job_payloads" });

JobPayloadSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
