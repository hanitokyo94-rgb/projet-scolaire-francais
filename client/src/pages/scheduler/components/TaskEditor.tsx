import { useState } from "react";
import { X, Loader2 } from "lucide-react";
import { Bot, Clock, Hash, MessageSquare, Play, Save, Zap } from "@/components/ui/glass-icons";
import { Switch } from "@/components/ui/switch";
import { CustomSelect } from "@/components/ui/custom-select";
import { Card, Hdr, Inp, TA } from "../../Welcome/components/UI";
import { ProLockedArea, ProLockedControl, ProLockedTitle } from "@/components/dashboard";
import { useGate } from "@/hooks/use-premium-gates";
import type { AppColors } from "@/lib/use-app-theme";
import type { Task, Schedule, Kind, Preset } from "../types";
import { COMMON_ACTIONS } from "../constants";
import { useTranslation } from "@/hooks/use-translation";
import { TimePicker } from "@/components/date-time";
export function TaskEditor({
  task,
  channels,
  isAr,
  isDark,
  colors,
  saving,
  weekdays,
  onClose,
  onSave,
}: {
  task: Task;
  channels: any[];
  isAr: boolean;
  isDark: boolean;
  colors: AppColors;
  saving: boolean;
  weekdays: string[];
  onClose: () => void;
  onSave: (t: Task) => void;
}) {
  const { t } = useTranslation();
  const [taskObj, setT] = useState<Task>(task);
  const upd = (patch: Partial<Task>) => setT((p) => ({ ...p, ...patch }));
  const updSched = (patch: Partial<Schedule>) =>
    setT((p) => ({ ...p, schedule: { ...p.schedule, ...patch } }));
  const updParam = (k: string, v: any) =>
    setT((p) => ({ ...p, params: { ...(p.params || {}), [k]: v } }));
  const labelCls = "text-[11px] font-medium mb-1.5 block";
  const inpStyle = {
    background: isDark ? "rgba(255,255,255,0.04)" : "hsl(var(--input))",
    border: `1px solid ${colors.border}`,
    color: colors.text,
  };
  const preset = taskObj.schedule.preset || "daily";
  // Admin-overridable gates (dormant while mode === "default").
  const { locked: agentTasksLocked } = useGate("scheduler", "scheduler.agentTasks", false);
  const { locked: cronLocked } = useGate("scheduler", "scheduler.cron", false);
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center p-0 sm:p-4 bg-black/50"
      onClick={onClose}
    >
      {" "}
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-t-[24px] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
        dir={isAr ? "rtl" : "ltr"}
      >
        {" "}
        <Card>
          {" "}
          <Hdr
            icon={Clock}
            title={taskObj.id ? t("edit_task") : t("new_task")}
            right={
              <button
                onClick={onClose}
                className="p-1 rounded-[10px] hover:bg-black/5 dark:hover:bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
            }
          />{" "}
          <div className="p-5 space-y-4">
            {" "}
            {/* Name */}{" "}
            <div>
              {" "}
              <label className={labelCls}>{t("task_name")}</label>{" "}
              <Inp
                value={taskObj.name}
                style={inpStyle}
                onChange={(e: any) => upd({ name: e.target.value })}
              />{" "}
            </div>{" "}
            {/* Kind toggle */}{" "}
            <div>
              {" "}
              <label className={labelCls}>
                <ProLockedTitle
                  locked={agentTasksLocked}
                  feature="مهام الوكيل الذكي"
                  title={t("task_kind")}
                />
              </label>{" "}
              <div
                className="flex rounded-xl overflow-hidden p-0.5"
                style={{
                  background: "var(--background)",
                  border: "1px solid var(--border)",
                }}
              >
                {" "}
                {(["action", "agent"] as Kind[]).map((k) => (
                  <ProLockedControl
                    key={k}
                    locked={k === "agent" && agentTasksLocked}
                    className="flex-1"
                  >
                  <button
                    onClick={() => upd({ kind: k })}
                    className="flex-1 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 rounded-[10px]"
                    style={{
                      background: taskObj.kind === k ? colors.text : "transparent",
                      color:
                        taskObj.kind === k ? colors.bg : colors.sub,
                    }}
                  >
                    {" "}
                    {k === "action" ? (
                      <Zap className="w-3 h-3" />
                    ) : (
                      <Bot className="w-3 h-3" />
                    )}{" "}
                    {k === "action"
                      ? t("ready_action")
                      : t("agent_command")}{" "}
                  </button>
                  </ProLockedControl>
                ))}{" "}
              </div>{" "}
            </div>{" "}
            {/* Recurrence */}{" "}
            <div>
              {" "}
              <label className={labelCls}>{t("recurrence")}</label>{" "}
              <CustomSelect
                searchable={false}
                value={preset}
                onChange={(val) => updSched({ preset: val as Preset })}
                options={[
                  { value: "hourly", label: t("hourly") },
                  { value: "daily", label: t("daily") },
                  { value: "weekly", label: t("weekly") },
                  { value: "custom", label: t("custom_cron") },
                ]}
              />{" "}
            </div>{" "}
            {/* time / weekday / cron based on preset */}{" "}
            {preset === "custom" ? (
              <ProLockedArea locked={cronLocked} feature="كرون مخصص">
                <div>
                  {" "}
                  <label className={labelCls}>
                    {t("cron_expression_5_fields")}
                  </label>{" "}
                  <Inp
                    value={taskObj.schedule.cron || ""}
                    placeholder="0 21 * * *"
                    style={inpStyle}
                    onChange={(e: any) => updSched({ cron: e.target.value })}
                  />{" "}
                  <p
                    className="text-[10px] mt-1.5 font-mono"
                    style={{ color: colors.sub }}
                  >
                    minute hour day month weekday
                  </p>{" "}
                </div>
              </ProLockedArea>
            ) : preset === "hourly" ? (
              <div>
                {" "}
                <label className={labelCls}>
                  {t("minute_of_each_hour")}
                </label>{" "}
                <Inp
                  type="number"
                  min={0}
                  max={59}
                  value={
                    parseInt(
                      (taskObj.schedule.time || "00:00").split(":")[1],
                    ) || 0
                  }
                  style={inpStyle}
                  onChange={(e: any) =>
                    updSched({
                      time: `00:${String(Math.max(0, Math.min(59, +e.target.value || 0))).padStart(2, "0")}`,
                    })
                  }
                />{" "}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {" "}
                <div>
                  {" "}
                  <label className={labelCls}>{t("time")}</label>{" "}
                  <TimePicker
                    value={taskObj.schedule.time || "21:00"}
                    onChange={(v) => updSched({ time: v })}
                  />{" "}
                </div>{" "}
                {preset === "weekly" && (
                  <div>
                    {" "}
                    <label className={labelCls}>{t("weekday")}</label>{" "}
                    <CustomSelect
                      searchable={false}
                      value={String(taskObj.schedule.weekday ?? 0)}
                      onChange={(val) => updSched({ weekday: +val })}
                      options={weekdays.map((w, i) => ({
                        value: String(i),
                        label: w,
                      }))}
                    />{" "}
                  </div>
                )}{" "}
              </div>
            )}{" "}
            <div className="h-px" style={{ background: colors.border }} />{" "}
            {/* Kind-specific fields */}{" "}
            {taskObj.kind === "action" ? (
              <>
                {" "}
                <div>
                  {" "}
                  <label className={labelCls}>
                    <Play className="w-3 h-3 inline" /> {t("action")}
                  </label>{" "}
                  <CustomSelect
                    searchable={false}
                    value={taskObj.action || "say"}
                    onChange={(val) => upd({ action: val })}
                    options={COMMON_ACTIONS.map((a) => ({
                      value: a,
                      label: a,
                    }))}
                  />{" "}
                </div>{" "}
                <div>
                  {" "}
                  <label className={labelCls}>
                    <Hash className="w-3 h-3 inline" /> {t("channel")}
                  </label>{" "}
                  <CustomSelect
                    placeholder={t("select_channel_1")}
                    searchPlaceholder={t("search_channels")}
                    value={taskObj.params?.channelId || ""}
                    onChange={(val) => updParam("channelId", val)}
                    options={channels.map((c) => ({
                      value: c.id,
                      label: `#${c.name}`,
                      icon: (
                        <Hash
                          className="w-4 h-4"
                          style={{ color: colors.sub }}
                        />
                      ),
                    }))}
                  />{" "}
                </div>{" "}
                <div>
                  {" "}
                  <label className={labelCls}>
                    <MessageSquare className="w-3 h-3 inline" />{" "}
                    {t("message_content")}
                  </label>{" "}
                  <TA
                    rows={3}
                    value={taskObj.params?.message || ""}
                    style={inpStyle}
                    placeholder={t("text_to_send")}
                    onChange={(e: any) => updParam("message", e.target.value)}
                  />{" "}
                </div>{" "}
              </>
            ) : (
              <div>
                {" "}
                <label className={labelCls}>
                  <Bot className="w-3 h-3 inline" />{" "}
                  {t("agent_prompt_natural_language")}
                </label>{" "}
                <TA
                  rows={4}
                  value={taskObj.prompt || ""}
                  style={inpStyle}
                  placeholder={t("check_recent_activity_and")}
                  onChange={(e: any) => upd({ prompt: e.target.value })}
                />{" "}
                <p className="text-[10px] mt-1.5" style={{ color: colors.sub }}>
                  {" "}
                  {t("runs_via_the_agent")}{" "}
                </p>{" "}
              </div>
            )}{" "}
            {/* Enabled + Save */}{" "}
            <div className="flex items-center justify-between pt-2">
              {" "}
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                {" "}
                <Switch
                  checked={taskObj.enabled}
                  onCheckedChange={(v) => upd({ enabled: v })}

                />{" "}
                {t("enabled")}{" "}
              </label>{" "}
              <button
                onClick={() => onSave(taskObj)}
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 h-10 rounded-[10px] text-sm font-semibold disabled:opacity-40"
                style={{ background: colors.text, color: colors.bg }}
              >
                {" "}
                {saving ? (
                  <Loader2 className="w-4 h-4" />
                ) : (
                  <Save className="w-4 h-4" />
                )}{" "}
                {t("save")}{" "}
              </button>{" "}
            </div>{" "}
          </div>{" "}
        </Card>{" "}
      </div>{" "}
    </div>
  );
}
