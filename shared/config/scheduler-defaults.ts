// Shared shape + normalization for scheduled tasks. Used by server routes, the
// AI agent tools, the BullMQ worker, and the dashboard so all agree on the model.
import { presetToCron, nextRun, type TaskSchedule } from "../utils/cron.js";

export type TaskKind = "action" | "agent";

export type RunStatus = "success" | "partial" | "failed" | "no_action" | "error";

export interface TaskRunStep {
  action: string;
  status: "success" | "failed";
  detail?: string;
}

export interface TaskRunResult {
  status: RunStatus;
  startedAt: number;
  finishedAt: number;
  summary?: string;
  steps: TaskRunStep[];
}

export interface ScheduledTask {
  id: string;
  name: string;
  enabled: boolean;
  schedule: TaskSchedule & { cron: string };
  kind: TaskKind;
  action?: string; // kind=action: any ActionTools key/alias
  params?: Record<string, any>;
  prompt?: string; // kind=agent: natural-language instruction
  lastRunAt: number;
  nextRunAt: number;
  lastRun?: TaskRunResult; // outcome of the most recent execution
  createdBy?: string;
  createdAt?: number;
}

function genId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/** Fill defaults, resolve cron from preset, and compute nextRunAt. Safe on partial input. */
export function normalizeTask(input: any, now: Date = new Date()): ScheduledTask {
  const schedule: TaskSchedule = (input && input.schedule) || {};
  const cron = presetToCron(schedule);
  const kind: TaskKind = input?.kind === "agent" ? "agent" : "action";

  return {
    id: input?.id || genId(),
    name: input?.name || "مهمة مجدولة",
    enabled: input?.enabled !== false,
    schedule: { ...schedule, cron },
    kind,
    action: kind === "action" ? input?.action || "say" : undefined,
    params: kind === "action" ? input?.params || {} : undefined,
    prompt: kind === "agent" ? input?.prompt || "" : undefined,
    lastRunAt: Number(input?.lastRunAt) || 0,
    nextRunAt: nextRun(cron, now) || 0,
    lastRun: input?.lastRun || undefined,
    createdBy: input?.createdBy,
    createdAt: Number(input?.createdAt) || now.getTime(),
  };
}

export function defaultTask(): ScheduledTask {
  return normalizeTask({ name: "مهمة جديدة", enabled: false, schedule: { preset: "daily", time: "21:00" }, kind: "action", action: "say", params: {} });
}
