import pino from "pino";
import { getEnv } from "../config/env.js";

let _logger: pino.Logger | null = null;

export function getLogger(): pino.Logger {
  if (_logger) return _logger;
  const env = getEnv();
  _logger = pino({
    level: env.LOG_LEVEL,
    formatters: {
      level: (label: string) => ({ level: label }),
    },
    base: {
      service: env.SERVICE_NAME,
      instance: env.INSTANCE_ID,
    },
    timestamp: pino.stdTimeFunctions.isoTime,
  });
  return _logger;
}

export function resetLogger(): void {
  _logger = null;
}
