import { useState, useEffect } from "react";
import { useParams } from "wouter";
import { api } from "@/lib/api";
import { motion, AnimatePresence } from "framer-motion";
import {
  Loader2, Clock, Plus, Trash2, Pencil, Save, X, Calendar,
  Bot, Zap, MessageSquare, Hash, Play, CheckCircle2, XCircle,
  AlertTriangle, MinusCircle, ChevronDown, History,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme, type AppColors } from "@/lib/use-app-theme";
import { Switch } from "@/components/ui/switch";
import { usePermissions } from "@/hooks/use-permissions";
import { useTranslation } from "@/hooks/use-translation";
import { useGuildData } from "@/hooks/useGuildData";
import { PageShell, PageHeader } from "@/components/dashboard";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { CustomSelect } from "@/components/ui/custom-select";
import { BRAND_ORANGE } from "@/lib/brand";
import { Card, Hdr, Inp, TA } from "../Welcome/components/UI";

const O = BRAND_ORANGE;

type Kind = "action" | "agent";
type Preset = "hourly" | "daily" | "weekly" | "custom";

type Schedule = { preset?: Preset; time?: string; weekday?: number; cron?: string };
type RunStatus = "success" | "partial" | "failed" | "no_action" | "error";
type RunStep = { action: string; status: "success" | "failed"; detail?: string };
type RunResult = { status: RunStatus; startedAt: number; finishedAt: number; summary?: string; steps: RunStep[] };
type Task = {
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

// Curated common actions for the dropdown. kind=agent covers everything else via NL.
const COMMON_ACTIONS = [
  "say", "create_embed", "announce_to_all", "clear_messages",
  "lock_channel", "unlock_channel", "create_poll", "generate_image",
  "member_count", "boosters_count", "start_giveaway",
];

const WEEKDAYS_AR = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const WEEKDAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const RUN_STATUS: Record<RunStatus, { icon: any; color: string; ar: string; en: string }> = {
  success: { icon: CheckCircle2, color: "#16a34a", ar: "نجحت", en: "Success" },
  partial: { icon: AlertTriangle, color: "#d97706", ar: "نجاح جزئي", en: "Partial" },
  failed: { icon: XCircle, color: "#dc2626", ar: "فشلت", en: "Failed" },
  error: { icon: XCircle, color: "#dc2626", ar: "خطأ", en: "Error" },
  no_action: { icon: MinusCircle, color: "#6b7280", ar: "بدون إجراء", en: "No action" },
};

export default function SchedulerPage() {
  const { isDark, colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_scheduler");
  const { toast } = useToast();
  const { isAr, _ } = useTranslation();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const { channels } = useGuildData(guildId);
  const textChannels = channels.filter((c) => Number(c.type) === 0 || Number(c.type) === 5);

  const load = async () => {
    if (!guildId) return;
    setLoading(true);
    try {
      const tRes = await api.get(`/scheduler/${guildId}`).catch(() => ({ data: [] }));
      setTasks(Array.isArray(tRes.data) ? tRes.data : []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [guildId]);

  // Silent background refresh so last-run results appear without a manual reload.
  useEffect(() => {
    if (!guildId) return;
    const iv = setInterval(async () => {
      try {
        const tRes = await api.get(`/scheduler/${guildId}`);
        if (Array.isArray(tRes.data)) setTasks(tRes.data);
      } catch { /* ignore transient errors */ }
    }, 20000);
    return () => clearInterval(iv);
  }, [guildId]);

  const newTask = (): Task => ({
    id: "",
    name: _("مهمة جديدة", "New task"),
    enabled: false,
    schedule: { preset: "daily", time: "21:00", weekday: 0, cron: "" },
    kind: "action",
    action: "say",
    params: { channelId: "", message: "" },
    prompt: "",
    lastRunAt: 0,
    nextRunAt: 0,
  });

  const saveTask = async (task: Task) => {
    if (!guildId) return;
    setSaving(true);
    try {
      await api.post(`/scheduler/${guildId}`, { task });
      toast({ title: "✅ " + _("تم حفظ المهمة", "Task saved") });
      setEditing(null);
      await load();
    } catch {
      toast({ variant: "destructive", title: _("فشل الحفظ", "Save failed") });
    } finally {
      setSaving(false);
    }
  };

  const toggleTask = async (task: Task, enabled: boolean) => {
    if (!guildId) return;
    setTasks((p) => p.map((t) => (t.id === task.id ? { ...t, enabled } : t)));
    try {
      await api.patch(`/scheduler/${guildId}/${task.id}`, { enabled });
    } catch {
      setTasks((p) => p.map((t) => (t.id === task.id ? { ...t, enabled: !enabled } : t)));
      toast({ variant: "destructive", title: _("فشل التحديث", "Update failed") });
    }
  };

  const deleteTask = async (task: Task) => {
    if (!guildId) return;
    try {
      await api.delete(`/scheduler/${guildId}/${task.id}`);
      setTasks((p) => p.filter((t) => t.id !== task.id));
      toast({ title: _("تم حذف المهمة", "Task deleted") });
    } catch {
      toast({ variant: "destructive", title: _("فشل الحذف", "Delete failed") });
    }
  };

  const fmtNext = (ts: number) => {
    if (!ts) return _("غير مجدول", "not scheduled");
    const d = new Date(ts);
    return d.toLocaleString(isAr ? "ar" : "en", { weekday: "short", hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" });
  };

  const fmtAgo = (ts: number) => {
    if (!ts) return _("لم تُنفّذ بعد", "never run");
    const diff = Date.now() - ts;
    const min = Math.floor(diff / 60000);
    if (min < 1) return _("الآن", "just now");
    if (min < 60) return _(`منذ ${min} د`, `${min}m ago`);
    const hr = Math.floor(min / 60);
    if (hr < 24) return _(`منذ ${hr} س`, `${hr}h ago`);
    const day = Math.floor(hr / 24);
    return _(`منذ ${day} يوم`, `${day}d ago`);
  };

  const scheduleSummary = (s: Schedule) => {
    if (s.preset === "hourly") return _("كل ساعة", "Hourly");
    if (s.preset === "weekly") return `${_("أسبوعياً", "Weekly")} · ${(isAr ? WEEKDAYS_AR : WEEKDAYS_EN)[s.weekday ?? 0]} ${s.time || ""}`;
    if (s.preset === "custom") return `cron: ${s.cron || "—"}`;
    return `${_("يومياً", "Daily")} ${s.time || ""}`;
  };

  if (loading) return <PageShell maxWidth="4xl" loading />;

  return (
    <PageShell maxWidth="4xl">
      <PageHeader
        icon={<Clock className="w-5 h-5" />}
        title={_("جدولة المهام", "Task Scheduler")}
        description={_("مهام تعمل تلقائياً في أوقات محددة — إجراءات أو أوامر للوكيل", "Tasks that run automatically — actions or agent commands")}
        actions={
          !readOnly ? (
            <button
              onClick={() => setEditing(newTask())}
              className="inline-flex items-center gap-2 px-4 h-10 rounded-xl text-sm font-semibold text-white transition-all"
              style={{ background: O }}
            >
              <Plus className="w-4 h-4" />
              {_("مهمة جديدة", "New task")}
            </button>
          ) : undefined
        }
      />

      {readOnly && <ReadOnlyBanner />}

      <div dir={isAr ? "rtl" : "ltr"} className="space-y-4">
      {/* Task list */}
      {tasks.length === 0 ? (
        <Card>
          <div className="py-14 text-center">
            <Calendar className="w-10 h-10 mx-auto mb-3 opacity-30" style={{ color: O }} />
            <p className="text-sm font-medium">{_("لا توجد مهام مجدولة بعد", "No scheduled tasks yet")}</p>
            <p className="text-xs mt-1" style={{ color: colors.sub }}>
              {_("أنشئ مهمة لتعمل تلقائياً — أو اطلب من الوكيل في المحادثة", "Create one, or ask the AI agent in chat")}
            </p>
          </div>
        </Card>
      ) : (
        <div className="space-y-3">
          {tasks.map((t) => {
            const lr = t.lastRun;
            const st = lr ? RUN_STATUS[lr.status] : null;
            const isOpen = !!expanded[t.id];
            return (
              <motion.div key={t.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
                <Card>
                  <div className="flex items-center gap-3 p-4">
                    <div className="p-2 rounded-xl shrink-0" style={{ background: t.kind === "agent" ? "#6d28d915" : `${O}12` }}>
                      {t.kind === "agent" ? <Bot className="w-4 h-4" style={{ color: "#7c3aed" }} /> : <Zap className="w-4 h-4" style={{ color: O }} />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold truncate">{t.name}</span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded"
                          style={{ background: t.kind === "agent" ? "#7c3aed18" : `${O}18`, color: t.kind === "agent" ? "#7c3aed" : O }}>
                          {t.kind === "agent" ? _("وكيل", "AGENT") : _("إجراء", "ACTION")}
                        </span>
                        {st && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded"
                            style={{ background: `${st.color}18`, color: st.color }}>
                            <st.icon className="w-3 h-3" />
                            {isAr ? st.ar : st.en}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[11px]" style={{ color: colors.sub }}>
                        <span>{scheduleSummary(t.schedule)}</span>
                        <span className="opacity-40">•</span>
                        <span>{_("التالي:", "Next:")} {fmtNext(t.nextRunAt)}</span>
                      </div>
                    </div>
                    <Switch checked={t.enabled} onCheckedChange={(v) => toggleTask(t, v)}
                      className="data-[state=checked]:bg-orange-500 shrink-0" />
                    <button onClick={() => setEditing(JSON.parse(JSON.stringify(t)))}
                      className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 transition-colors shrink-0">
                      <Pencil className="w-4 h-4" style={{ color: colors.sub }} />
                    </button>
                    <button onClick={() => deleteTask(t)}
                      className="p-2 rounded-lg hover:bg-red-500/10 transition-colors shrink-0">
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </button>
                  </div>

                  {/* Last-run details */}
                  {lr && (
                    <div className="border-t" style={{ borderColor: colors.border }}>
                      <button
                        onClick={() => setExpanded((p) => ({ ...p, [t.id]: !p[t.id] }))}
                        className="w-full flex items-center gap-2 px-4 py-2.5 text-[11px] hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
                        style={{ color: colors.sub }}
                      >
                        <History className="w-3.5 h-3.5" style={{ color: st?.color }} />
                        <span className="font-medium" style={{ color: colors.text }}>{_("آخر تنفيذ", "Last run")}</span>
                        <span>{fmtAgo(lr.finishedAt)}</span>
                        {lr.steps?.length > 0 && (
                          <span className="opacity-60">
                            · {lr.steps.filter((s) => s.status === "success").length}/{lr.steps.length} {_("إجراء", "actions")}
                          </span>
                        )}
                        <ChevronDown className={`w-3.5 h-3.5 ms-auto transition-transform ${isOpen ? "rotate-180" : ""}`} />
                      </button>
                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden">
                            <div className="px-4 pb-4 pt-1 space-y-2">
                              {lr.summary && (
                                <p className="text-[12px] leading-relaxed rounded-lg px-3 py-2 whitespace-pre-wrap"
                                  style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)", color: colors.text }}>
                                  {lr.summary}
                                </p>
                              )}
                              {lr.steps?.length > 0 ? (
                                <div className="space-y-1">
                                  {lr.steps.map((s, i) => (
                                    <div key={i} className="flex items-start gap-2 text-[11px] rounded-lg px-2.5 py-1.5"
                                      style={{ background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.02)" }}>
                                      {s.status === "success"
                                        ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: "#16a34a" }} />
                                        : <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: "#dc2626" }} />}
                                      <div className="min-w-0">
                                        <span className="font-mono font-medium" style={{ color: colors.text }}>{s.action}</span>
                                        {s.detail && <span className="opacity-70" style={{ color: colors.sub }}> — {s.detail}</span>}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                !lr.summary && (
                                  <p className="text-[11px]" style={{ color: colors.sub }}>
                                    {lr.status === "no_action"
                                      ? _("لم يُنفّذ الوكيل أي إجراء في هذا التشغيل", "The agent took no action on this run")
                                      : _("لا توجد تفاصيل إضافية", "No further details")}
                                  </p>
                                )
                              )}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Editor modal */}
      <AnimatePresence>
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
            _={_}
          />
        )}
      </AnimatePresence>
      </div>
    </PageShell>
  );
}


function TaskEditor({ task, channels, isAr, isDark, colors, saving, weekdays, onClose, onSave, _ }: {
  task: Task; channels: any[]; isAr: boolean; isDark: boolean; colors: AppColors; saving: boolean;
  weekdays: string[]; onClose: () => void; onSave: (t: Task) => void; _: (a: string, e: string) => string;
}) {
  const [t, setT] = useState<Task>(task);
  const upd = (patch: Partial<Task>) => setT((p) => ({ ...p, ...patch }));
  const updSched = (patch: Partial<Schedule>) => setT((p) => ({ ...p, schedule: { ...p.schedule, ...patch } }));
  const updParam = (k: string, v: any) => setT((p) => ({ ...p, params: { ...(p.params || {}), [k]: v } }));

  const labelCls = "text-[11px] font-medium mb-1.5 block";
  const inpStyle = { background: isDark ? "rgba(0,0,0,0.2)" : "#fff", border: `1px solid ${colors.border}`, color: colors.text };

  const preset = t.schedule.preset || "daily";

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}>
      <motion.div initial={{ scale: 0.95, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 10 }}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()} dir={isAr ? "rtl" : "ltr"}>
        <Card accent>
          <Hdr icon={Clock} title={t.id ? _("تعديل المهمة", "Edit task") : _("مهمة جديدة", "New task")}
            right={<button onClick={onClose} className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/5"><X className="w-4 h-4" /></button>} />
          <div className="p-5 space-y-4">
            {/* Name */}
            <div>
              <label className={labelCls}>{_("اسم المهمة", "Task name")}</label>
              <Inp value={t.name} style={inpStyle} onChange={(e: any) => upd({ name: e.target.value })} />
            </div>

            {/* Kind toggle */}
            <div>
              <label className={labelCls}>{_("نوع المهمة", "Task kind")}</label>
              <div className="flex rounded-xl overflow-hidden p-0.5" style={{ background: "var(--background)", border: "1px solid var(--border)" }}>
                {(["action", "agent"] as Kind[]).map((k) => (
                  <button key={k} onClick={() => upd({ kind: k })}
                    className="flex-1 py-2 text-xs font-semibold transition-all flex items-center justify-center gap-1.5 rounded-[10px]"
                    style={{ background: t.kind === k ? O : "transparent", color: t.kind === k ? "white" : "var(--muted-foreground)" }}>
                    {k === "action" ? <Zap className="w-3 h-3" /> : <Bot className="w-3 h-3" />}
                    {k === "action" ? _("إجراء جاهز", "Ready action") : _("أمر للوكيل", "Agent command")}
                  </button>
                ))}
              </div>
            </div>

            {/* Recurrence */}
            <div>
              <label className={labelCls}>{_("التكرار", "Recurrence")}</label>
              <CustomSelect
                searchable={false}
                value={preset}
                onChange={(val) => updSched({ preset: val as Preset })}
                options={[
                  { value: "hourly", label: _("كل ساعة", "Hourly") },
                  { value: "daily", label: _("يومياً", "Daily") },
                  { value: "weekly", label: _("أسبوعياً", "Weekly") },
                  { value: "custom", label: _("cron مخصص", "Custom cron") },
                ]}
              />
            </div>

            {/* time / weekday / cron based on preset */}
            {preset === "custom" ? (
              <div>
                <label className={labelCls}>{_("تعبير cron (5 حقول)", "Cron expression (5 fields)")}</label>
                <Inp value={t.schedule.cron || ""} placeholder="0 21 * * *" style={inpStyle}
                  onChange={(e: any) => updSched({ cron: e.target.value })} />
                <p className="text-[10px] mt-1.5 font-mono" style={{ color: colors.sub }}>minute hour day month weekday</p>
              </div>
            ) : preset === "hourly" ? (
              <div>
                <label className={labelCls}>{_("الدقيقة من كل ساعة", "Minute of each hour")}</label>
                <Inp type="number" min={0} max={59} value={parseInt((t.schedule.time || "00:00").split(":")[1]) || 0} style={inpStyle}
                  onChange={(e: any) => updSched({ time: `00:${String(Math.max(0, Math.min(59, +e.target.value || 0))).padStart(2, "0")}` })} />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>{_("الوقت", "Time")}</label>
                  <Inp type="time" value={t.schedule.time || "21:00"} style={inpStyle}
                    onChange={(e: any) => updSched({ time: e.target.value })} />
                </div>
                {preset === "weekly" && (
                  <div>
                    <label className={labelCls}>{_("اليوم", "Weekday")}</label>
                    <CustomSelect
                      searchable={false}
                      value={String(t.schedule.weekday ?? 0)}
                      onChange={(val) => updSched({ weekday: +val })}
                      options={weekdays.map((w, i) => ({ value: String(i), label: w }))}
                    />
                  </div>
                )}
              </div>
            )}

            <div className="h-px" style={{ background: colors.border }} />

            {/* Kind-specific fields */}
            {t.kind === "action" ? (
              <>
                <div>
                  <label className={labelCls}><Play className="w-3 h-3 inline" /> {_("الإجراء", "Action")}</label>
                  <CustomSelect
                    searchable={false}
                    value={t.action || "say"}
                    onChange={(val) => upd({ action: val })}
                    options={COMMON_ACTIONS.map((a) => ({ value: a, label: a }))}
                  />
                </div>
                <div>
                  <label className={labelCls}><Hash className="w-3 h-3 inline" /> {_("القناة", "Channel")}</label>
                  <CustomSelect
                    placeholder={_("— اختر قناة —", "— select channel —")}
                    searchPlaceholder={_("بحث عن قناة...", "Search channels...")}
                    value={t.params?.channelId || ""}
                    onChange={(val) => updParam("channelId", val)}
                    options={channels.map((c) => ({
                      value: c.id,
                      label: `#${c.name}`,
                      icon: <Hash className="w-4 h-4" style={{ color: colors.sub }} />,
                    }))}
                  />
                </div>
                <div>
                  <label className={labelCls}><MessageSquare className="w-3 h-3 inline" /> {_("الرسالة / المحتوى", "Message / content")}</label>
                  <TA rows={3} value={t.params?.message || ""} style={inpStyle}
                    placeholder={_("النص الذي سيُرسل...", "Text to send...")}
                    onChange={(e: any) => updParam("message", e.target.value)} />
                </div>
              </>
            ) : (
              <div>
                <label className={labelCls}><Bot className="w-3 h-3 inline" /> {_("أمر الوكيل (لغة طبيعية)", "Agent prompt (natural language)")}</label>
                <TA rows={4} value={t.prompt || ""} style={inpStyle}
                  placeholder={_("افحص آخر النشاط وأرسل تقريراً لصاحب السيرفر في الخاص", "Check recent activity and DM a report to the owner")}
                  onChange={(e: any) => upd({ prompt: e.target.value })} />
                <p className="text-[10px] mt-1.5" style={{ color: colors.sub }}>
                  {_("ينفذها الوكيل بكامل أدواته — يستهلك رصيد الذكاء الاصطناعي في كل تشغيل", "Runs via the agent with all its tools — consumes AI budget each run")}
                </p>
              </div>
            )}

            {/* Enabled + Save */}
            <div className="flex items-center justify-between pt-2">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <Switch checked={t.enabled} onCheckedChange={(v) => upd({ enabled: v })} className="data-[state=checked]:bg-orange-500" />
                {_("مفعّلة", "Enabled")}
              </label>
              <button onClick={() => onSave(t)} disabled={saving}
                className="inline-flex items-center gap-2 px-4 h-10 rounded-xl text-sm font-semibold text-white transition-all disabled:opacity-40"
                style={{ background: O }}>
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {_("حفظ", "Save")}
              </button>
            </div>
          </div>
        </Card>
      </motion.div>
    </motion.div>
  );
}