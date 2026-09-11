import { Schema } from "mongoose";
// Billing/credit notifications sent to guilds — tracked to prevent duplicate sends.
// (distinct from notification-history.schema.ts which is for social-media alerts)
export const BillingNotificationSchema = new Schema({
    guildId: { type: String, index: true, required: true },
    type: {
        type: String,
        enum: [
            "low_balance",
            "empty_balance",
            "sub_expiring",
            "topup_success",
            "redeem_success",
            "discount_success",
            "transfer_complete",
            "data_deleted",
        ],
        required: true,
    },
    sentAt: { type: Date, default: Date.now, index: true },
    metadata: Schema.Types.Mixed,
}, { collection: "billing_notifications" });
BillingNotificationSchema.index({ guildId: 1, type: 1, sentAt: -1 });
