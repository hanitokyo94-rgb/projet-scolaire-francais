import client from "prom-client";
import { getEnv } from "../config/env.js";

const register = new client.Registry();

client.collectDefaultMetrics({ register });

const httpRequestsTotal = new client.Counter({
  name: "http_requests_total",
  help: "Total HTTP requests",
  labelNames: ["route", "method", "status"],
  registers: [register],
});

const httpRequestDuration = new client.Histogram({
  name: "http_request_duration_seconds",
  help: "HTTP request duration in seconds",
  labelNames: ["route", "method"],
  buckets: [0.01, 0.05, 0.1, 0.3, 0.5, 1, 2, 5],
  registers: [register],
});

const dbQueryDuration = new client.Histogram({
  name: "db_query_duration_seconds",
  help: "DB query duration in seconds",
  labelNames: ["store", "operation"],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1],
  registers: [register],
});

const redisOpDuration = new client.Histogram({
  name: "redis_op_duration_seconds",
  help: "Redis operation duration in seconds",
  labelNames: ["op"],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1],
  registers: [register],
});

const mongoOpDuration = new client.Histogram({
  name: "mongo_op_duration_seconds",
  help: "MongoDB operation duration in seconds",
  labelNames: ["collection", "op"],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5],
  registers: [register],
});

export function metricsHandler(_req: any, res: any): void {
  res.set("Content-Type", register.contentType);
  res.end(register.metrics());
}

export function metricsMiddleware(req: any, res: any, next: any): void {
  const start = process.hrtime.bigint();
  const route = req.route?.path ?? req.path;
  const method = req.method;

  res.on("finish", () => {
    const duration = Number(process.hrtime.bigint() - start) / 1e9;
    const status = String(res.statusCode);
    httpRequestsTotal.inc({ route, method, status });
    httpRequestDuration.observe({ route, method }, duration);
  });

  next();
}

export function recordDbQuery(store: string, operation: string, durationMs: number): void {
  dbQueryDuration.observe({ store, operation }, durationMs / 1000);
}

export function recordRedisOp(op: string, durationMs: number): void {
  redisOpDuration.observe({ op }, durationMs / 1000);
}

export function recordMongoOp(collection: string, op: string, durationMs: number): void {
  mongoOpDuration.observe({ collection, op }, durationMs / 1000);
}

// ── BullMQ queue metrics ──────────────────────────────────────────────────────
const bullmqJobsWaiting = new client.Gauge({
  name: "bullmq_jobs_waiting",
  help: "BullMQ jobs waiting in queue",
  labelNames: ["queue"],
  registers: [register],
});

const bullmqJobsActive = new client.Gauge({
  name: "bullmq_jobs_active",
  help: "BullMQ jobs currently active",
  labelNames: ["queue"],
  registers: [register],
});

const bullmqJobsFailedTotal = new client.Counter({
  name: "bullmq_jobs_failed_total",
  help: "Total BullMQ failed jobs",
  labelNames: ["queue", "reason"],
  registers: [register],
});

const discordEventsDuplicateSkipped = new client.Counter({
  name: "discord_events_duplicate_skipped_total",
  help: "Discord events skipped due to duplicate lock",
  registers: [register],
});

export function recordBullMQWaiting(queue: string, count: number): void {
  bullmqJobsWaiting.set({ queue }, count);
}

export function recordBullMQActive(queue: string, count: number): void {
  bullmqJobsActive.set({ queue }, count);
}

export function recordBullMQFailed(queue: string, reason: string): void {
  bullmqJobsFailedTotal.inc({ queue, reason });
}

export function incDiscordDuplicate(): void {
  discordEventsDuplicateSkipped.inc();
}

export { register };
