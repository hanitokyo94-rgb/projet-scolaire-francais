import { AsyncLocalStorage } from "async_hooks";
import type { Request, Response, NextFunction } from "express";

const storage = new AsyncLocalStorage<Map<string, string>>();

function generateId(): string {
  try {
    return crypto.randomUUID().replace(/-/g, "").toUpperCase();
  } catch {
    return Math.random().toString(36).slice(2).toUpperCase() + Date.now().toString(36).toUpperCase();
  }
}

export function getCorrelationId(): string | undefined {
  return storage.getStore()?.get("correlationId");
}

export function getRequestStore(): Map<string, string> | undefined {
  return storage.getStore();
}

export function correlationMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const existingId =
    (req.headers["x-correlation-id"] as string | undefined) ??
    (req.headers["x-request-id"] as string | undefined);
  const correlationId = existingId ?? generateId();

  const store = new Map<string, string>();
  store.set("correlationId", correlationId);

  res.setHeader("x-correlation-id", correlationId);

  storage.run(store, next);
}
