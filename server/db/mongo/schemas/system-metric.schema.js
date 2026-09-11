import { Schema } from "mongoose";
export const SystemMetricSchema = new Schema({
    instanceId: { type: String, index: true },
    service: String,
    cpuPercent: Number,
    memoryMb: Number,
    eventLoopLagMs: Number,
    uptimeSec: Number,
    timestamp: { type: Date, default: Date.now, index: true },
}, { collection: "system_metrics" });
