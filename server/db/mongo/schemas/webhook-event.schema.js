import { Schema } from "mongoose";
export const WebhookEventRawSchema = new Schema({
    source: String,
    eventId: { type: String, index: true },
    payload: Schema.Types.Mixed,
    receivedAt: { type: Date, default: Date.now, index: true },
    processed: { type: Boolean, default: false },
}, { collection: "webhook_events_raw" });
