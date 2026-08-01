import { Worker } from "bullmq";
import { getQueueRedis } from "../db/redis/queue-client.js";
import { getLogger } from "../../shared/log/index.js";
import { repos } from "../../shared/repos/registry.js";
import { matchesCron, nextRun } from "../../shared/utils/cron.js";
import { normalizeTask, type ScheduledTask } from "../../shared/config/scheduler-defaults.js";

const log = getLogger();
const NAMESPACE = "scheduled_tasks";

// The repeatable "tick" job fires once a minute. On each tick we scan every
// guild's task list and dispatch the ones whose cron matches the current
// minute. Execution itself happens in the bot process (it owns ActionTools +
// the agent loop), so we hand each due task to the bot over IPC.
export const schedulerWorker = new Worker(
  "scheduled-tasks",
  async () => {
    const now = new Date();
    let all: Record<string, unknown>;
    try {
      all = await repos.jsonDocumentRepo.getByNamespace(NAMESPACE);
    } catch (e: any) {
      log.error({ err: e.message }, "scheduler_load_failed");
      return;
    }

    const botProcess = (global as any).botProcess;

    for (const [guildId, raw] of Object.entries(all)) {
      const tasks = Array.isArray(raw) ? (raw as ScheduledTask[]) : [];
      if (tasks.length === 0) continue;

      let mutated = false;
      for (const task of tasks) {
        if (!task || !task.enabled || !task.schedule?.cron) continue;
        if (!matchesCron(task.schedule.cron, now)) continue;

        // Fire — hand off to the bot process.
        if (botProcess) {
          try {
            botProcess.send({ type: "RUN_SCHEDULED_TASK", guildId, task });
          } catch (e: any) {
            log.error({ err: e.message, guildId, taskId: task.id }, "scheduler_dispatch_failed");
          }
        } else {
          log.warn({ guildId, taskId: task.id }, "scheduler_no_bot_process");
        }

        task.lastRunAt = now.getTime();
        task.nextRunAt = nextRun(task.schedule.cron, now) || 0;
        mutated = true;
        log.info({ guildId, taskId: task.id, kind: task.kind }, "scheduled_task_fired");
      }

      if (mutated) {
        try {
          await repos.jsonDocumentRepo.save(NAMESPACE, guildId, tasks.map((item) => normalizeTask(item, now)));
        } catch (e: any) {
          log.error({ err: e.message, guildId }, "scheduler_save_failed");
        }
      }
    }
  },
  { connection: getQueueRedis(), concurrency: 1 }
);

schedulerWorker.on("failed", (job, err) => {
  log.error({ jobId: job?.id, err: err.message }, "scheduler_tick_failed");
});

// Register the minute-by-minute repeatable tick. Idempotent via fixed jobId.
export async function registerSchedulerTick(): Promise<void> {
  const { scheduledTasksQueue } = await import("../queues/setup.js");
  await scheduledTasksQueue.add(
    "scheduler-tick",
    {},
    {
      jobId: "scheduler-tick",
      repeat: { pattern: "* * * * *" } as any,
      removeOnComplete: { count: 5 },
      removeOnFail: { count: 20 },
    }
  );
  log.info("scheduler_tick_registered");
}
