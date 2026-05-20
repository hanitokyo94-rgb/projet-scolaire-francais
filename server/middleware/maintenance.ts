/**
 * Maintenance Mode Middleware — Phase 7, Cloud DB Migration Cutover
 *
 * When MAINTENANCE_MODE=true, all API routes return 503 with a JSON body.
 * Health checks (/health/live, /health/ready, /health/startup, /metrics) are exempted so load balancers
 * can still detect the instance.
 *
 * Enable: MAINTENANCE_MODE=true (env var)
 * Disable: remove / set to false and redeploy (or hot-reload via Redis flag)
 */
import type { Request, Response, NextFunction } from "express";
import { getLogger } from "../../shared/log/index.js";

const log = getLogger();

const EXEMPT_PATHS = new Set(["/health/live", "/health/ready", "/health/startup", "/metrics", "/ping"]);

let _override: boolean | null = null;

/** Runtime toggle (e.g. from a CLI command without restart). */
export function setMaintenanceMode(enabled: boolean): void {
  _override = enabled;
  log.info({ enabled }, "maintenance_mode_override");
}

function isMaintenanceActive(): boolean {
  if (_override !== null) return _override;
  return process.env.MAINTENANCE_MODE === "true";
}

export function maintenanceMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (!isMaintenanceActive()) return next();
  if (EXEMPT_PATHS.has(req.path)) return next();

  log.warn({ path: req.path, method: req.method }, "maintenance_blocked");
  res.status(503).json({
    error: "maintenance",
    message: "The service is temporarily unavailable for maintenance. Please try again shortly.",
    retryAfter: 300,
  });
}
