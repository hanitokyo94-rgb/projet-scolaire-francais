export type Kind = "action" | "agent";
export type Preset = "hourly" | "daily" | "weekly" | "custom";

export type Schedule = { preset?: Preset; time?: string; weekday?: number; cron?: string };
export type RunStatus = "success" | "partial" | "failed" | "no_action" | "error";
export type RunStep = { action: string; status: "success" | "failed"; detail?: string };
export type RunResult = { status: RunStatus; startedAt: number; finishedAt: number; summary?: string; steps: RunStep[] };
export type Task = {
  id: string;
  name: string;
  enabled: boolean;
  schedule: Schedule;
  kind: Kind;
  action?: string;
  params?: Record<string, any>;
  prompt?: string;
  lastRunAt: number;
  nextRunAt: number;
  lastRun?: RunResult;
};
