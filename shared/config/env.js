import { z } from "zod";
import dotenv from "dotenv";
dotenv.config({ override: true });
const envSchema = z.object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    SERVICE_NAME: z.string().default("dorx-api"),
    INSTANCE_ID: z.string().default(() => crypto.randomUUID()),
    REGION: z.string().default("default"),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
    PORT: z.string().default("1096"),
    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    DATABASE_REPLICA_URL: z.string().optional(),
    PG_POOL_SIZE: z.string().default("20"),
    MONGO_URI: z.string().min(1, "MONGO_URI is required"),
    MONGO_DB: z.string().default("dorx"),
    REDIS_URL: z.string().optional(),
    REDIS_SENTINELS: z.string().optional(),
    REDIS_MASTER_NAME: z.string().default("dorx-master"),
    REDIS_PASSWORD: z.string().optional(),
    REDIS_TLS: z.string().optional(),
    REDIS_REJECT_UNAUTHORIZED: z.string().optional(),
    BULL_REDIS_URL: z.string().optional(),
    DISCORD_BOT_TOKEN: z.string().min(1, "DISCORD_BOT_TOKEN is required"),
    DISCORD_CLIENT_ID: z.string().min(1, "DISCORD_CLIENT_ID is required"),
    DISCORD_CLIENT_SECRET: z.string().min(1, "DISCORD_CLIENT_SECRET is required"),
    OPENROUTER_API_KEY: z.string().optional(),
    KTAI_API_KEY: z.string().optional(),
    AI_API_KEY: z.string().optional(),
    AI_BASE_URL: z.string().default("https://api.ktai.io/v1"),
    AI_MODEL: z.string().default("gpt-5.4-nano"),
    ENCRYPTION_KEY: z.string().min(1, "ENCRYPTION_KEY is required"),
    JWT_SIGNING_KEY: z.string().min(1, "JWT_SIGNING_KEY is required"),
    RESPONSE_ENCRYPTION_KEY: z.string().optional(),
    S3_ENDPOINT: z.string().optional(),
    S3_BUCKET: z.string().optional(),
    S3_ACCESS_KEY: z.string().optional(),
    S3_SECRET_KEY: z.string().optional(),
    SENTRY_DSN: z.string().optional(),
    OTEL_EXPORTER_OTLP_ENDPOINT: z.string().optional(),
    PROMETHEUS_PORT: z.string().default("9100"),
});
let _env = null;
export function getEnv() {
    if (_env)
        return _env;
    const parsed = envSchema.safeParse(process.env);
    if (!parsed.success) {
        const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
        throw new Error(`Environment validation failed: ${issues}`);
    }
    _env = parsed.data;
    return _env;
}
export function resetEnv() {
    _env = null;
}
