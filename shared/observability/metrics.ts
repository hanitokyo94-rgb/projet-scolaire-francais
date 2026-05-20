import client from "prom-client";
import type { Request, Response, NextFunction } from "express";

const register = new client.Registry();

client.collectDefaultMetrics({ register });

// ── HTTP ─────────────────────────────────────────────────────────────────────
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

const httpRateLimitedTotal = new client.Counter({
  name: "http_rate_limited_total",
  help: "Total HTTP requests rejected by rate limiter",
  labelNames: ["endpoint"],
  registers: [register],
});

// ── Database ─────────────────────────────────────────────────────────────────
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

const redisSlowLogEntries = new client.Gauge({
  name: "redis_slow_log_entries",
  help: "Number of entries in Redis SLOWLOG",
  registers: [register],
});

// ── BullMQ ───────────────────────────────────────────────────────────────────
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

// ── Discord ───────────────────────────────────────────────────────────────────
const discordEventsTotal = new client.Counter({
  name: "discord_events_total",
  help: "Total Discord events received",
  labelNames: ["event"],
  registers: [register],
});

const discordEventsDuplicateSkipped = new client.Counter({
  name: "discord_events_duplicate_skipped_total",
  help: "Discord events skipped due to duplicate lock",
  registers: [register],
});

// ── AI ────────────────────────────────────────────────────────────────────────
const aiCallsTotal = new client.Counter({
  name: "ai_calls_total",
  help: "Total AI API calls",
  labelNames: ["model", "status"],
  registers: [register],
});

const aiTokensTotal = new client.Counter({
  name: "ai_tokens_total",
  help: "Total AI tokens consumed",
  labelNames: ["direction"],
  registers: [register],
});

// ── Subscriptions ─────────────────────────────────────────────────────────────
const activeSubscriptions = new client.Gauge({
  name: "active_subscriptions",
  help: "Active subscriptions count by plan",
  labelNames: ["plan"],
  registers: [register],
});

// ── Cache ─────────────────────────────────────────────────────────────────────
const cacheHitsTotal = new client.Counter({
  name: "cache_hits_total",
  help: "Cache hit count by entity type",
  labelNames: ["entity"],
  registers: [register],
});

const cacheMissesTotal = new client.Counter({
  name: "cache_misses_total",
  help: "Cache miss count by entity type",
  labelNames: ["entity"],
  registers: [register],
});

// ── Locks ─────────────────────────────────────────────────────────────────────
const lockAcquiredTotal = new client.Counter({
  name: "lock_acquired_total",
  help: "Successful distributed lock acquisitions",
  labelNames: ["key_prefix"],
  registers: [register],
});

const lockContentionTotal = new client.Counter({
  name: "lock_contention_total",
  help: "Failed distributed lock acquisitions (contention)",
  labelNames: ["key_prefix"],
  registers: [register],
});

// ── Storage ───────────────────────────────────────────────────────────────────
const s3BucketSizeBytes = new client.Gauge({
  name: "s3_bucket_size_bytes",
  help: "Total S3 bucket size in bytes",
  labelNames: ["bucket"],
  registers: [register],
});

// ── Cost ──────────────────────────────────────────────────────────────────────
const costAiTokens30d = new client.Gauge({
  name: "cost_ai_tokens_30d",
  help: "AI token cost over last 30 days (micro-credits)",
  registers: [register],
});

const costStorageBytes = new client.Gauge({
  name: "cost_storage_bytes",
  help: "Total storage bytes across all buckets",
  registers: [register],
});

// ── Exports: HTTP middleware ──────────────────────────────────────────────────
export function metricsHandler(_req: Request, res: Response): void {
  register
    .metrics()
    .then((metrics) => {
      res.set("Content-Type", register.contentType);
      res.end(metrics);
    })
    .catch((err: unknown) => {
      res.status(500).end(String(err));
    });
}

export function metricsMiddleware(req: Request, res: Response, next: NextFunction): void {
  const start = process.hrtime.bigint();
  const route = (req.route?.path as string | undefined) ?? req.path;
  const method = req.method;

  res.on("finish", () => {
    const duration = Number(process.hrtime.bigint() - start) / 1e9;
    const status = String(res.statusCode);
    httpRequestsTotal.inc({ route, method, status });
    httpRequestDuration.observe({ route, method }, duration);
  });

  next();
}

// ── Exports: record helpers ───────────────────────────────────────────────────
export function recordDbQuery(store: string, operation: string, durationMs: number): void {
  dbQueryDuration.observe({ store, operation }, durationMs / 1000);
}

export function recordRedisOp(op: string, durationMs: number): void {
  redisOpDuration.observe({ op }, durationMs / 1000);
}

export function recordMongoOp(collection: string, op: string, durationMs: number): void {
  mongoOpDuration.observe({ collection, op }, durationMs / 1000);
}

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

export function incDiscordEvent(event: string): void {
  discordEventsTotal.inc({ event });
}

export function incAiCall(model: string, status: "success" | "error" | "timeout"): void {
  aiCallsTotal.inc({ model, status });
}

export function incAiTokens(direction: "input" | "output", count: number): void {
  aiTokensTotal.inc({ direction }, count);
}

export function setActiveSubscriptions(plan: string, count: number): void {
  activeSubscriptions.set({ plan }, count);
}

export function incCacheHit(entity: string): void {
  cacheHitsTotal.inc({ entity });
}

export function incCacheMiss(entity: string): void {
  cacheMissesTotal.inc({ entity });
}

export function incLockAcquired(keyPrefix: string): void {
  lockAcquiredTotal.inc({ key_prefix: keyPrefix });
}

export function incLockContention(keyPrefix: string): void {
  lockContentionTotal.inc({ key_prefix: keyPrefix });
}

export function incRateLimited(endpoint: string): void {
  httpRateLimitedTotal.inc({ endpoint });
}

export function setS3BucketSize(bucket: string, bytes: number): void {
  s3BucketSizeBytes.set({ bucket }, bytes);
}

export function setRedisSlowLogEntries(count: number): void {
  redisSlowLogEntries.set(count);
}

export function setCostMetrics(aiTokens30d: number, storageBytes: number): void {
  costAiTokens30d.set(aiTokens30d);
  costStorageBytes.set(storageBytes);
}

export { register };
