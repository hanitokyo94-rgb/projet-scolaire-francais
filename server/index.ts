// ── Load .env FIRST — before any other import that reads env vars ──────
import dotenv from "dotenv";
dotenv.config({ override: true });

// ── OTel tracing MUST be first ──────────────────────────────────────────
import { initTracing } from "../shared/observability/tracing.js";
initTracing().catch(() => { /* graceful no-op */ });

// SECURITY: TLS verification may only be disabled in development with an
// explicit opt-in (self-signed internal services). The previous OR-conditions
// (PORT=1096 / localhost redirect URI) silently disabled certificate validation
// for ALL outbound HTTPS (Discord, PayPal, AI providers) in production defaults,
// enabling MITM on the payment/session path. Use NODE_EXTRA_CA_CERTS for dev CAs.
if (
  process.env.NODE_ENV !== "production" &&
  process.env.ALLOW_INSECURE_TLS === "1"
) {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
  console.warn("[security] TLS certificate verification DISABLED (ALLOW_INSECURE_TLS=1, dev only)");
}

import path from "path";
import fs from "fs";
import { execSync, spawnSync } from "child_process";
import express, { type Request, Response, NextFunction, type ErrorRequestHandler } from "express";
import { registerRoutes } from "./routes.js";
import { serveStatic } from "./static.js";
import { registerSeo } from "./seo/seo-index.js";
import { createServer } from "http";
import { getRedis } from "./db/redis/client.js";
import { getPgPool } from "./db/postgres/client.js";
import { connectMongo } from "./db/mongo/client.js";
import { metricsHandler, metricsMiddleware } from "../shared/observability/metrics.js";
import { getLogger } from "../shared/log/index.js";
import { maintenanceMiddleware } from "./middleware/maintenance.js";
import { correlationMiddleware } from "./middleware/correlation.js";
import { errorHandler } from "./middleware/error-handler.js";

// ── Auto-setup Nginx for *.droxbot.online ─────────────────────────────────────
function setupNginx() {
  try {
    const configPath = path.join(process.cwd(), "codexagent.json");
    if (!fs.existsSync(configPath)) return;
    const cfg = JSON.parse(fs.readFileSync(configPath, "utf-8"));
    const domain: string = cfg.customDomain || "droxbot.online";
    if (!domain) return;

    const appPort = parseInt(process.env.PORT || "1096", 10);
    const nginxAvailable = spawnSync("which", ["nginx"]).status === 0;
    if (!nginxAvailable) {
      getLogger().info("nginx_not_installed");
      return;
    }

    const nginxConfDir = fs.existsSync("/etc/nginx/sites-available")
      ? "/etc/nginx/sites-available"
      : "/etc/nginx/conf.d";

    const confFile = `${nginxConfDir}/${domain}`;
    const nginxConf = `server {
    listen 80;
    listen [::]:80;
    server_name *.${domain} ${domain};

    location / {
        proxy_pass http://127.0.0.1:${appPort};
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 120s;
        proxy_connect_timeout 10s;
    }
}
`;

    const currentConf = fs.existsSync(confFile) ? fs.readFileSync(confFile, "utf-8") : "";
    if (currentConf.trim() === nginxConf.trim()) return;

    fs.writeFileSync(confFile, nginxConf, "utf-8");

    const enabledDir = "/etc/nginx/sites-enabled";
    if (fs.existsSync(enabledDir)) {
      const enabledLink = `${enabledDir}/${domain}`;
      if (!fs.existsSync(enabledLink)) {
        spawnSync("ln", ["-sf", confFile, enabledLink]);
      }
    }

    for (const def of ["/etc/nginx/sites-enabled/default"]) {
      if (fs.existsSync(def)) {
        try { fs.unlinkSync(def); } catch { /* ignore */ }
      }
    }

    const test = spawnSync("nginx", ["-t"], { stdio: "pipe" });
    if (test.status === 0) {
      execSync("systemctl reload nginx 2>/dev/null || nginx -s reload 2>/dev/null || true");
      getLogger().info({ domain }, "nginx_configured");
    } else {
      getLogger().warn({ stderr: test.stderr?.toString() }, "nginx_config_error");
    }
  } catch (err: unknown) {
    getLogger().info({ err: String(err) }, "nginx_setup_skipped");
  }
}

