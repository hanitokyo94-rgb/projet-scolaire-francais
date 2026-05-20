import mongoose from "mongoose";
import { getEnv } from "../../../shared/config/env.js";
import { getLogger } from "../../../shared/log/index.js";

let connected = false;

export async function connectMongo(): Promise<typeof mongoose> {
  if (connected && mongoose.connection.readyState === 1) {
    return mongoose;
  }
  const env = getEnv();
  await mongoose.connect(env.MONGO_URI, {
    dbName: env.MONGO_DB,
    maxPoolSize: 100,
    minPoolSize: 5,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
    writeConcern: { w: "majority" },
    readPreference: "secondaryPreferred",
  });
  connected = true;
  getLogger().info("mongo_connected");
  return mongoose;
}

export async function disconnectMongo(): Promise<void> {
  if (connected) {
    await mongoose.disconnect();
    connected = false;
    getLogger().info("mongo_disconnected");
  }
}

export function getMongoose(): typeof mongoose {
  return mongoose;
}
