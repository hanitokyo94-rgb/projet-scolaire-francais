import { useParams } from "wouter";
import { Plus } from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import { usePermissions } from "@/hooks/use-permissions";
import { useTranslation } from "@/hooks/use-translation";
import { useGuildData } from "@/hooks/useGuildData";
import { PageShell, PageHeader, EmptyState, GoldenDroxBadge } from "@/components/dashboard";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { useGuildPlan } from "@/hooks/useGuildPlan";
import { useGate, useFreeLimit } from "@/hooks/use-premium-gates";
import { useScheduler } from "./hooks/useScheduler";
import { TaskEditor } from "./components/TaskEditor";
import { TaskItem } from "./components/TaskItem";
import { WEEKDAYS_AR, WEEKDAYS_EN } from "./constants";
export default function SchedulerPage() {
  const { isDark, colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_scheduler");
  const { isAr, t } = useTranslation();
  const { channels } = useGuildData(guildId);
  const { hasProAccess, loading: planLoading } = useGuildPlan(guildId);
  const textChannels = channels.filter(
    (c) => Number(c.type) === 0 || Number(c.type) === 5,
  );
  const {
    tasks,
    loading,
    saving,
    editing,
    setEditing,
    expanded,
    setExpanded,
    newTask,
    saveTask,
    toggleTask,
    deleteTask,
  } = useScheduler(guildId);
  // Free plan: up to 2 scheduled tasks; PRO/MAX unlimited.
  const FREE_TASK_LIMIT = useFreeLimit("scheduler.tasks", 2, "scheduler");
  const atTaskLimit = !planLoading && !hasProAccess && tasks.length >= FREE_TASK_LIMIT;
  if (loading) return <PageShell loading />;
  return (
    <PageShell>
      {" "}
      <PageHeader
        title={t("task_scheduler")}
        description={t("tasks_that_run_automatically")}
        actions={
          !readOnly ? (
            <div className="flex items-center gap-2">
              {atTaskLimit && (
                <GoldenDroxBadge
                  feature={isAr ? `أكثر من ${FREE_TASK_LIMIT} مهام مجدولة — بريميوم فقط` : `More than ${FREE_TASK_LIMIT} scheduled tasks — Premium only`}
                />
              )}
              <button
                onClick={() => (atTaskLimit ? null : setEditing(newTask()))}
                disabled={atTaskLimit}
                className="inline-flex items-center gap-2 px-4 h-10 rounded-[10px] text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ background: colors.text, color: colors.bg }}
              >
                {" "}
                <Plus className="w-4 h-4" /> {t("new_task")}{" "}
              </button>
            </div>
          ) : undefined
        }
      />{" "}
      {readOnly && <ReadOnlyBanner />}{" "}
      <div dir={isAr ? "rtl" : "ltr"} className="space-y-4">
        {" "}
        {/* Task list */}{" "}
        {tasks.length === 0 ? (
          // Shared empty frame: reui isometric 3D stack with the scheduler
          // calendar glyph (auto-resolved from the path).
          <EmptyState
            title={t("no_scheduled_tasks_yet")}
            description={t("create_one_or_ask")}
          />
        ) : (
          <div className="space-y-3">
            {" "}
            {tasks.map((item) => (
              <TaskItem
                key={item.id}
                task={item}
                isAr={isAr}
                isDark={isDark}
                colors={colors}
                isOpen={!!expanded[item.id]}
                toggleExpanded={() =>
                  setExpanded((p) => ({ ...p, [item.id]: !p[item.id] }))
                }
                toggleTask={toggleTask}
                setEditing={setEditing}
                deleteTask={deleteTask}
              />
            ))}{" "}
          </div>
        )}{" "}
        {/* Editor modal */}{" "}
        {editing && (
          <TaskEditor
            task={editing}
            channels={textChannels}
            isAr={isAr}
            isDark={isDark}
            colors={colors}
            saving={saving}
            weekdays={isAr ? WEEKDAYS_AR : WEEKDAYS_EN}
            onClose={() => setEditing(null)}
            onSave={saveTask}
          />
        )}{" "}
      </div>{" "}
    </PageShell>
  );
}
