import { motion, AnimatePresence } from "framer-motion";
import {
  Bot,
  Zap,
  Trash2,
  Pencil,
  CheckCircle2,
  XCircle,
  ChevronDown,
  History,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Card } from "../../Welcome/components/UI";
import { BRAND_ORANGE } from "@/lib/brand";
import type { AppColors } from "@/lib/use-app-theme";
import type { Task, Schedule } from "../types";
import { RUN_STATUS, WEEKDAYS_AR, WEEKDAYS_EN } from "../constants";
const O = BRAND_ORANGE;
import { useTranslation } from "@/hooks/use-translation";
export function TaskItem({
  task,
  isAr,
  isDark,
  colors,
  isOpen,
  toggleExpanded,
  toggleTask,
  setEditing,
  deleteTask,
}: {
  task: Task;
  isAr: boolean;
  isDark: boolean;
  colors: AppColors;
  isOpen: boolean;
  toggleExpanded: () => void;
  toggleTask: (t: Task, enabled: boolean) => void;
  setEditing: (t: Task) => void;
  deleteTask: (t: Task) => void;
}) {
  const { t } = useTranslation();
  const lr = task.lastRun;
  const st = lr ? RUN_STATUS[lr.status] : null;
  const fmtNext = (ts: number) => {
    if (!ts) return t("not_scheduled");
    const d = new Date(ts);
    return d.toLocaleString(isAr ? "ar" : "en", {
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      day: "numeric",
      month: "short",
    });
  };
  const fmtAgo = (ts: number) => {
    if (!ts) return t("never_run");
    const diff = Date.now() - ts;
    const min = Math.floor(diff / 60000);
    if (min < 1) return t("just_now");
    if (min < 60) return t("mins_ago", { min: min });
    const hr = Math.floor(min / 60);
    if (hr < 24) return t("hours_ago", { hr: hr });
    const day = Math.floor(hr / 24);
    return t("days_ago", { day: day });
  };
  const scheduleSummary = (s: Schedule) => {
    if (s.preset === "hourly") return t("hourly");
    if (s.preset === "weekly")
      return `${t("weekly")} · ${(isAr ? WEEKDAYS_AR : WEEKDAYS_EN)[s.weekday ?? 0]} ${s.time || ""}`;
    if (s.preset === "custom") return `cron: ${s.cron || "—"}`;
    return `${t("daily")} ${s.time || ""}`;
  };
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
      {" "}
      <Card>
        {" "}
        <div className="flex items-center gap-3 p-4">
          {" "}
          <div
            className="p-2 rounded-xl shrink-0"
            style={{
              background: task.kind === "agent" ? "#6d28d915" : `${O}12`,
            }}
          >
            {" "}
            {task.kind === "agent" ? (
              <Bot className="w-4 h-4" style={{ color: "#7c3aed" }} />
            ) : (
              <Zap className="w-4 h-4" style={{ color: O }} />
            )}{" "}
          </div>{" "}
          <div className="min-w-0 flex-1">
            {" "}
            <div className="flex items-center gap-2 flex-wrap">
              {" "}
              <span className="text-sm font-semibold truncate">
                {task.name}
              </span>{" "}
              <span
                className="text-[10px] font-bold px-1.5 py-0.5 rounded"
                style={{
                  background: task.kind === "agent" ? "#7c3aed18" : `${O}18`,
                  color: task.kind === "agent" ? "#7c3aed" : O,
                }}
              >
                {" "}
                {task.kind === "agent" ? t("agent") : t("action_1")}{" "}
              </span>{" "}
              {st && (
                <span
                  className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded"
                  style={{ background: `${st.color}18`, color: st.color }}
                >
                  {" "}
                  <st.icon className="w-3 h-3" /> {isAr ? st.ar : st.en}{" "}
                </span>
              )}{" "}
            </div>{" "}
            <div
              className="flex items-center gap-2 mt-1 text-[11px]"
              style={{ color: colors.sub }}
            >
              {" "}
              <span>{scheduleSummary(task.schedule)}</span>{" "}
              <span className="opacity-40">•</span>{" "}
              <span>
                {t("next")} {fmtNext(task.nextRunAt)}
              </span>{" "}
            </div>{" "}
          </div>{" "}
          <Switch
            checked={task.enabled}
            onCheckedChange={(v) => toggleTask(task, v)}
            className="data-[state=checked]:bg-orange-500 shrink-0"
          />{" "}
          <button
            onClick={() => setEditing(JSON.parse(JSON.stringify(task)))}
            className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 transition-colors shrink-0"
          >
            {" "}
            <Pencil className="w-4 h-4" style={{ color: colors.sub }} />{" "}
          </button>{" "}
          <button
            onClick={() => deleteTask(task)}
            className="p-2 rounded-lg hover:bg-red-500/10 transition-colors shrink-0"
          >
            {" "}
            <Trash2 className="w-4 h-4 text-red-500" />{" "}
          </button>{" "}
        </div>{" "}
        {/* Last-run details */}{" "}
        {lr && (
          <div className="border-t" style={{ borderColor: colors.border }}>
            {" "}
            <button
              onClick={toggleExpanded}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-[11px] hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
              style={{ color: colors.sub }}
            >
              {" "}
              <History
                className="w-3.5 h-3.5"
                style={{ color: st?.color }}
              />{" "}
              <span className="font-medium" style={{ color: colors.text }}>
                {t("last_run")}
              </span>{" "}
              <span>{fmtAgo(lr.finishedAt)}</span>{" "}
              {lr.steps?.length > 0 && (
                <span className="opacity-60">
                  {" "}
                  · {lr.steps.filter((s) => s.status === "success").length}/
                  {lr.steps.length} {t("actions")}{" "}
                </span>
              )}{" "}
              <ChevronDown
                className={`w-3.5 h-3.5 ms-auto transition-transform ${isOpen ? "rotate-180" : ""}`}
              />{" "}
            </button>{" "}
            <AnimatePresence initial={false}>
              {" "}
              {isOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  {" "}
                  <div className="px-4 pb-4 pt-1 space-y-2">
                    {" "}
                    {lr.summary && (
                      <p
                        className="text-[12px] leading-relaxed rounded-lg px-3 py-2 whitespace-pre-wrap"
                        style={{
                          background: isDark
                            ? "rgba(255,255,255,0.03)"
                            : "rgba(0,0,0,0.03)",
                          color: colors.text,
                        }}
                      >
                        {" "}
                        {lr.summary}{" "}
                      </p>
                    )}{" "}
                    {lr.steps?.length > 0 ? (
                      <div className="space-y-1">
                        {" "}
                        {lr.steps.map((s, i) => (
                          <div
                            key={i}
                            className="flex items-start gap-2 text-[11px] rounded-lg px-2.5 py-1.5"
                            style={{
                              background: isDark
                                ? "rgba(255,255,255,0.02)"
                                : "rgba(0,0,0,0.02)",
                            }}
                          >
                            {" "}
                            {s.status === "success" ? (
                              <CheckCircle2
                                className="w-3.5 h-3.5 shrink-0 mt-0.5"
                                style={{ color: "#16a34a" }}
                              />
                            ) : (
                              <XCircle
                                className="w-3.5 h-3.5 shrink-0 mt-0.5"
                                style={{ color: "#dc2626" }}
                              />
                            )}{" "}
                            <div className="min-w-0">
                              {" "}
                              <span
                                className="font-mono font-medium"
                                style={{ color: colors.text }}
                              >
                                {s.action}
                              </span>{" "}
                              {s.detail && (
                                <span
                                  className="opacity-70"
                                  style={{ color: colors.sub }}
                                >
                                  {" "}
                                  — {s.detail}
                                </span>
                              )}{" "}
                            </div>{" "}
                          </div>
                        ))}{" "}
                      </div>
                    ) : (
                      !lr.summary && (
                        <p
                          className="text-[11px]"
                          style={{ color: colors.sub }}
                        >
                          {" "}
                          {lr.status === "no_action"
                            ? t("the_agent_took_no")
                            : t("no_further_details")}{" "}
                        </p>
                      )
                    )}{" "}
                  </div>{" "}
                </motion.div>
              )}{" "}
            </AnimatePresence>{" "}
          </div>
        )}{" "}
      </Card>{" "}
    </motion.div>
  );
}
