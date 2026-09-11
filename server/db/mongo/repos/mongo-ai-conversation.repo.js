import mongoose from "mongoose";
import { AIConversationSchema, AIMessageBucketSchema, } from "../schemas/index.js";
function getAIConversationModel() {
    return mongoose.models["ai_conversations"] ??
        mongoose.model("ai_conversations", AIConversationSchema);
}
function getAIMessageBucketModel() {
    return mongoose.models["ai_messages"] ??
        mongoose.model("ai_messages", AIMessageBucketSchema);
}
export class MongoAIConversationRepo {
    async getById(id) {
        return getAIConversationModel().findById(id).lean();
    }
    async getByGuildUser(guildId, userId) {
        return getAIConversationModel()
            .find({ guildId, userId })
            .sort({ lastMessageAt: -1 })
            .lean();
    }
    async save(id, conv) {
        const c = conv;
        await getAIConversationModel().findByIdAndUpdate(id, { $set: { ...c, _id: id } }, { upsert: true, new: true });
    }
    async delete(id) {
        await getAIConversationModel().findByIdAndDelete(id);
        await getAIMessageBucketModel().deleteMany({ conversationId: id });
    }
    async getMessages(conversationId) {
        const buckets = await getAIMessageBucketModel()
            .find({ conversationId })
            .sort({ bucketIndex: 1 })
            .lean();
        return buckets.reduce((acc, b) => acc.concat(b.messages || []), []);
    }
    async addMessage(conversationId, message) {
        const latestBucket = await getAIMessageBucketModel()
            .findOne({ conversationId })
            .sort({ bucketIndex: -1 });
        const msg = message;
        if (!msg.createdAt)
            msg.createdAt = new Date();
        if (!latestBucket) {
            await getAIMessageBucketModel().create({
                _id: `${conversationId}:0`,
                conversationId,
                bucketIndex: 0,
                messages: [msg],
                count: 1,
                startAt: msg.createdAt,
                endAt: msg.createdAt,
            });
        }
        else if (latestBucket.count < 100) {
            await getAIMessageBucketModel().findByIdAndUpdate(latestBucket._id, {
                $push: { messages: msg },
                $inc: { count: 1 },
                $set: { endAt: msg.createdAt },
            });
        }
        else {
            const nextIndex = latestBucket.bucketIndex + 1;
            await getAIMessageBucketModel().create({
                _id: `${conversationId}:${nextIndex}`,
                conversationId,
                bucketIndex: nextIndex,
                messages: [msg],
                count: 1,
                startAt: msg.createdAt,
                endAt: msg.createdAt,
            });
        }
    }
}
