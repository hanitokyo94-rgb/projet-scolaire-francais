import { Schema } from "mongoose";
export const TicketTranscriptSchema = new Schema({
    ticketId: { type: String, index: true, unique: true },
    guildId: { type: String, index: true },
    htmlTranscript: String,
    s3Key: String,
    messages: [{ type: Schema.Types.Mixed }],
    closedAt: Date,
    createdAt: { type: Date, default: Date.now, index: true },
}, { collection: "ticket_transcripts" });
