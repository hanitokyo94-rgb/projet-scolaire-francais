import { useParams } from "wouter";
import { AnimatePresence } from "framer-motion";
import { Clock, Plus, Calendar } from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import { usePermissions } from "@/hooks/use-permissions";
import { useTranslation } from "@/hooks/use-translation";
import { useGuildData } from "@/hooks/useGuildData";
import { PageShell, PageHeader } from "@/components/dashboard";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { Card } from "../Welcome/components/UI";
import { BRAND_ORANGE } from "@/lib/brand";
import { useScheduler } from "./hooks/useScheduler";
import { TaskEditor } from "./components/TaskEditor";
import { TaskItem } from "./components/TaskItem";
import { WEEKDAYS_AR, WEEKDAYS_EN } from "./constants";
const O = BRAND_ORANGE;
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
        icon={<Clock className="w-5 h-5" />}
        title={t("task_scheduler")}
        description={t("tasks_that_run_automatically")}
        actions={
          !readOnly ? (
            <button
              onClick={() => setEditing(newTask())}
              className="inline-flex items-center gap-2 px-4 h-10 rounded-xl text-sm font-semibold text-white transition-all"
              style={{ background: O }}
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
          <Card>
            {" "}
            <div className="py-14 text-center">
              {" "}
              <Calendar
                className="w-10 h-10 mx-auto mb-3 opacity-30"
                style={{ color: O }}
              />{" "}
              <p className="text-sm font-medium">
                {t("no_scheduled_tasks_yet")}
              </p>{" "}
              <p className="text-xs mt-1" style={{ color: colors.sub }}>
                {" "}
                {t("create_one_or_ask")}{" "}
              </p>{" "}
            </div>{" "}
          </Card>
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
        <AnimatePresence>
          {" "}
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
        </AnimatePresence>{" "}
      </div>{" "}
    </PageShell>
  );
}