setupNginx();

process.on("uncaughtException", (err: Error & { code?: string }) => {
  const msg = err?.message ?? "";
  if (
    err?.code === "TOKEN_INVALID" ||
    err?.code === "TokenInvalid" ||
    msg.includes("TOKEN_INVALID") ||
    msg.toLowerCase().includes("invalid token")
  ) {
    getLogger().warn({ code: err.code }, "discord_token_error_ignored");
    return;
  }
  getLogger().error({ err }, "uncaught_exception");

  // Capture in Sentry if available
  try {
    const Sentry = require("@sentry/node");
    Sentry.captureException(err);
  } catch { /* Sentry not installed */ }

  // Only exit on truly fatal errors (OOM, stack overflow, etc.)
  const FATAL_CODES = new Set(["EADDRINUSE"]);
  if (FATAL_CODES.has(err?.code ?? "")) {
    getLogger().error({ err }, "fatal_exception_exit");
    process.exit(1);
  }
  // All other errors: log and continue
});

process.on("unhandledRejection", (reason: unknown) => {
  const err = reason as (Error & { code?: string }) | null;
  const msg = err?.message ?? "";
  if (
    err?.code === "TOKEN_INVALID" ||
    err?.code === "TokenInvalid" ||
    msg.includes("TOKEN_INVALID") ||
    msg.toLowerCase().includes("invalid token")
  ) {
    getLogger().warn({ code: err?.code }, "discord_token_rejection_ignored");
    return;
  }
  getLogger().error({ reason }, "unhandled_rejection");
  // Never exit on unhandled rejection — log and continue
});

const app = express();
// Behind the preview gateway (one proxy hop): honor X-Forwarded-* so that
// req.protocol = https, req.ips work, and OAuth redirects stay https.
app.set("trust proxy", 1);
const httpServer = createServer(app);

// ── Sentry (error tracking) ───────────────────────────────────────────────────
(async () => {
  try {
    const Sentry = await import("@sentry/node");
    const env = process.env;
    const dsn = env.SENTRY_DSN;
    if (dsn) {
      Sentry.init({
        dsn,
        environment: env.NODE_ENV ?? "development",
        release: env.GIT_SHA,
        tracesSampleRate: env.NODE_ENV === "production" ? 0.1 : 1.0,
        integrations: [
          Sentry.expressIntegration(),
        ],
      });
      getLogger().info("sentry_initialized");
    }
  } catch { /* @sentry/node not installed — skip */ }
})();

// ── Security headers (helmet) ─────────────────────────────────────────────────
const IS_PROD = process.env.NODE_ENV === "production";

const isHttpsRequest = (req: Request) =>
  req.secure ||
  (req.headers["x-forwarded-proto"] ?? "").toString().split(",")[0].trim() === "https";

