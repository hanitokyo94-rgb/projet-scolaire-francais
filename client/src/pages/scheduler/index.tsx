import { useParams } from "wouter";
import { Plus } from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import { usePermissions } from "@/hooks/use-permissions";
import { useTranslation } from "@/hooks/use-translation";
import { useGuildData } from "@/hooks/useGuildData";
import { PageShell, PageHeader, EmptyState } from "@/components/dashboard";
import { ReadOnlyBanner } from "@/components/permission-gate";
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
  if (loading) return <PageShell loading />;
  return (
    <PageShell>
      {" "}
      <PageHeader
        title={t("task_scheduler")}
        description={t("tasks_that_run_automatically")}
        actions={
          !readOnly ? (
            <button
              onClick={() => setEditing(newTask())}
              className="inline-flex items-center gap-2 px-4 h-10 rounded-xl text-sm font-semibold"
              style={{ background: colors.text, color: colors.bg }}
            >
              {" "}
              <Plus className="w-4 h-4" /> {t("new_task")}{" "}
            </button>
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
