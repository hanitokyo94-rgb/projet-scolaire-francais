import { getRedis } from "../../server/db/redis/client.js";
import { getLogger } from "../log/index.js";
export const Channels = {
    CACHE_INVALIDATE: "cache:invalidate",
    BOT_COMMAND: "bot:command",
    GUILD_UPDATED: "guild:updated",
    SUBSCRIPTION_CHANGED: "subscription:changed",
    SYSTEM_ANNOUNCE: "system:announce",
};
let subscriber = null;
function getSubscriber() {
    if (subscriber)
        return subscriber;
    subscriber = getRedis().duplicate();
    return subscriber;
}
export async function publish(channel, payload) {
    try {
        await getRedis().publish(channel, JSON.stringify(payload));
    }
    catch (err) {
        getLogger().warn({ err, channel }, "pubsub_publish_error");
    }
}
export function subscribe(channel, handler) {
    const sub = getSubscriber();
    sub.subscribe(channel, (err) => {
        if (err)
            getLogger().error({ err, channel }, "pubsub_subscribe_error");
    });
    sub.on("message", (ch, msg) => {
        if (ch === channel) {
            try {
                handler(JSON.parse(msg));
            }
            catch (err) {
                getLogger().warn({ err, channel }, "pubsub_parse_error");
            }
        }
    });
}