(async () => {
  try {
    const helmet = (await import("helmet")).default;
    const cdnBase = process.env.CDN_BASE_URL ?? "";
    app.use(
      helmet({
        // Allow the preview gateway to embed the app when preview mode is on.
        frameguard: process.env.PREVIEW_MODE === "1" ? false : undefined,
        contentSecurityPolicy: {
          directives: {
            defaultSrc: ["'self'"],
            scriptSrc: [
              "'self'",
              "https://cdn.jsdelivr.net",
              "https://cdn.discordapp.com",
              "https://www.paypal.com",
              "https://www.paypalobjects.com",
              // Vite dev injects inline module scripts (react-refresh preamble,
              // runtime-error overlay) and react-refresh evaluates generated code.
              ...(IS_PROD ? [] : ["'unsafe-inline'", "'unsafe-eval'"]),
            ],
            styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://cdn.jsdelivr.net"],
            fontSrc: ["'self'", "https://fonts.gstatic.com", "https://cdn.jsdelivr.net"],
            imgSrc: ["'self'", "data:", "https://cdn.discordapp.com", "https://www.paypalobjects.com", "https://d8j0ntlcm91z4.cloudfront.net", "https://images.higgs.ai", cdnBase].filter(Boolean),
            mediaSrc: ["'self'", "https://cdn.jiro.build", cdnBase].filter(Boolean),
            connectSrc: [
              "'self'",
              "https://www.paypal.com",
              "https://www.sandbox.paypal.com",
              // Vite HMR websocket over plain http origins.
              ...(IS_PROD ? [] : ["ws:", "wss:"]),
            ],
            frameSrc: ["https://www.paypal.com", "https://www.sandbox.paypal.com"],
            // Preview environments embed the app cross-origin; allow it when explicitly enabled.
            frameAncestors: process.env.PREVIEW_MODE === "1" ? ["'self'", "https://*.space-z.ai"] : ["'none'"],
            upgradeInsecureRequests: null,
          },
        },
        // HSTS and CSP upgrade-insecure-requests are layered on by the
        // middleware below, only for requests that actually arrive over TLS.
        hsts: false,
        originAgentCluster: IS_PROD,
      })
    );
    app.use((req: Request, res: Response, next: NextFunction) => {
      // Over plain HTTP with no TLS listener on the port, upgrade-insecure-requests
      // rewrites every asset URL to https:// and the page dies with
      // ERR_SSL_PROTOCOL_ERROR, and HSTS is meaningless. Only harden real TLS
      // traffic (direct https or behind a proxy that sets x-forwarded-proto).
      if (!isHttpsRequest(req)) { next(); return; }
      res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
      const csp = res.getHeader("Content-Security-Policy");
      if (typeof csp === "string") {
        res.setHeader("Content-Security-Policy", `${csp}; upgrade-insecure-requests`);
      }
      next();
    });
    getLogger().info({ prod: IS_PROD }, "helmet_applied");
  } catch { /* helmet not installed — skip */ }
})();

// ── CORS ──────────────────────────────────────────────────────────────────────
import cors from "cors";

const ALLOWED_ORIGINS = [
  process.env.DASHBOARD_URL,
  process.env.CORS_ORIGIN,
].filter(Boolean) as string[];

app.use((req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin;
  let allow = !origin; // no Origin header: curl, mobile apps, server-to-server
  if (origin) {
    if (!IS_PROD) {
      // Dev: the app is reached over whatever host the developer typed
      // (localhost, LAN IP, tunnel) — keep permissive to avoid a blank page.
      allow = true;
    } else if (ALLOWED_ORIGINS.includes(origin)) {
      allow = true;
    } else {
      // SECURITY: same-origin browser requests still send Origin on POST/PUT/
      // DELETE — allow when it matches the serving Host, otherwise fail closed.
      // The previous rule (empty allowlist ⇒ reflect ANY origin with
      // credentials) let malicious sites make credentialed cross-origin calls.
      try {
        allow = new URL(origin).host === req.headers.host;
      } catch {
        allow = false;
      }
    }
  }
  cors({
    origin: allow,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type", "x-correlation-id"],
  })(req, res, next);
});

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

