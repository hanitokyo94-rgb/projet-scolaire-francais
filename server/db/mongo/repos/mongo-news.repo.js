import mongoose from "mongoose";
import { NewsItemSchema, NewsViewSchema } from "../schemas/news.schema.js";
import { getRedis } from "../../redis/client.js";
import { getLogger } from "../../../../shared/log/index.js";
function getNewsItemModel() {
    return (mongoose.models["news_items"] ||
        mongoose.model("news_items", NewsItemSchema));
}
function getNewsViewModel() {
    return (mongoose.models["news_views"] ||
        mongoose.model("news_views", NewsViewSchema));
}
const REDIS_FEED_KEY = "news:feed:active";
const REDIS_FEED_TTL = 60; // 1 minute
const REDIS_SEEN_PREFIX = "news:user_seen:";
const REDIS_SEEN_TTL = 86400; // 24 hours
export class MongoNewsRepo {
    get redis() {
        try {
            return getRedis();
        }
        catch {
            return null;
        }
    }
    async invalidateFeedCache() {
        try {
            const redis = this.redis;
            if (redis) {
                await redis.del(REDIS_FEED_KEY);
            }
        }
        catch (err) {
            getLogger().warn({ err }, "redis_cache_invalidation_failed");
        }
    }
    /**
     * Retrieves active announcements. Cached in Redis for multi-server performance.
     */
    async getActiveNews() {
        const redis = this.redis;
        if (redis) {
            try {
                const cached = await redis.get(REDIS_FEED_KEY);
                if (cached) {
                    return JSON.parse(cached);
                }
            }
            catch (err) {
                getLogger().warn({ err }, "redis_read_feed_failed");
            }
        }
        const now = new Date();
        const items = await getNewsItemModel()
            .find({
            active: true,
            $or: [{ expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: now } }],
        })
            .sort({ createdAt: -1 })
            .lean();
        const result = items.map((doc) => ({
            ...doc,
            id: doc.newsId,
            _id: undefined,
        }));
        if (redis) {
            try {
                await redis.set(REDIS_FEED_KEY, JSON.stringify(result), "EX", REDIS_FEED_TTL);
            }
            catch (err) {
                getLogger().warn({ err }, "redis_write_feed_failed");
            }
        }
        return result;
    }
    /**
     * Returns all news items for admin dashboard (including inactive / expired).
     */
    async getAllForAdmin() {
        const items = await getNewsItemModel().find({}).sort({ createdAt: -1 }).lean();
        return items.map((doc) => ({
            ...doc,
            id: doc.newsId,
            _id: undefined,
        }));
    }
    /**
     * Get single item by newsId.
     */
    async getById(newsId) {
        const doc = await getNewsItemModel().findOne({ newsId }).lean();
        if (!doc)
            return null;
        return {
            ...doc,
            id: doc.newsId,
            _id: undefined,
        };
    }
    /**
     * Create new news item and invalidate global feed cache.
     */
    async create(data) {
        const newsId = data.newsId || `news_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
        const created = await getNewsItemModel().create({
            ...data,
            newsId,
            viewCount: 0,
            createdAt: new Date(),
            updatedAt: new Date(),
        });
        await this.invalidateFeedCache();
        const doc = created.toObject();
        return {
            ...doc,
            id: doc.newsId,
            _id: undefined,
        };
    }
    /**
     * Update news item and invalidate global feed cache.
     */
    async update(newsId, updates) {
        const updated = await getNewsItemModel()
            .findOneAndUpdate({ newsId }, {
            $set: {
                ...updates,
                updatedAt: new Date(),
            },
        }, { new: true })
            .lean();
        if (!updated)
            return null;
        await this.invalidateFeedCache();
        const doc = updated;
        return {
            ...doc,
            id: doc.newsId,
            _id: undefined,
        };
    }
    /**
     * Delete news item and invalidate global feed cache.
     */
    async delete(newsId) {
        const res = await getNewsItemModel().deleteOne({ newsId });
        await getNewsViewModel().deleteMany({ newsId });
        await this.invalidateFeedCache();
        return (res.deletedCount ?? 0) > 0;
    }
    /**
     * Returns a Set of news IDs that this user (or visitor) has viewed.
     * Utilizes Redis SET `news:user_seen:${userId}` with fallback to MongoDB.
     */
    async getUserSeenIds(userId) {
        if (!userId)
            return new Set();
        const redis = this.redis;
        const cacheKey = `${REDIS_SEEN_PREFIX}${userId}`;
        if (redis) {
            try {
                const exists = await redis.exists(cacheKey);
                if (exists) {
                    const members = await redis.smembers(cacheKey);
                    return new Set(members);
                }
            }
            catch (err) {
                getLogger().warn({ err }, "redis_get_seen_failed");
            }
        }
        // Cache miss or Redis unavailable: read from MongoDB
        const views = await getNewsViewModel().find({ userId }).select("newsId").lean();
        const seenIds = new Set(views.map((v) => v.newsId));
        if (redis && seenIds.size > 0) {
            try {
                const pipeline = redis.pipeline();
                pipeline.sadd(cacheKey, ...Array.from(seenIds));
                pipeline.expire(cacheKey, REDIS_SEEN_TTL);
                await pipeline.exec();
            }
            catch (err) {
                getLogger().warn({ err }, "redis_populate_seen_failed");
            }
        }
        return seenIds;
    }
    /**
     * Record a user view event.
     * Sets in Redis Set O(1), upserts in MongoDB, and increments news item view counter.
     */
    async recordView(userId, newsId) {
        if (!userId || !newsId)
            return;
        const redis = this.redis;
        const cacheKey = `${REDIS_SEEN_PREFIX}${userId}`;
        if (redis) {
            try {
                await redis.sadd(cacheKey, newsId);
                await redis.expire(cacheKey, REDIS_SEEN_TTL);
            }
            catch (err) {
                getLogger().warn({ err }, "redis_record_view_failed");
            }
        }
        // Atomic upsert in MongoDB
        try {
            const res = await getNewsViewModel().updateOne({ userId, newsId }, { $setOnInsert: { viewedAt: new Date() } }, { upsert: true });
            // Only increment counter if this was a new insertion
            if (res.upsertedCount && res.upsertedCount > 0) {
                await getNewsItemModel().updateOne({ newsId }, { $inc: { viewCount: 1 } });
            }
        }
        catch (err) {
            getLogger().error({ err, userId, newsId }, "mongo_record_view_failed");
        }
    }
    /**
     * Mark all active announcements as seen for this user.
     */
    async markAllSeen(userId) {
        if (!userId)
            return;
        const activeItems = await this.getActiveNews();
        if (activeItems.length === 0)
            return;
        const newsIds = activeItems.map((item) => item.id || item.newsId);
        const redis = this.redis;
        const cacheKey = `${REDIS_SEEN_PREFIX}${userId}`;
        if (redis && newsIds.length > 0) {
            try {
                await redis.sadd(cacheKey, ...newsIds);
                await redis.expire(cacheKey, REDIS_SEEN_TTL);
            }
            catch (err) {
                getLogger().warn({ err }, "redis_mark_all_seen_failed");
            }
        }
        // Bulk upsert into MongoDB
        const ops = newsIds.map((newsId) => ({
            updateOne: {
                filter: { userId, newsId },
                update: { $setOnInsert: { viewedAt: new Date() } },
                upsert: true,
            },
        }));
        if (ops.length > 0) {
            try {
                const bulkRes = await getNewsViewModel().bulkWrite(ops, { ordered: false });
                if (bulkRes.upsertedCount > 0) {
                    await getNewsItemModel().updateMany({ newsId: { $in: newsIds } }, { $inc: { viewCount: 1 } });
                }
            }
            catch (err) {
                getLogger().error({ err, userId }, "mongo_mark_all_seen_failed");
            }
        }
    }
    /**
     * Get analytics for an announcement (views, unique viewers, viewers list).
     */
    async getAnalytics(newsId) {
        const item = await this.getById(newsId);
        if (!item)
            return null;
        const views = await getNewsViewModel()
            .find({ newsId })
            .sort({ viewedAt: -1 })
            .limit(100)
            .lean();
        const totalViews = await getNewsViewModel().countDocuments({ newsId });
        return {
            id: item.id || item.newsId,
            title: item.title,
            viewCount: Math.max(item.viewCount || 0, totalViews),
            uniqueViewers: totalViews,
            recentViews: views.map((v) => ({
                userId: v.userId,
                viewedAt: v.viewedAt,
            })),
            createdAt: item.createdAt,
        };
    }
}
export const mongoNewsRepo = new MongoNewsRepo();
