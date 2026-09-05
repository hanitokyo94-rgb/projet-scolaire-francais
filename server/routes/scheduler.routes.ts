import type { Express } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import { normalizeTask, type ScheduledTask, type TaskRunResult } from "../../shared/config/scheduler-defaults.js";

const NAMESPACE = "scheduled_tasks";

async function loadTasks(guildId: string): Promise<ScheduledTask[]> {
  const raw = await repos.jsonDocumentRepo.getOrDefault<unknown[]>(NAMESPACE, guildId, []);
  return Array.isArray(raw) ? (raw as ScheduledTask[]) : [];
}

async function saveTasks(guildId: string, tasks: ScheduledTask[]): Promise<void> {
  await repos.jsonDocumentRepo.save(NAMESPACE, guildId, tasks);
}

/**
 * Persist the outcome of a scheduled task run. Called from the bot IPC listener
 * in routes.ts when the bot finishes executing a task. Stores the result on the
 * task's `lastRun` field and stamps `lastRunAt`.
 */
export async function recordScheduledTaskResult(
  guildId: string,
  taskId: string,
  result: TaskRunResult
): Promise<void> {
  if (!guildId || !taskId || !result) return;
  const tasks = await loadTasks(guildId);
  const idx = tasks.findIndex((item) => item.id === taskId);
  if (idx < 0) return;
  tasks[idx] = {
    ...tasks[idx],
    lastRun: result,
    lastRunAt: result.finishedAt || Date.now(),
  };
  await saveTasks(guildId, tasks);
}

export function registerSchedulerRoutes(app: Express): void {
  // List all tasks for a guild (with recomputed nextRunAt).
  app.get("/api/scheduler/:guildId", requireAuth, requireGuildAccess, async (req, res) => {
    try {
      const { guildId } = req.params;
      const tasks = (await loadTasks(guildId)).map((item) => normalizeTask(item));
      res.json(tasks);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Create or update a single task (array upsert by id).
  app.post(
    "/api/scheduler/:guildId",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_scheduler"),
    async (req, res) => {
      try {
        const { guildId } = req.params;
        const incoming = req.body?.task ?? req.body;
        if (!incoming || typeof incoming !== "object") {
          return res.status(400).json({ error: "Missing task" });
        }
        const task = normalizeTask(incoming);

        const tasks = await loadTasks(guildId);
        const idx = tasks.findIndex((item) => item.id === task.id);
        if (idx >= 0) tasks[idx] = task;
        else tasks.push(task);

        await saveTasks(guildId, tasks);
        await auditGuildAction(req, guildId, "Updated scheduled task", task);
        res.json({ success: true, task });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );

  // Toggle enabled (or patch other fields) for a single task.
  app.patch(
    "/api/scheduler/:guildId/:id",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_scheduler"),
    async (req, res) => {
      try {
        const { guildId, id } = req.params;
        const tasks = await loadTasks(guildId);
        const idx = tasks.findIndex((item) => item.id === id);
        if (idx < 0) return res.status(404).json({ error: "Task not found" });

        const oldTask = { ...tasks[idx] };
        tasks[idx] = normalizeTask({ ...tasks[idx], ...req.body });
        await saveTasks(guildId, tasks);
        await auditGuildAction(req, guildId, "Patched scheduled task", { id, ...req.body }, oldTask);
        res.json({ success: true, task: tasks[idx] });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );

  // Delete a single task.
  app.delete(
    "/api/scheduler/:guildId/:id",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_scheduler"),
    async (req, res) => {
      try {
        const { guildId, id } = req.params;
        const tasks = await loadTasks(guildId);
        const next = tasks.filter((item) => item.id !== id);
        await saveTasks(guildId, next);
        await auditGuildAction(req, guildId, "Deleted scheduled task", { id });
        res.json({ success: true });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );
}
