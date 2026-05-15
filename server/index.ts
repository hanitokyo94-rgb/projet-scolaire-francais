import path from "path";
import fs from "fs";
import { execSync, spawnSync } from "child_process";
import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";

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

// Static assets for bot images
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));
app.use("/discord_bot/ticket/image", express.static(path.join(process.cwd(), "discord_bot", "ticket", "image")));
app.use("/discord_bot/image/ticket", express.static(path.join(process.cwd(), "discord_bot", "image", "ticket")));

// Block direct access to JSON files and hidden system files
app.use((req, res, next) => {
  const forbiddenPatterns = [/^\/JSON\//, /^\/memory\//, /^\/\.env/, /^\/\.git/, /users\.json$/i];
  if (forbiddenPatterns.some(pattern => pattern.test(req.path))) {
    return res.status(403).json({ error: "Access Denied - Security Protection Active" });
  }
  next();
});

(async () => {
  await registerRoutes(httpServer, app);

  // Start settings sync service
  import("./sync-settings");

  const uploadRouter = (await import("./upload")).default;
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
    const { setupVite } = await import("./vite");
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
    },
  );
})();
