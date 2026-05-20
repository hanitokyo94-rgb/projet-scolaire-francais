import path from "path";
import fs from "fs";
import { execSync, spawnSync } from "child_process";
import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import { getRedis } from "./db/redis/client.js";
import { getPgPool } from "./db/postgres/client.js";
import { connectMongo } from "./db/mongo/client.js";
import { metricsHandler } from "../shared/observability/metrics.js";
import { getLogger } from "../shared/log/index.js";
import { maintenanceMiddleware } from "./middleware/maintenance.js";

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
      console.log("[Nginx] Nginx غير مثبت — تخطي الإعداد التلقائي");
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
    if (currentConf.trim() === nginxConf.trim()) {
      console.log(`[Nginx] ✅ الإعداد محدّث بالفعل لـ *.${domain}`);
      return;
    }

    fs.writeFileSync(confFile, nginxConf, "utf-8");

    // Enable site (sites-available/sites-enabled pattern)
    const enabledDir = "/etc/nginx/sites-enabled";
    if (fs.existsSync(enabledDir)) {
      const enabledLink = `${enabledDir}/${domain}`;
      if (!fs.existsSync(enabledLink)) {
        spawnSync("ln", ["-sf", confFile, enabledLink]);
      }
    }

    // Remove default site to avoid conflicts
    for (const def of ["/etc/nginx/sites-enabled/default"]) {
      if (fs.existsSync(def)) {
        try { fs.unlinkSync(def); } catch {}
      }
    }

    // Test and reload nginx
    const test = spawnSync("nginx", ["-t"], { stdio: "pipe" });
    if (test.status === 0) {
      execSync("systemctl reload nginx 2>/dev/null || nginx -s reload 2>/dev/null || true");
      console.log(`[Nginx] ✅ تم إعداد *.${domain} وإعادة تحميل Nginx`);
    } else {
      console.warn("[Nginx] ⚠️ خطأ في إعداد Nginx:", test.stderr?.toString());
    }
  } catch (err: any) {
    // Non-fatal: app works without nginx (uses internal proxy)
    console.log("[Nginx] تعذّر الإعداد التلقائي:", err?.message || err);
  }
}

setupNginx();

process.on("uncaughtException", (err: any) => {
  const msg = err?.message || "";
  if (err?.code === "TOKEN_INVALID" || err?.code === "TokenInvalid" || msg?.includes("TOKEN_INVALID") || msg?.toLowerCase().includes("invalid token")) {
    console.warn("[Server] Caught Discord token error — ignoring to prevent crash.");
    return;
  }
  console.error("[Server] Uncaught exception:", err);
});

process.on("unhandledRejection", (reason: any) => {
  const msg = reason?.message || "";
  if (reason?.code === "TOKEN_INVALID" || reason?.code === "TokenInvalid" || msg?.includes("TOKEN_INVALID") || msg?.toLowerCase().includes("invalid token")) {
    console.warn("[Server] Caught Discord token error — ignoring.");
    return;
  }
  console.error("[Server] Unhandled rejection:", reason);
});

const app = express();
const httpServer = createServer(app);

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
app.use(maintenanceMiddleware);

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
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

// Static assets for organized uploads
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));
app.use("/uploads/welcome", express.static(path.join(process.cwd(), "uploads", "welcome")));
app.use("/uploads/tickets", express.static(path.join(process.cwd(), "uploads", "tickets")));

// Block direct access to JSON files and hidden system files
app.use((req, res, next) => {
  const forbiddenPatterns = [/^\/JSON\//, /^\/memory\//, /^\/\.env/, /^\/\.git/, /users\.json$/i];
  if (forbiddenPatterns.some(pattern => pattern.test(req.path))) {
    return res.status(403).json({ error: "Access Denied - Security Protection Active" });
  }
  next();
});

// ── Health & Metrics endpoints ────────────────────────────────────────────────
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
  res.status(ok ? 200 : 503).json({ ok, checks: checks.map((c, i) => ({
    name: ["postgres", "redis", "mongo"][i],
    ok: c.status === "fulfilled",
  })) });
});

app.get("/metrics", metricsHandler);

// ── Graceful shutdown ─────────────────────────────────────────────────────────
function setupGracefulShutdown(server: ReturnType<typeof createServer>) {
  const shutdown = async (signal: string) => {
    const log = getLogger();
    log.info({ signal }, "shutdown_signal");
    startupComplete = false;

    server.close(() => {
      log.info("server_closed");
    });

    const timer = setTimeout(() => {
      log.error("shutdown_forced_exit");
      process.exit(1);
    }, 30000);

    try {
      await Promise.all([
        import("./db/redis/client.js").then((m) => m.closeRedis()),
        import("./db/postgres/client.js").then((m) => m.closePgPool()),
        import("./db/mongo/client.js").then((m) => m.disconnectMongo()),
      ]);
      log.info("shutdown_complete");
      clearTimeout(timer);
      process.exit(0);
    } catch (err) {
      log.error({ err }, "shutdown_error");
      clearTimeout(timer);
      process.exit(1);
    }
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

(async () => {
  await registerRoutes(httpServer, app);

  // Bull-board queue UI (admin only)
  try {
    const { setupBullBoard } = await import("./middleware/bull-board.js");
    setupBullBoard(app);
  } catch (e) {
    // @bull-board packages not yet installed — skip
    console.log("[BullBoard] skipped (package not installed)");
  }

  // Register daily backup repeatable job in cleanup queue
  try {
    const { cleanupQueue } = await import("./queues/setup.js");
    await cleanupQueue.add(
      "daily-backup",
      { type: "mongo-backup" },
      {
        jobId: "daily-backup",
        repeat: { cron: "0 3 * * *" }, // 03:00 UTC daily
        removeOnComplete: { count: 7 },
      }
    );
    console.log("[Cleanup] Daily backup job registered (cron: 0 3 * * *)");
  } catch (e) {
    console.log("[Cleanup] Backup job registration skipped:", (e as Error).message);
  }

  // Start settings sync service
  import("./lib/sync-settings");

  const uploadRouter = (await import("./lib/upload")).default;
  app.use(uploadRouter);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  const distPublicPath = path.join(process.cwd(), "dist", "public");
  const hasBuild = fs.existsSync(distPublicPath);
  if (process.env.NODE_ENV === "production" || hasBuild) {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./lib/vite");
    await setupVite(httpServer, app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || "1096", 10);
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    () => {
      log(`serving on port ${port}`);
      startupComplete = true;
    },
  );

  setupGracefulShutdown(httpServer);
})();
