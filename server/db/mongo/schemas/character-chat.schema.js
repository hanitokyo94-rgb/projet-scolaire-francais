import { Schema } from "mongoose";
export const CharacterChatSchema = new Schema({
    guildId: { type: String, index: true, required: true },
    characterId: { type: String, index: true, required: true },
    userId: { type: String, index: true, required: true },
    messages: [{
            role: String,
            content: String,
            createdAt: Date,
        }],
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
}, { collection: "character_chats" });
CharacterChatSchema.index({ guildId: 1, characterId: 1, userId: 1 });