app.use(
  express.json({
    limit: "20mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false, limit: "20mb" }));

// ── CSP ────────────────────────────────────────────────────────────────────────

// ── Middleware stack ──────────────────────────────────────────────────────────
app.use(correlationMiddleware);
app.use(maintenanceMiddleware);
app.use(metricsMiddleware);
app.use((_req: Request, res: Response, next: NextFunction) => {
  // CSP is owned by the helmet block above. Re-setting it here would clobber
  // helmet's dev-aware directives and reinstate upgrade-insecure-requests,
  // which breaks the plain-http dev origin (no TLS listener on this port).
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (process.env.PREVIEW_MODE !== "1") {
    res.setHeader("X-Frame-Options", "DENY");
  }
  res.setHeader("X-XSS-Protection", "0");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
  // Keep console.log for legacy compat with existing callers only
  process.stdout.write(`${formattedTime} [${source}] ${message}\n`);
}

app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  const reqPath = req.path;
  let capturedJsonResponse: Record<string, unknown> | undefined;

  const originalResJson = res.json.bind(res);
  res.json = function (bodyJson: unknown, ...args: unknown[]) {
    capturedJsonResponse = bodyJson as Record<string, unknown>;
    return (originalResJson as (...a: unknown[]) => Response)(bodyJson, ...args);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (reqPath.startsWith("/api")) {
      let logLine = `${req.method} ${reqPath} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }
      log(logLine);
    }
  });

  next();
});

// ── CDN cache headers ─────────────────────────────────────────────────────────
app.use("/assets", (_req, res, next) => {
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  next();
});
app.use("/uploads", (_req, res, next) => {
  res.setHeader("Cache-Control", "public, max-age=604800");
  next();
});
app.use("/api", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

// Static assets
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));
app.use(
  "/uploads/welcome",
  express.static(path.join(process.cwd(), "uploads", "welcome"))
);
app.use(
  "/uploads/tickets",
  express.static(path.join(process.cwd(), "uploads", "tickets"))
);

// Fallback: serve from S3/R2 if not found locally
app.use("/uploads", async (req, res, next) => {
  const isS3Configured = !!(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY && process.env.S3_SECRET_KEY);
  if (isS3Configured) {
    try {
      const { getObjectStorage } = await import("./lib/object-storage.js");
      const storage = getObjectStorage();
      const key = `uploads${req.path}`;
      const buffer = await storage.get(key);
      const ext = path.extname(req.path).toLowerCase();
      const mime = ext === ".png" ? "image/png" : ext === ".gif" ? "image/gif" : ext === ".jpeg" || ext === ".jpg" ? "image/jpeg" : "application/octet-stream";
      res.setHeader("Content-Type", mime);
      res.setHeader("Cache-Control", "public, max-age=604800"); // 7 days
      return res.send(buffer);
    } catch (err) {
      // Fall through to next (404)
    }
  }
  next();
});

// Block direct access to sensitive files
app.use((req: Request, res: Response, next: NextFunction) => {
  const forbiddenPatterns = [
    /^\/JSON\//,
    /^\/memory\//,
    /^\/\.env/,
    /^\/\.git/,
    /users\.json$/i,
  ];
  if (forbiddenPatterns.some((p) => p.test(req.path))) {
    res.status(403).json({ error: "Access Denied - Security Protection Active" });
    return;
  }
  next();
});

// ── Health & Metrics endpoints ────────────────────────────────────────────────
// 🔗 SEO & AI-visibility routes (robots.txt, sitemap.xml, llms.txt, bot HTML)
try {
  registerSeo(app);
  getLogger().info("seo_routes_registered");
} catch (err) {
  getLogger().error({ err }, "seo_routes_failed");
}

let startupComplete = false;

app.get("/health/live", (_req, res) => {
  res.status(200).json({ ok: true, ts: new Date().toISOString() });
});

app.get("/health/startup", (_req, res) => {
  res.status(startupComplete ? 200 : 503).json({ ok: startupComplete });
});

app.get("/health/ready", async (_req, res) => {
  const checks = await Promise.allSettled([
    getPgPool().query("SELECT 1"),
    getRedis().ping(),
    connectMongo().then((m) => m.connection.db.admin().ping()),
  ]);
  const ok = checks.every((c) => c.status === "fulfilled");
  res.status(ok ? 200 : 503).json({
    ok,
    checks: checks.map((c, i) => ({
      name: ["postgres", "redis", "mongo"][i],
      ok: c.status === "fulfilled",
    })),
  });
});

// /metrics — SECURITY: in production the endpoint is disabled unless METRICS_TOKEN
// is configured (previously it was world-readable by default, leaking route
// traffic patterns). Dev remains open for local dashboards.
app.get("/metrics", (req: Request, res: Response, next: NextFunction) => {
  const token = process.env.METRICS_TOKEN;
  if (!token && IS_PROD) {
    res.status(404).json({ error: "NOT_FOUND" });
    return;
  }
  if (token) {
    const authHeader = req.headers.authorization ?? "";
    const provided = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (provided !== token) {
      res.status(401).json({ error: "UNAUTHORIZED" });
      return;
    }
  }
  next();
}, metricsHandler);

// ── Graceful shutdown ─────────────────────────────────────────────────────────
function setupGracefulShutdown(server: ReturnType<typeof createServer>) {
  const shutdown = async (signal: string) => {
    const lg = getLogger();
    lg.info({ signal }, "shutdown_signal");
    startupComplete = false;

    server.close(() => {
      lg.info("server_closed");
    });

    const timer = setTimeout(() => {
      lg.error("shutdown_forced_exit");
      process.exit(1);
    }, 30000);

    try {
      await Promise.all([
        import("./db/redis/client.js").then((m) => m.closeRedis()),
        import("./db/redis/queue-client.js").then((m) => m.closeQueueRedis()),
        import("./db/postgres/client.js").then((m) => m.closePgPool()),
        import("./db/mongo/client.js").then((m) => m.disconnectMongo()),
      ]);
      lg.info("shutdown_complete");
      clearTimeout(timer);
      process.exit(0);
    } catch (err: unknown) {
      lg.error({ err }, "shutdown_error");
      clearTimeout(timer);
      process.exit(1);
    }
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

(async () => {
  try {
    await connectMongo();
  } catch (err) {
    getLogger().error({ err }, "mongo_connect_error");
    console.error("FATAL: Failed to connect to MongoDB on startup. Exiting process.");
    process.exit(1);
  }

  // Ensure the subscription plans referenced by subscriptions.plan_code (FK) exist.
  try {
    const { seedPlans, seedBilling } = await import("./db/postgres/schema/seed.js");
    await seedPlans();
    await seedBilling();
  } catch (err) {
    getLogger().error({ err }, "seed_plans_error");
  }

  await registerRoutes(httpServer, app);

  // Bull-board queue UI (admin only)
  try {
    const { setupBullBoard } = await import("./middleware/bull-board.js");
    setupBullBoard(app);
  } catch {
    getLogger().info("bull_board_skipped");
  }

  // Register daily backup repeatable job in cleanup queue
  (async () => {
    try {
      const { cleanupQueue } = await import("./queues/setup.js");
      await cleanupQueue.add(
        "daily-backup",
        { type: "mongo-backup" },
        {
          jobId: "daily-backup",
          repeat: { cron: "0 3 * * *" } as any,
          removeOnComplete: { count: 7 },
        }
      );
      getLogger().info("daily_backup_job_registered");
    } catch (e: unknown) {
      getLogger().info({ err: String(e) }, "backup_job_skipped");
    }
  })();

  // Start the task scheduler: instantiate its worker (side-effect of import)
  // and register the minute-by-minute repeatable tick. Execution of each due
  // task is handed to the bot process via IPC.
  (async () => {
    try {
      const { registerSchedulerTick } = await import("./workers/scheduler.worker.js");
      await registerSchedulerTick();
      getLogger().info("scheduler_started");
    } catch (e: unknown) {
      getLogger().info({ err: String(e) }, "scheduler_skipped");
    }
  })();

  // Start settings sync service
  import("./lib/sync-settings.js");

  // Start ModelMonitor periodic checks
  import("./lib/model-monitor.js").then(({ ModelMonitor }) => {
    ModelMonitor.startPeriodicCheck();
  }).catch((err) => {
    getLogger().error({ err }, "model_monitor_start_error");
  });

  const uploadRouter = (await import("./lib/upload.js")).default;
  app.use(uploadRouter);

  // Sentry error handler (must be after routes)
  try {
    const Sentry = await import("@sentry/node");
    // Sentry 10 returns ExpressErrorMiddleware which is structurally an
    // express error handler but not nominally typed as one — cast for tsc.
    app.use(Sentry.expressErrorHandler() as unknown as ErrorRequestHandler);
  } catch { /* Sentry not installed */ }

  // Generic error handler
  app.use(errorHandler);

  const distPublicPath = path.join(process.cwd(), "dist", "public");
  const hasBuild = fs.existsSync(distPublicPath);
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./lib/vite.js");
    await setupVite(httpServer, app);
  }

  const port = parseInt(process.env.PORT || "1096", 10);
  const host = process.env.HOST || "0.0.0.0";
  httpServer.listen(
    { port, host, reusePort: process.platform !== "win32" },
    () => {
      log(`serving on port ${port}`);
      startupComplete = true;
    },
  );

  setupGracefulShutdown(httpServer);
})();
