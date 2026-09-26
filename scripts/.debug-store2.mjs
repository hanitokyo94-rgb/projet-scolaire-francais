var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// shared/config/env.js
import { z } from "zod";
import dotenv from "dotenv";
function getEnv() {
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
var envSchema, _env;
var init_env = __esm({
  "shared/config/env.js"() {
    dotenv.config({ override: true });
    envSchema = z.object({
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
      PROMETHEUS_PORT: z.string().default("9100")
    });
    _env = null;
  }
});

// shared/log/index.js
import pino from "pino";
function getLogger() {
  if (_logger)
    return _logger;
  const env = getEnv();
  _logger = pino({
    level: env.LOG_LEVEL,
    formatters: {
      level: (label) => ({ level: label })
    },
    base: {
      service: env.SERVICE_NAME,
      instance: env.INSTANCE_ID
    },
    timestamp: pino.stdTimeFunctions.isoTime
  });
  return _logger;
}
var _logger;
var init_log = __esm({
  "shared/log/index.js"() {
    init_env();
    _logger = null;
  }
});

// server/db/postgres/client.js
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
function getPgPool() {
  if (pool)
    return pool;
  const env = getEnv();
  const requiresSsl = env.DATABASE_URL.includes("sslmode=require") || env.DATABASE_URL.includes("ssl=true") || env.DATABASE_URL.includes("neon.tech") || env.DATABASE_URL.includes("supabase.co") || env.DATABASE_URL.includes("aivencloud.com");
  let connectionString = env.DATABASE_URL;
  try {
    const u = new URL(connectionString);
    if (u.searchParams.has("sslmode")) {
      u.searchParams.delete("sslmode");
      connectionString = u.toString();
    }
  } catch {
  }
  pool = new Pool({
    connectionString,
    max: parseInt(env.PG_POOL_SIZE, 10),
    idleTimeoutMillis: 3e4,
    connectionTimeoutMillis: 3e4,
    ssl: requiresSsl ? { rejectUnauthorized: false } : void 0
  });
  pool.on("error", (err) => {
    getLogger().error({ err }, "pg_pool_error");
  });
  return pool;
}
function getDb() {
  if (db)
    return db;
  db = drizzle(getPgPool());
  return db;
}
var pool, db;
var init_client = __esm({
  "server/db/postgres/client.js"() {
    init_env();
    init_log();
    pool = null;
    db = null;
  }
});

// server/db/postgres/schema/domain.js
import { pgTable, text, timestamp, jsonb, uuid, bigint, integer, smallint, boolean, index, primaryKey, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
var levels, setupLevels, tickets, ticketSettings, protection, welcomeSettings, customActions, autoroles, warns, redeemCodes, characterPersonas, cloudJsonDocuments, streamingSubscriptions;
var init_domain = __esm({
  "server/db/postgres/schema/domain.js"() {
    levels = pgTable("levels", {
      guildId: text("guild_id").notNull(),
      userId: text("user_id").notNull(),
      xp: bigint("xp", { mode: "number" }).notNull().default(0),
      level: integer("level").notNull().default(1),
      lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
      textXp: integer("text_xp").default(0),
      textLevel: integer("text_level").default(0),
      voiceXp: integer("voice_xp").default(0),
      voiceLevel: integer("voice_level").default(0),
      reactionXp: integer("reaction_xp").default(0),
      reactionLevel: integer("reaction_level").default(0),
      lastTextMsg: bigint("last_text_msg", { mode: "number" }).default(0),
      lastReaction: bigint("last_reaction", { mode: "number" }).default(0),
      updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow()
    }, (item) => ({
      pk: primaryKey({ columns: [item.guildId, item.userId] }),
      leaderboardIdx: index().on(item.guildId, item.xp)
    }));
    setupLevels = pgTable("setup_levels", {
      guildId: text("guild_id").primaryKey(),
      enabled: boolean("enabled").default(false),
      xpPerMessage: integer("xp_per_message").default(15),
      cooldownSec: integer("cooldown_sec").default(60),
      levelUpChannel: text("level_up_channel"),
      rewardRoles: jsonb("reward_roles").default(sql`'[]'::jsonb`)
    });
    tickets = pgTable("tickets", {
      id: uuid("id").primaryKey().defaultRandom(),
      guildId: text("guild_id").notNull(),
      channelId: text("channel_id").unique(),
      userId: text("user_id").notNull(),
      category: text("category"),
      status: text("status", { enum: ["open", "claimed", "closed"] }).default("open"),
      claimedBy: text("claimed_by"),
      rating: smallint("rating"),
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
      closedAt: timestamp("closed_at", { withTimezone: true }),
      transcriptKey: text("transcript_key")
    }, (item) => ({
      guildStatusIdx: index().on(item.guildId, item.status)
    }));
    ticketSettings = pgTable("ticket_settings", {
      guildId: text("guild_id").primaryKey(),
      panelChannel: text("panel_channel"),
      logChannel: text("log_channel"),
      feedbackChannel: text("feedback_channel"),
      categories: jsonb("categories").default(sql`'[]'::jsonb`),
      supportRoles: text("support_roles").array()
    });
    protection = pgTable("protection", {
      guildId: text("guild_id").primaryKey(),
      config: jsonb("config").notNull().default(sql`'{}'::jsonb`),
      enabled: boolean("enabled").default(true),
      updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow()
    });
    welcomeSettings = pgTable("welcome_settings", {
      guildId: text("guild_id").primaryKey(),
      enabled: boolean("enabled").default(false),
      channel: text("channel"),
      message: text("message"),
      backgroundUrl: text("background_url"),
      config: jsonb("config").default(sql`'{}'::jsonb`)
    });
    customActions = pgTable("custom_actions", {
      id: uuid("id").primaryKey().defaultRandom(),
      guildId: text("guild_id").notNull(),
      name: text("name").notNull(),
      config: jsonb("config").notNull(),
      enabled: boolean("enabled").default(true),
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow()
    }, (item) => ({
      guildIdx: index().on(item.guildId)
    }));
    autoroles = pgTable("autoroles", {
      guildId: text("guild_id").primaryKey(),
      config: jsonb("config").notNull().default(sql`'{}'::jsonb`)
    });
    warns = pgTable("warns", {
      id: uuid("id").primaryKey().defaultRandom(),
      guildId: text("guild_id").notNull(),
      userId: text("user_id").notNull(),
      moderatorId: text("moderator_id").notNull(),
      reason: text("reason"),
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow()
    }, (item) => ({
      userIdx: index().on(item.guildId, item.userId, item.createdAt)
    }));
    redeemCodes = pgTable("redeem_codes", {
      code: text("code").primaryKey(),
      type: text("type").notNull(),
      value: jsonb("value").notNull(),
      maxRedemptions: integer("max_redemptions"),
      redeemedCount: integer("redeemed_count").default(0),
      expiresAt: timestamp("expires_at", { withTimezone: true }),
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow()
    });
    characterPersonas = pgTable("character_personas", {
      id: uuid("id").primaryKey().defaultRandom(),
      guildId: text("guild_id").notNull(),
      name: text("name").notNull(),
      config: jsonb("config").notNull(),
      createdBy: text("created_by"),
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow()
    }, (item) => ({
      guildIdx: index().on(item.guildId)
    }));
    cloudJsonDocuments = pgTable("cloud_json_documents", {
      namespace: text("namespace").notNull(),
      key: text("key").notNull(),
      data: jsonb("data").notNull().default(sql`'{}'::jsonb`),
      updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow()
    }, (item) => ({
      pk: primaryKey({ columns: [item.namespace, item.key] }),
      namespaceIdx: index().on(item.namespace)
    }));
    streamingSubscriptions = pgTable("streaming_subscriptions", {
      id: uuid("id").primaryKey().defaultRandom(),
      guildId: text("guild_id").notNull(),
      platform: text("platform", { enum: ["youtube", "tiktok", "twitch", "kick"] }).notNull(),
      channelExternalId: text("channel_external_id").notNull(),
      channelHandle: text("channel_handle"),
      discordChannelId: text("discord_channel_id").notNull(),
      mentionRoles: text("mention_roles").array(),
      customEmbed: jsonb("custom_embed"),
      active: boolean("active").default(true),
      // Full dashboard entry blob (streamerName, avatar, followerCount, message…)
      // so the UI round-trips losslessly on the cloud backend.
      entry: jsonb("entry"),
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow()
    }, (item) => ({
      uniq: uniqueIndex().on(item.guildId, item.platform, item.channelExternalId)
    }));
  }
});

// server/db/postgres/repos/pg-json-document.repo.js
import { and, eq } from "drizzle-orm";
var PgJsonDocumentRepo, pgJsonDocuments;
var init_pg_json_document_repo = __esm({
  "server/db/postgres/repos/pg-json-document.repo.js"() {
    init_client();
    init_domain();
    PgJsonDocumentRepo = class {
      get db() {
        return getDb();
      }
      async get(namespace, key) {
        const rows = await this.db.select().from(cloudJsonDocuments).where(and(eq(cloudJsonDocuments.namespace, namespace), eq(cloudJsonDocuments.key, key))).limit(1);
        return rows[0]?.data ?? null;
      }
      async getOrDefault(namespace, key, fallback) {
        const value = await this.get(namespace, key);
        return value ?? fallback;
      }
      async getByNamespace(namespace) {
        const rows = await this.db.select().from(cloudJsonDocuments).where(eq(cloudJsonDocuments.namespace, namespace));
        return Object.fromEntries(rows.map((r) => [r.key, r.data]));
      }
      async save(namespace, key, data) {
        await this.db.insert(cloudJsonDocuments).values({ namespace, key, data }).onConflictDoUpdate({
          target: [cloudJsonDocuments.namespace, cloudJsonDocuments.key],
          set: { data, updatedAt: /* @__PURE__ */ new Date() }
        });
      }
      async delete(namespace, key) {
        await this.db.delete(cloudJsonDocuments).where(and(eq(cloudJsonDocuments.namespace, namespace), eq(cloudJsonDocuments.key, key)));
      }
    };
    pgJsonDocuments = new PgJsonDocumentRepo();
  }
});

// server/services/site-content.service.ts
var site_content_service_exports = {};
__export(site_content_service_exports, {
  SiteContentService: () => SiteContentService,
  siteContentService: () => siteContentService
});
import * as fs from "node:fs";
import * as path from "node:path";
function filePath() {
  const dir = process.env.SITE_CONTENT_DIR || path.join(process.cwd(), "server", "data");
  return path.join(dir, "site-content.json");
}
function slugifySlug(input) {
  const base = String(input ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 48);
  return base;
}
async function readStore_() {
  if (memoryCache) return memoryCache;
  try {
    const doc = await pgJsonDocuments.getOrDefault(
      SITE_CONTENT_NS,
      SITE_CONTENT_KEY,
      EMPTY_FILE
    );
    if (Array.isArray(doc?.blogPosts) && doc.blogPosts.length > 0) {
      memoryCache = doc;
      return doc;
    }
  } catch (err) {
    console.warn("[SiteContentService] Failed to load from PostgreSQL, falling back:", err?.message);
  }
  try {
    const raw = fs.readFileSync(filePath(), "utf8");
    const parsed = JSON.parse(raw);
    const result = {
      blogPosts: Array.isArray(parsed.blogPosts) ? parsed.blogPosts : DEFAULT_POSTS,
      docArticles: Array.isArray(parsed.docArticles) ? parsed.docArticles : []
    };
    memoryCache = result;
    pgJsonDocuments.save(SITE_CONTENT_NS, SITE_CONTENT_KEY, result).catch(() => {
    });
    return result;
  } catch {
    memoryCache = { ...EMPTY_FILE };
    return memoryCache;
  }
}
async function writeStore_(data) {
  memoryCache = data;
  try {
    await pgJsonDocuments.save(SITE_CONTENT_NS, SITE_CONTENT_KEY, data);
  } catch (err) {
    console.error("[SiteContentService] Failed to persist to PostgreSQL:", err?.message);
    try {
      const fp = filePath();
      fs.mkdirSync(path.dirname(fp), { recursive: true });
      fs.writeFileSync(fp, JSON.stringify(data, null, 2), "utf8");
    } catch {
    }
  }
}
function queuedWrite(data) {
  writeQueue = writeQueue.then(() => writeStore_(data)).catch(() => {
  });
  return writeQueue;
}
var DEFAULT_POSTS, EMPTY_FILE, SITE_CONTENT_NS, SITE_CONTENT_KEY, memoryCache, writeQueue, SiteContentService, siteContentService;
var init_site_content_service = __esm({
  "server/services/site-content.service.ts"() {
    init_pg_json_document_repo();
    DEFAULT_POSTS = [
      {
        id: "1",
        featured: true,
        title: "\u062F\u0631\u0639 \u062F\u0631\u0648\u0643\u0633: \u0643\u064A\u0641 \u064A\u064F\u0635\u062F\u0651 \u0627\u0644\u0631\u0627\u064A\u062F \u0648\u0627\u0644\u0646\u0648\u0643 \u0642\u0628\u0644 \u0623\u0646 \u064A\u0637\u0631\u0642\u0648\u0627 \u0628\u0627\u0628\u0643",
        excerpt: "\u062D\u0644\u0644\u0646\u0627 \u0645\u0626\u0627\u062A \u0627\u0644\u0647\u062C\u0645\u0627\u062A \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629 \u0639\u0644\u0649 \u0633\u064A\u0631\u0641\u0631\u0627\u062A \u062F\u064A\u0633\u0643\u0648\u0631\u062F \u0644\u0628\u0646\u0627\u0621 \u0637\u0628\u0642\u0629 \u062D\u0645\u0627\u064A\u0629 \u062A\u0633\u062A\u0634\u0639\u0631 \u0627\u0644\u062E\u0637\u0631 \u0642\u0628\u0644 \u0648\u0642\u0648\u0639\u0647. \u0641\u064A \u0647\u0630\u0627 \u0627\u0644\u062A\u0642\u0631\u064A\u0631 \u0646\u0641\u062A\u062D \u0644\u0643 \u0627\u0644\u0635\u0646\u062F\u0648\u0642 \u0627\u0644\u0623\u0633\u0648\u062F: \u0643\u064A\u0641 \u064A\u0639\u0645\u0644 \u0643\u0634\u0641 \u0627\u0644\u0631\u0627\u064A\u062F \u0641\u064A \u0623\u062C\u0632\u0627\u0621 \u0645\u0646 \u0627\u0644\u062B\u0627\u0646\u064A\u0629\u060C \u0648\u0644\u0645\u0627\u0630\u0627 \u0646\u062C\u0645\u0639 \u0628\u064A\u0646 \u0627\u0644\u062A\u0648\u0642\u064A\u0639 \u0627\u0644\u0633\u0644\u0648\u0643\u064A \u0648\u0633\u0631\u0639\u0629 \u0631\u062F\u0651 \u0627\u0644\u0641\u0639\u0644\u060C \u0648\u0645\u0627 \u0627\u0644\u0630\u064A \u064A\u062C\u0628 \u0623\u0646 \u062A\u0641\u0639\u0644\u0647 \u0623\u0646\u062A \u0643\u0645\u0627\u0644\u0643 \u0644\u0644\u0633\u064A\u0631\u0641\u0631 \u0642\u0628\u0644 \u0623\u064A \u0634\u064A\u0621 \u0622\u062E\u0631.",
        date: "\u0661\u0662 \u0634\u0648\u0627\u0644 \u0662\u0660\u0662\u0666",
        read: "\u0668 \u062F\u0642\u0627\u0626\u0642",
        author: "\u0641\u0631\u064A\u0642 \u0627\u0644\u062D\u0645\u0627\u064A\u0629"
      },
      {
        id: "2",
        title: "Lite \u0623\u0645 Ultra\u061F \u0643\u064A\u0641 \u062A\u062E\u062A\u0627\u0631 \u0627\u0644\u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0645\u0646\u0627\u0633\u0628 \u0644\u0633\u064A\u0631\u0641\u0631\u0643",
        excerpt: "\u0623\u0631\u0628\u0639\u0629 \u0646\u0645\u0627\u0630\u062C\u060C \u0623\u0631\u0628\u0639 \u0634\u062E\u0635\u064A\u0627\u062A \u0645\u062E\u062A\u0644\u0641\u0629. \u062F\u0644\u064A\u0644 \u0639\u0645\u0644\u064A \u0642\u0635\u064A\u0631 \u064A\u0634\u0631\u062D \u0645\u062A\u0649 \u062A\u0643\u0641\u064A Lite \u0627\u0644\u0633\u0631\u064A\u0639\u0629\u060C \u0648\u0645\u062A\u0649 \u062A\u0633\u062A\u062D\u0642 Ultra \u0627\u0633\u062A\u0647\u0644\u0627\u0643\u0647\u0627 \u0627\u0644\u0623\u0639\u0644\u0649 \u2014 \u0628\u0645\u0642\u0627\u0631\u0646\u0627\u062A \u0648\u0627\u0642\u0639\u064A\u0629 \u0645\u0646 \u0633\u064A\u0631\u0641\u0631\u0627\u062A \u0641\u0639\u0644\u064A\u0629.",
        date: "\u0664 \u0634\u0648\u0627\u0644 \u0662\u0660\u0662\u0666",
        read: "\u0666 \u062F\u0642\u0627\u0626\u0642",
        author: "\u0644\u064A\u0627\u0646"
      },
      {
        id: "3",
        title: "\u0627\u0642\u062A\u0635\u0627\u062F \u0627\u0644\u0631\u0635\u064A\u062F: \u062E\u0637\u0629 \u0634\u0647\u0631\u064A\u0629 \u0628\u0623\u0642\u0644 \u0627\u0633\u062A\u0647\u0644\u0627\u0643 \u0645\u0645\u0643\u0646",
        excerpt: "\u0627\u0644\u0631\u0635\u064A\u062F \u0627\u0644\u0630\u0643\u064A \u0641\u0646\u064C\u0651 \u0644\u0627 \u0631\u0641\u0627\u0647\u064A\u0629. \u0646\u062C\u0645\u0639 \u0642\u0648\u0627\u0639\u062F \u0627\u0644\u0627\u0633\u062A\u0647\u0644\u0627\u0643 \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629\u060C \u0648\u062D\u064A\u0644 \u0627\u0644\u062A\u0648\u062C\u064A\u0647 \u0627\u0644\u062A\u064A \u062A\u062E\u0641\u0636 \u0627\u0644\u062A\u0643\u0644\u0641\u0629\u060C \u0648\u0643\u064A\u0641 \u062A\u062C\u0639\u0644 \u0643\u0644 \u062F\u0648\u0644\u0627\u0631 \u0645\u0646 \u0631\u0635\u064A\u062F\u0643 \u064A\u0639\u0645\u0644 \u0623\u0636\u0639\u0627\u0641 \u0645\u0627 \u064A\u0639\u0645\u0644\u0647 \u0627\u0644\u0622\u0646.",
        date: "\u0662\u0668 \u0631\u0645\u0636\u0627\u0646 \u0662\u0660\u0662\u0666",
        read: "\u0665 \u062F\u0642\u0627\u0626\u0642",
        author: "\u0639\u0645\u0631"
      },
      {
        id: "4",
        title: "\u062C\u062F\u064A\u062F: \u0644\u0648\u062D\u0629 \u062A\u0630\u0627\u0643\u0631 \u0623\u0633\u0631\u0639 \u0628\u062B\u0644\u0627\u062B\u0629 \u0623\u0636\u0639\u0627\u0641",
        excerpt: "\u0623\u0639\u062F\u0646\u0627 \u0628\u0646\u0627\u0621 \u0644\u0648\u062D\u0629 \u0627\u0644\u062A\u0630\u0627\u0643\u0631 \u0645\u0646 \u0627\u0644\u0635\u0641\u0631: \u0632\u0645\u0646 \u0627\u0633\u062A\u062C\u0627\u0628\u0629 \u0623\u0642\u0644\u060C \u062A\u0646\u0638\u064A\u0645 \u0623\u0630\u0643\u0649 \u0644\u0644\u0623\u0632\u0631\u0627\u0631\u060C \u0648\u062A\u062D\u0643\u0645 \u0623\u062F\u0642 \u0641\u064A \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0627\u062A. \u062C\u0648\u0644\u0629 \u0645\u0635\u0648\u0651\u0631\u0629 \u0641\u064A \u0643\u0644 \u0645\u0627 \u062A\u063A\u064A\u0651\u0631 \u0641\u064A \u0647\u0630\u0627 \u0627\u0644\u0625\u0635\u062F\u0627\u0631.",
        date: "\u0662\u0660 \u0631\u0645\u0636\u0627\u0646 \u0662\u0660\u0662\u0666",
        read: "\u0664 \u062F\u0642\u0627\u0626\u0642",
        author: "\u0641\u0631\u064A\u0642 \u0627\u0644\u0645\u0646\u062A\u062C"
      },
      {
        id: "5",
        title: "\u0623\u0648\u0644 \u0663\u0660 \u062B\u0627\u0646\u064A\u0629: \u0647\u0646\u062F\u0633\u0629 \u0631\u0633\u0627\u0644\u0629 \u0627\u0644\u062A\u0631\u062D\u064A\u0628 \u0627\u0644\u0645\u062B\u0627\u0644\u064A\u0629",
        excerpt: "\u0627\u0644\u0627\u0646\u0637\u0628\u0627\u0639 \u0627\u0644\u0623\u0648\u0644 \u0644\u0627 \u064A\u064F\u0639\u0648\u064E\u0651\u0636. \u0642\u0648\u0627\u0644\u0628 \u062C\u0627\u0647\u0632\u0629\u060C \u0623\u0645\u062B\u0644\u0629 \u0645\u0646 \u0645\u062C\u062A\u0645\u0639\u0627\u062A \u0645\u0632\u062F\u0647\u0631\u0629\u060C \u0648\u0627\u0644\u0623\u062E\u0637\u0627\u0621 \u0627\u0644\u0633\u0628\u0639\u0629 \u0627\u0644\u062A\u064A \u062A\u0637\u0631\u062F \u0627\u0644\u0639\u0636\u0648 \u0627\u0644\u062C\u062F\u064A\u062F \u0642\u0628\u0644 \u0623\u0646 \u064A\u062A\u0643\u0644\u0651\u0645.",
        date: "\u0661\u0662 \u0631\u0645\u0636\u0627\u0646 \u0662\u0660\u0662\u0666",
        read: "\u0667 \u062F\u0642\u0627\u0626\u0642",
        author: "\u0633\u0627\u0631\u0629"
      },
      {
        id: "6",
        title: "\u0645\u0646 \u0627\u0644\u0646\u0634\u0627\u0637 \u0625\u0644\u0649 \u0627\u0644\u0648\u0644\u0627\u0621: \u0646\u0638\u0627\u0645 \u0627\u0644\u0645\u0633\u062A\u0648\u064A\u0627\u062A \u0628\u0639\u064A\u0646\u064D \u0630\u0643\u064A\u0629",
        excerpt: "\u0627\u0644\u0645\u0633\u062A\u0648\u064A\u0627\u062A \u0644\u064A\u0633\u062A \u0623\u0631\u0642\u0627\u0645\u0627\u064B\u061B \u0625\u0646\u0647\u0627 \u0642\u0635\u0629 \u0639\u0636\u0648 \u062F\u0627\u062E\u0644 \u0645\u062C\u062A\u0645\u0639\u0643. \u0643\u064A\u0641 \u062A\u0636\u0628\u0637 \u0627\u0644\u0645\u0643\u0627\u0641\u0622\u062A \u0628\u062D\u064A\u062B \u064A\u0635\u0639\u062F \u0627\u0644\u0646\u0634\u0627\u0637 \u062A\u0644\u0642\u0627\u0626\u064A\u0627\u064B \u0648\u0627\u0644\u0648\u0644\u0627\u0621 \u064A\u062A\u062D\u0648\u0651\u0644 \u0625\u0644\u0649 \u0639\u0627\u062F\u0629 \u064A\u0648\u0645\u064A\u0629.",
        date: "\u0663 \u0631\u0645\u0636\u0627\u0646 \u0662\u0660\u0662\u0666",
        read: "\u0666 \u062F\u0642\u0627\u0626\u0642",
        author: "\u0639\u0645\u0631"
      },
      {
        id: "7",
        title: "\u062E\u0644\u0641 \u0627\u0644\u0643\u0648\u0627\u0644\u064A\u0633: \u0643\u064A\u0641 \u062A\u062F\u0631\u0651\u0628\u0646\u0627 \u0627\u0644\u0648\u0643\u0644\u0627\u0621 \u0639\u0644\u0649 \u0633\u064A\u0631\u0641\u0631\u0643",
        excerpt: "\u0645\u0646 \u062E\u0627\u0645\u0627\u062A \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0625\u0644\u0649 \u062D\u062F\u0648\u062F \u0627\u0644\u0623\u0645\u0627\u0646: \u0631\u062D\u0644\u0629 \u0628\u0646\u0627\u0621 \u0648\u0643\u064A\u0644 \u062F\u0631\u0648\u0643\u0633 \u0627\u0644\u0630\u064A \u064A\u0641\u0647\u0645 \u0633\u064A\u0627\u0642 \u0645\u062C\u062A\u0645\u0639\u0643 \u062F\u0648\u0646 \u0623\u0646 \u064A\u0637\u0627\u0644\u0628\u0647 \u0628\u062E\u0628\u0631\u0629 \u062A\u0642\u0646\u064A\u0629.",
        date: "\u0662\u0665 \u0634\u0639\u0628\u0627\u0646 \u0662\u0660\u0662\u0666",
        read: "\u0669 \u062F\u0642\u0627\u0626\u0642",
        author: "\u0641\u0631\u064A\u0642 \u062F\u0631\u0648\u0643\u0633"
      }
    ];
    EMPTY_FILE = { blogPosts: DEFAULT_POSTS, docArticles: [] };
    SITE_CONTENT_NS = "site_content";
    SITE_CONTENT_KEY = "global";
    memoryCache = null;
    writeQueue = Promise.resolve();
    SiteContentService = class {
      // ── Blog ────────────────────────────────────────────────────────────────
      async listBlogPosts() {
        const store = await readStore_();
        return store.blogPosts;
      }
      async addBlogPost(data) {
        const store = await readStore_();
        const maxId = store.blogPosts.reduce((m, p) => Math.max(m, Number(p.id) || 0), 0);
        let slug = data.slug ? slugifySlug(data.slug) : slugifySlug(data.title);
        if (store.blogPosts.some((p) => p.slug === slug)) slug = `${slug}-${maxId + 1}`;
        const post = {
          id: String(maxId + 1),
          title: String(data.title),
          excerpt: String(data.excerpt ?? ""),
          date: String(data.date ?? (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)),
          read: String(data.read ?? "\u0665 \u062F\u0642\u0627\u0626\u0642"),
          author: String(data.author ?? "\u0641\u0631\u064A\u0642 \u062F\u0631\u0648\u0643\u0633"),
          featured: data.featured === true,
          ...data.image ? { image: String(data.image) } : {},
          ...slug ? { slug } : {},
          ...data.content ? { content: String(data.content) } : {},
          ...data.background ? { background: String(data.background) } : {}
        };
        store.blogPosts.unshift(post);
        await queuedWrite(store);
        return post;
      }
      async updateBlogPost(id, updates) {
        const store = await readStore_();
        const idx = store.blogPosts.findIndex((p) => p.id === id);
        if (idx === -1) throw new Error(`Blog post not found: ${id}`);
        const allowed = ["title", "excerpt", "date", "read", "author", "featured", "image", "slug", "content", "background"];
        for (const k of allowed) {
          if (updates[k] !== void 0) {
            store.blogPosts[idx][k] = updates[k];
          }
        }
        if (updates.slug !== void 0) {
          const nextSlug = slugifySlug(String(updates.slug));
          if (nextSlug) store.blogPosts[idx].slug = nextSlug;
        }
        await queuedWrite(store);
        return store.blogPosts[idx];
      }
      /** Find one post by slug first, then by numeric id. */
      async getBlogPost(key) {
        const k = String(key ?? "").trim();
        if (!k) return void 0;
        const store = await readStore_();
        return store.blogPosts.find((p) => p.slug === k) ?? store.blogPosts.find((p) => p.id === k);
      }
      async deleteBlogPost(id) {
        const store = await readStore_();
        const before = store.blogPosts.length;
        store.blogPosts = store.blogPosts.filter((p) => p.id !== id);
        if (store.blogPosts.length === before) throw new Error(`Blog post not found: ${id}`);
        await queuedWrite(store);
        return { success: true };
      }
      // ── Docs articles ───────────────────────────────────────────────────────
      async listDocArticles() {
        const store = await readStore_();
        return store.docArticles;
      }
      slugify(input) {
        const base = input.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 48);
        return base || `article-${Date.now()}`;
      }
      async addDocArticle(data) {
        const store = await readStore_();
        let slug = data.slug ? this.slugify(data.slug) : this.slugify(data.title);
        if (store.docArticles.some((a) => a.slug === slug)) slug = `${slug}-${Date.now().toString(36)}`;
        const font = data.fontSize && ["sm", "lg", "xl"].includes(String(data.fontSize)) ? String(data.fontSize) : void 0;
        const article = {
          slug,
          title: String(data.title),
          content: String(data.content ?? ""),
          updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
          ...data.image ? { image: String(data.image) } : {},
          ...font ? { fontSize: font } : {}
        };
        store.docArticles.unshift(article);
        await queuedWrite(store);
        return article;
      }
      async updateDocArticle(slug, updates) {
        const store = await readStore_();
        const idx = store.docArticles.findIndex((a) => a.slug === slug);
        if (idx === -1) throw new Error(`Doc article not found: ${slug}`);
        if (updates.title !== void 0) store.docArticles[idx].title = String(updates.title);
        if (updates.content !== void 0) store.docArticles[idx].content = String(updates.content);
        if (updates.image !== void 0) store.docArticles[idx].image = String(updates.image);
        if (updates.fontSize !== void 0) {
          const fs2 = String(updates.fontSize);
          if (["sm", "md", "lg", "xl"].includes(fs2)) {
            if (fs2 === "md") delete store.docArticles[idx].fontSize;
            else store.docArticles[idx].fontSize = fs2;
          }
        }
        store.docArticles[idx].updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        await queuedWrite(store);
        return store.docArticles[idx];
      }
      async deleteDocArticle(slug) {
        const store = await readStore_();
        const before = store.docArticles.length;
        store.docArticles = store.docArticles.filter((a) => a.slug !== slug);
        if (store.docArticles.length === before) throw new Error(`Doc article not found: ${slug}`);
        await queuedWrite(store);
        return { success: true };
      }
    };
    siteContentService = new SiteContentService();
  }
});

// scripts/debug-store2.ts
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "postgresql://seo-test:seo-test@127.0.0.1:1/seo_test";
process.env.SITE_URL = "https://droxbot.online";
process.env.SITE_CONTENT_DIR = "D:/Malek-3mk/proj/dorx/server/data";
var { siteContentService: siteContentService2 } = await Promise.resolve().then(() => (init_site_content_service(), site_content_service_exports));
var posts = await siteContentService2.listBlogPosts();
var docs = await siteContentService2.listDocArticles();
console.log("posts:", posts.length, JSON.stringify(posts.map((p) => p.slug || p.id)));
console.log("docs:", docs.length, JSON.stringify(docs.map((d) => d.slug)));
process.exit(0);
