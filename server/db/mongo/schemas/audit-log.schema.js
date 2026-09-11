import { Schema } from "mongoose";
export const AuditLogSchema = new Schema({
    guildId: { type: String, index: true },
    actorType: { type: String, enum: ["user", "bot", "system", "ai"] },
    actorId: String,
    actorUsername: String,
    actorAvatar: String,
    action: { type: String, index: true },
    targetType: String,
    targetId: String,
    before: Schema.Types.Mixed,
    after: Schema.Types.Mixed,
    ip: String,
    userAgent: String,
    success: Boolean,
    timestamp: { type: Date, default: Date.now },
}, { collection: "audit_logs" });
AuditLogSchema.index({ timestamp: 1 }, { expireAfterSeconds: 90 * 24 * 3600 });
