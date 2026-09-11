// Shared shape + normalization for scheduled tasks. Used by server routes, the
// AI agent tools, the BullMQ worker, and the dashboard so all agree on the model.
import { presetToCron, nextRun } from "../utils/cron.js";
function genId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
/** Fill defaults, resolve cron from preset, and compute nextRunAt. Safe on partial input. */
export function normalizeTask(input, now = new Date()) {
    const schedule = (input && input.schedule) || {};
    const cron = presetToCron(schedule);
    const kind = input?.kind === "agent" ? "agent" : "action";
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
export function defaultTask() {
    return normalizeTask({ name: "مهمة جديدة", enabled: false, schedule: { preset: "daily", time: "21:00" }, kind: "action", action: "say", params: {} });
}
