import mongoose from "mongoose";
import { getEnv } from "../../../shared/config/env.js";
import { getLogger } from "../../../shared/log/index.js";
let connected = false;
let listenersSetup = false;
function setupConnectionListeners() {
    if (listenersSetup)
        return;
    const logger = getLogger();
    mongoose.connection.on("connected", () => {
        connected = true;
        logger.info("mongo_connection_established");
    });
    mongoose.connection.on("error", (err) => {
        logger.error({ err }, "mongo_connection_error");
    });
    mongoose.connection.on("disconnected", () => {
        connected = false;
        logger.warn("mongo_connection_disconnected");
    });
    mongoose.connection.on("reconnected", () => {
        connected = true;
        logger.info("mongo_connection_reconnected");
    });
    listenersSetup = true;
}
export async function connectMongo() {
    setupConnectionListeners();
    if (mongoose.connection.readyState === 1) {
        connected = true;
        return mongoose;
    }
    const env = getEnv();
    const maxRetries = 5;
    const initialDelayMs = 2000;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            getLogger().info({ attempt, maxRetries }, "mongo_connecting");
            await mongoose.connect(env.MONGO_URI, {
                dbName: env.MONGO_DB,
                maxPoolSize: 100,
                minPoolSize: 5,
                serverSelectionTimeoutMS: 30000, // Increased to 30s for more stability
                socketTimeoutMS: 45000,
                writeConcern: { w: "majority" },
                readPreference: "secondaryPreferred",
            });
            connected = true;
            getLogger().info("mongo_connected");
            return mongoose;
        }
        catch (err) {
            connected = false;
            getLogger().warn({ err, attempt, maxRetries }, "mongo_connection_attempt_failed");
            if (attempt === maxRetries) {
                getLogger().error({ err }, "mongo_connection_failed_all_attempts");
                throw err;
            }
            const delay = initialDelayMs * Math.pow(2, attempt - 1);
            getLogger().info({ nextRetryInMs: delay }, "mongo_connection_retry_scheduled");
            await new Promise((resolve) => setTimeout(resolve, delay));
        }
    }
    throw new Error("Failed to connect to MongoDB after all retries");
}
export async function disconnectMongo() {
    if (connected || mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
        connected = false;
        getLogger().info("mongo_disconnected");
    }
}
export function getMongoose() {
    return mongoose;
}
