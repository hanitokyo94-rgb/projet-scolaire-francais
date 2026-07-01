import { useState, useEffect, useMemo, useRef } from "react";
import { useParams } from "wouter";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import { usePermissions } from "@/hooks/use-permissions";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { Switch } from "@/components/ui/switch";
import { SmartTextarea } from "@/components/ui/smart-textarea";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { createPortal } from "react-dom";
import {
  ClipboardList, Plus, Trash2, ShieldCheck, Users, Settings2,
  Send, ChevronDown, Check, Loader2, Search, Hash,
  Lock, UserCheck, UserX, MessageSquare, AlertCircle,
  FileText, Sparkles, Save,
} from "lucide-react";

const O = "#E8380D";

interface Question {
  id: string;
  text: string;
  type: "short" | "long";
  required: boolean;
}

interface Panel {
  id: string;
  name: string;
  channelId: string;
  reviewChannelId: string;
  managerRoles: string[];
  requiredRoles: string[];
  ignoredRoles: string[];
  addRolesOnAccept: string[];
  removeRolesOnAccept: string[];
  addRolesOnReject: string[];
  dmMessageOnAccept: string;
  dmMessageOnReject: string;
  blockAfterReject: boolean;
  blockAfterAccept: boolean;
  buttonLabel: string;
  buttonEmoji: string;
  questions: Question[];
}

const PLACEHOLDERS = [
  { value: "{user}", descAr: "منشن العضو المتقدم", descEn: "Applicant mention" },
  { value: "{server}", descAr: "اسم السيرفر", descEn: "Server name" },
  { value: "{panel}", descAr: "اسم التقديم", descEn: "Application panel name" },
  { value: "{manager}", descAr: "منشن المسؤول", descEn: "Manager mention" },
  { value: "{reason}", descAr: "سبب الرفض", descEn: "Rejection reason" },
];

// ─── CustomSelect — identical pattern to ServerLogs ────────────────────────
interface SelectOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

function CustomSelect({
  value, onChange, options, disabled, placeholder,
  searchable = true, searchPlaceholder, emptyLabel, isAr,
}: {
  value: string; onChange: (val: string) => void; options: SelectOption[];
  disabled?: boolean; placeholder?: string; searchable?: boolean;
  searchPlaceholder?: string; emptyLabel?: string; isAr?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const selected = options.find((o) => o.value === value);
  const filtered = useMemo(() => {
    if (!query.trim()) return options;
    return options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()));
  }, [options, query]);

  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < 320 && rect.top > 320;
    setCoords({ top: openUpward ? rect.top - 328 : rect.bottom + 8, left: rect.left, width: rect.width });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const h = () => updatePosition();
    window.addEventListener("scroll", h, true);
    window.addEventListener("resize", h);
    return () => { window.removeEventListener("scroll", h, true); window.removeEventListener("resize", h); };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (triggerRef.current?.contains(e.target as Node) || panelRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => { document.removeEventListener("mousedown", handleClick); document.removeEventListener("keydown", handleKey); };
  }, [open]);

  useEffect(() => {
    if (open && searchable) requestAnimationFrame(() => searchRef.current?.focus());
    if (!open) setQuery("");
  }, [open, searchable]);

  return (
    <>
      <button ref={triggerRef} type="button" disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={[
          "group w-full flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold outline-none transition-all",
          "bg-[var(--app-surface-hover)] text-[var(--app-text)]",
          disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer hover:border-[#E8380D]/50",
          open ? "border-[#E8380D] ring-2 ring-[#E8380D]/15" : "border-[var(--app-border)]",
        ].join(" ")}>
        <span className="flex items-center gap-2 min-w-0 truncate">
          {selected?.icon}
          <span className={`truncate ${!selected ? "text-[var(--app-muted)] font-normal" : ""}`}>
            {selected ? selected.label : (placeholder ?? "")}
          </span>
        </span>
        <ChevronDown className={`w-4 h-4 flex-shrink-0 text-[var(--app-muted)] transition-transform duration-200 ${open ? "rotate-180 text-[#E8380D]" : ""}`} />
      </button>

      {open && createPortal(
        <AnimatePresence>
          <motion.div ref={panelRef}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            style={{ position: "fixed", top: coords.top, left: coords.left, width: coords.width, zIndex: 9999 }}
            className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] shadow-2xl shadow-black/30 overflow-hidden flex flex-col">
            {searchable && (
              <div className="p-2 border-b border-[var(--app-border)] flex-shrink-0">
                <div className="relative">
                  <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 left-3 text-[var(--app-muted)]" />
                  <input ref={searchRef} value={query} onChange={(e) => setQuery(e.target.value)}
                    placeholder={searchPlaceholder ?? (isAr ? "بحث..." : "Search...")}
                    className="w-full bg-[var(--app-surface-hover)] border border-[var(--app-border)] rounded-lg pl-9 pr-3 py-2 text-sm text-[var(--app-text)] outline-none focus:border-[#E8380D]/50" />
                </div>
              </div>
            )}
            <div className="overflow-y-auto py-1.5 px-1.5 max-h-[260px]">
              {filtered.length === 0 ? (
                <div className="px-3 py-6 text-center text-xs text-[var(--app-muted)]">
                  {emptyLabel ?? (isAr ? "لا توجد نتائج" : "No results found")}
                </div>
              ) : (
                filtered.map((opt) => {
                  const isSel = opt.value === value;
                  return (
                    <button key={opt.value || "__none__"} type="button" disabled={opt.disabled}
                      onClick={() => { if (opt.disabled) return; onChange(opt.value); setOpen(false); }}
                      className={[
                        "w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-left transition-colors mb-0.5",
                        isSel ? "bg-[#E8380D] text-white" : opt.disabled ? "opacity-40 cursor-not-allowed text-[var(--app-text)]" : "text-[var(--app-text)] hover:bg-[var(--app-surface-hover)]",
                      ].join(" ")}>
                      <span className="flex items-center gap-2 min-w-0 flex-1 truncate">{opt.icon}<span className="truncate">{opt.label}</span></span>
                      {isSel && <Check className="w-4 h-4 flex-shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}

// ─── RolePill ──────────────────────────────────────────────────────────────
function RolePill({ id, name, onRemove, variant = "default", readOnly }: {
  id: string; name?: string; onRemove: () => void;
  variant?: "default" | "green" | "red" | "muted"; readOnly?: boolean;
}) {
  const cls = {
    default: "bg-[#E8380D]/10 border-[#E8380D]/25 text-[#E8380D]",
    green: "bg-emerald-500/10 border-emerald-500/25 text-emerald-400",
    red: "bg-red-500/10 border-red-500/25 text-red-400",
    muted: "bg-[var(--app-surface-hover)] border-[var(--app-border)] text-[var(--app-muted)]",
  }[variant];
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border text-xs font-semibold ${cls}`}>
      @{name ?? id}
      {!readOnly && (
        <button type="button" onClick={onRemove}
          className="opacity-50 hover:opacity-100 transition-opacity ml-0.5 leading-none">
          <svg width="8" height="8" viewBox="0 0 8 8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M1 1l6 6M7 1l-6 6" />
          </svg>
        </button>
      )}
    </span>
  );
}

// ─── MultiRolePicker ───────────────────────────────────────────────────────
function MultiRolePicker({ label, desc, roles, selected, onChange, variant = "default", isAr, readOnly }: {
  label: string; desc?: string; roles: { id: string; name: string }[];
  selected: string[]; onChange: (ids: string[]) => void;
  variant?: "default" | "green" | "red" | "muted"; isAr?: boolean; readOnly?: boolean;
}) {
  return (
    <div className="space-y-2">
      <div>
        <label className="text-[11px] font-semibold text-[var(--app-text)] block">{label}</label>
        {desc && <p className="text-[10px] text-[var(--app-muted)] mt-0.5">{desc}</p>}
      </div>
      {!readOnly && (
        <CustomSelect value="" isAr={isAr}
          onChange={(val) => { if (val && !selected.includes(val)) onChange([...selected, val]); }}
          placeholder={isAr ? "إضافة رتبة..." : "Add role..."}
          options={roles.filter((r) => !selected.includes(r.id)).map((r) => ({ value: r.id, label: r.name }))} />
      )}
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selected.map((rId) => {
            const r = roles.find((x) => x.id === rId);
            return (
              <RolePill key={rId} id={rId} name={r?.name} variant={variant}
                onRemove={() => onChange(selected.filter((id) => id !== rId))} readOnly={readOnly} />
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── SectionCard — same as ServerLogs card pattern ─────────────────────────
function SectionCard({ icon: Icon, title, children, accent }: {
  icon: React.ElementType; title: string; children: React.ReactNode; accent?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] overflow-hidden"
      style={{ boxShadow: accent ? `inset 0 2px 0 0 ${O}` : undefined }}>
      <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-[var(--app-border)]">
        <div className="p-1.5 rounded-lg shrink-0" style={{ background: `${O}12` }}>
          <Icon className="w-3.5 h-3.5" style={{ color: O }} />
        </div>
        <h3 className="text-sm font-semibold text-[var(--app-text)]">{title}</h3>
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

// ─── Main Export ───────────────────────────────────────────────────────────
export default function ApplicationsPage() {
  const { guildId } = useParams<{ guildId: string }>();
  const { toast } = useToast();
  const perms = usePermissions(guildId);
  const readOnly = !perms.canManage("manage_applications");

  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const isAr = lang === "ar";
  const _ = (ar: string, en: string) => (isAr ? ar : en);
  useEffect(() => {
    const h = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", h as EventListener);
    return () => window.removeEventListener("lang-change", h as EventListener);
  }, []);

  const [panels, setPanels] = useState<Panel[]>([]);
  const [channels, setChannels] = useState<{ id: string; name: string }[]>([]);
  const [roles, setRoles] = useState<{ id: string; name: string }[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSendingPanel, setIsSendingPanel] = useState<string | null>(null);
  const [activePanelId, setActivePanelId] = useState<string | null>(null);

  const activePanel = useMemo(
    () => panels.find((p) => p.id === activePanelId) || null,
    [panels, activePanelId]
  );

  function authHeaders() {
    const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
    return { Authorization: `Bearer ${session.token}` };
  }

  useEffect(() => {
    if (!guildId) return;
    let cancelled = false;
    (async () => {
      setIsLoading(true);
      try {
        const [configRes, channelsRes, rolesRes] = await Promise.all([
          axios.get(`/api/applications/${guildId}`, { headers: authHeaders() }),
          axios.get(`/api/guilds/${guildId}/channels`, { headers: authHeaders() }),
          axios.get(`/api/guilds/${guildId}/roles`, { headers: authHeaders() }),
        ]);
        if (cancelled) return;
        const ps = configRes.data.panels || [];
        setPanels(ps);
        if (ps.length > 0) setActivePanelId(ps[0].id);
        const chs = channelsRes.data.channels || channelsRes.data || [];
        setChannels(chs.filter((c: any) => c.type === 0 || c.type === 5));
        setRoles(rolesRes.data.roles || rolesRes.data || []);
      } catch (err: any) {
        toast({ variant: "destructive", title: _("خطأ في التحميل", "Failed to load"), description: err.message });
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [guildId]);

  const handleSave = async (updatedPanels: Panel[]) => {
    if (readOnly) return;
    try {
      setIsSaving(true);
      const res = await axios.post(
        "/api/applications/update",
        { guildId, settings: { panels: updatedPanels } },
        { headers: authHeaders() }
      );
      setPanels(res.data.config.panels);
      toast({ title: _("تم الحفظ بنجاح", "Settings saved successfully") });
    } catch (err: any) {
      toast({ variant: "destructive", title: _("خطأ في الحفظ", "Save failed"), description: err.message });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendPanel = async (panelId: string) => {
    if (readOnly) return;
    try {
      setIsSendingPanel(panelId);
      await axios.post("/api/applications/send-panel", { guildId, panelId }, { headers: authHeaders() });
      toast({ title: _("تم إرسال اللوحة", "Panel sent successfully") });
    } catch (err: any) {
      toast({ variant: "destructive", title: _("خطأ في الإرسال", "Send failed"), description: err.message });
    } finally {
      setIsSendingPanel(null);
    }
  };

  const addPanel = () => {
    if (readOnly) return;
    const newPanel: Panel = {
      id: "panel_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      name: _("تقديم جديد", "New Application"),
      channelId: "", reviewChannelId: "",
      managerRoles: [], requiredRoles: [], ignoredRoles: [],
      addRolesOnAccept: [], removeRolesOnAccept: [], addRolesOnReject: [],
      dmMessageOnAccept: "", dmMessageOnReject: "",
      blockAfterReject: false, blockAfterAccept: false,
      buttonLabel: _("تقديم", "Apply"),
      buttonEmoji: "",
      questions: [
        { id: "q_1", text: _("الاسم الكامل", "Full Name"), type: "short", required: true },
        { id: "q_2", text: _("لماذا تريد الانضمام؟", "Why do you want to join?"), type: "long", required: true },
      ],
    };
    const updated = [...panels, newPanel];
    setPanels(updated);
    setActivePanelId(newPanel.id);
    handleSave(updated);
  };

  const deletePanel = (id: string) => {
    if (readOnly) return;
    const updated = panels.filter((p) => p.id !== id);
    setPanels(updated);
    if (activePanelId === id) setActivePanelId(updated[0]?.id || null);
    handleSave(updated);
  };

  const updateActivePanel = (key: keyof Panel, value: any) => {
    if (readOnly || !activePanel) return;
    setPanels(panels.map((p) => (p.id === activePanel.id ? { ...p, [key]: value } : p)));
  };

  const addQuestion = () => {
    if (readOnly || !activePanel || activePanel.questions.length >= 5) return;
    updateActivePanel("questions", [
      ...activePanel.questions,
      {
        id: "q_" + Math.random().toString(36).slice(2, 6),
        text: _("سؤال جديد", "New Question"),
        type: "short",
        required: true,
      },
    ]);
  };

  const updateQuestion = (qId: string, key: keyof Question, value: any) => {
    if (readOnly || !activePanel) return;
    updateActivePanel("questions", activePanel.questions.map((q) => (q.id === qId ? { ...q, [key]: value } : q)));
  };

  const deleteQuestion = (qId: string) => {
    if (readOnly || !activePanel) return;
    updateActivePanel("questions", activePanel.questions.filter((q) => q.id !== qId));
  };

  const labelCls = "text-[11px] font-medium text-[var(--app-muted)] block mb-1.5";
  const inputCls =
    "w-full h-10 rounded-xl px-3.5 text-sm outline-none transition-all " +
    "focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500/40 " +
    "border border-[var(--app-border)] bg-[var(--app-surface-hover)] text-[var(--app-text)]";

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-[#E8380D]" />
      </div>
    );
  }

  return (
    <div
      className={`p-6 max-w-6xl mx-auto space-y-6 ${isAr ? "rtl" : "ltr"}`}
      style={{ textAlign: isAr ? "right" : "left" }}
    >
      {readOnly && <ReadOnlyBanner />}

      {/* ── Header (matches ServerLogs header style) ── */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] p-6">
        <div className="flex items-start gap-4">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0"
            style={{ background: `${O}12` }}
          >
            <ClipboardList className="w-6 h-6" style={{ color: O }} />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-[var(--app-text)] tracking-tight">
              {_("نظام التقديمات", "Applications System")}
            </h1>
            <p className="text-[var(--app-muted)] text-sm mt-1 max-w-xl leading-relaxed">
              {_(
                "أنشئ وأدر نماذج تقديمات متعددة مع أسئلة مخصصة وقنوات مراجعة وإجراءات قبول/رفض آلية.",
                "Create and manage multiple application forms with custom questions, review channels, and automated accept/reject actions."
              )}
            </p>
          </div>
        </div>
        {!readOnly && (
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={addPanel}
              className="inline-flex items-center gap-2 px-4 h-10 rounded-xl text-sm font-semibold border border-[var(--app-border)] bg-[var(--app-surface-hover)] text-[var(--app-text)] hover:border-[#E8380D]/40 transition-all"
            >
              <Plus className="w-4 h-4" />
              {_("لوحة جديدة", "New Panel")}
            </button>
            <button
              type="button"
              onClick={() => handleSave(panels)}
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-4 h-10 rounded-xl text-sm font-semibold text-white transition-all disabled:opacity-50"
              style={{ background: O }}
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {_("حفظ", "Save")}
            </button>
          </div>
        )}
      </div>

      {/* ── Empty State ── */}
      {panels.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="py-20 text-center rounded-2xl border border-dashed border-[var(--app-border)] bg-[var(--app-surface)] flex flex-col items-center gap-4"
        >
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center" style={{ background: `${O}10` }}>
            <ClipboardList className="w-7 h-7" style={{ color: O }} />
          </div>
          <div>
            <h2 className="text-base font-bold text-[var(--app-text)]">
              {_("لا توجد لوحات تقديم", "No Application Panels")}
            </h2>
            <p className="text-sm text-[var(--app-muted)] mt-1">
              {_("أنشئ لوحتك الأولى للبدء في استقبال الطلبات.", "Create your first panel to start receiving applications.")}
            </p>
          </div>
          {!readOnly && (
            <button
              type="button"
              onClick={addPanel}
              className="inline-flex items-center gap-2 px-5 h-10 rounded-xl text-sm font-semibold text-white"
              style={{ background: O }}
            >
              <Plus className="w-4 h-4" />
              {_("إنشاء لوحة تقديم", "Create Panel")}
            </button>
          )}
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

          {/* ── Panels Sidebar (3 cols) ── */}
          <div className="lg:col-span-3">
            <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--app-border)]">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--app-muted)]">
                  {_("اللوحات المتاحة", "Available Panels")}
                </p>
              </div>
              <div className="p-2 space-y-0.5">
                {panels.map((p) => {
                  const active = p.id === activePanelId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setActivePanelId(p.id)}
                      className={[
                        "group w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all duration-150",
                        active
                          ? "bg-[#E8380D]/10 text-[var(--app-text)]"
                          : "hover:bg-[var(--app-surface-hover)] text-[var(--app-muted)]",
                      ].join(" ")}
                      style={{ borderLeft: active ? `2px solid ${O}` : "2px solid transparent" }}
                    >
                      <ClipboardList
                        className={`w-4 h-4 flex-shrink-0 ${active ? "text-[#E8380D]" : ""}`}
                      />
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-semibold truncate ${active ? "text-[var(--app-text)]" : ""}`}>
                          {p.name}
                        </p>
                        <p className="text-[10px] text-[var(--app-muted)] truncate">
                          {p.questions.length} {_("أسئلة", "questions")}
                        </p>
                      </div>
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); deletePanel(p.id); }}
                          className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-red-400 hover:bg-red-500/10 transition-all flex-shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </button>
                  );
                })}
              </div>
              {!readOnly && (
                <div className="p-2 border-t border-[var(--app-border)]">
                  <button
                    type="button"
                    onClick={addPanel}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[var(--app-muted)] hover:bg-[var(--app-surface-hover)] hover:text-[var(--app-text)] transition-all"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {_("إضافة لوحة", "Add Panel")}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* ── Panel Editor (9 cols) ── */}
          {activePanel ? (
            <div className="lg:col-span-9 space-y-4">

              {/* Toolbar */}
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[var(--app-text)]">{activePanel.name}</h2>
                  <p className="text-xs text-[var(--app-muted)]">
                    {_("تعديل إعدادات هذه اللوحة", "Edit this panel's settings")}
                  </p>
                </div>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => handleSendPanel(activePanel.id)}
                    disabled={isSendingPanel !== null}
                    className="inline-flex items-center gap-2 px-3.5 h-9 rounded-xl text-xs font-semibold border border-[#E8380D]/30 text-[#E8380D] hover:bg-[#E8380D]/10 transition-all disabled:opacity-50"
                  >
                    {isSendingPanel === activePanel.id
                      ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      : <Send className="w-3.5 h-3.5" />}
                    {_("إرسال اللوحة للقناة", "Send Panel to Channel")}
                  </button>
                )}
              </div>

              {/* ── Card 1: General Settings ── */}
              <SectionCard icon={Settings2} title={_("الإعدادات العامة", "General Settings")} accent>
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className={labelCls}>{_("اسم اللوحة", "Panel Name")}</label>
                      <input
                        value={activePanel.name}
                        onChange={(e) => updateActivePanel("name", e.target.value)}
                        className={inputCls}
                        placeholder={_("مثال: تقديم للإدارة", "e.g. Staff Application")}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>
                        <Hash className="w-3 h-3 inline mr-1 opacity-60" />
                        {_("قناة نشر رسالة التقديم", "Apply Channel")}
                      </label>
                      <CustomSelect
                        isAr={isAr}
                        value={activePanel.channelId || ""}
                        onChange={(val) => updateActivePanel("channelId", val)}
                        placeholder={_("اختر قناة...", "Select channel...")}
                        options={channels.map((c) => ({
                          value: c.id,
                          label: `# ${c.name}`,
                          icon: <Hash className="w-4 h-4 text-[var(--app-muted)]" />,
                        }))}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className={labelCls}>
                        <Hash className="w-3 h-3 inline mr-1 opacity-60" />
                        {_("قناة مراجعة التقديمات", "Review Channel")}
                      </label>
                      <CustomSelect
                        isAr={isAr}
                        value={activePanel.reviewChannelId || ""}
                        onChange={(val) => updateActivePanel("reviewChannelId", val)}
                        placeholder={_("اختر قناة...", "Select channel...")}
                        options={channels.map((c) => ({
                          value: c.id,
                          label: `# ${c.name}`,
                          icon: <Hash className="w-4 h-4 text-[var(--app-muted)]" />,
                        }))}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>{_("نص زر التقديم + إيموجي", "Apply Button Label + Emoji")}</label>
                      <div className="flex gap-2">
                        <EmojiPicker
                          guildId={guildId || ""}
                          isAr={isAr}
                          onSelect={(emoji) => updateActivePanel("buttonEmoji", emoji)}
                          triggerClassName="h-10 w-10 flex-shrink-0 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-hover)] text-base"
                          placeholderText={activePanel.buttonEmoji || "🎯"}
                        />
                        <input
                          value={activePanel.buttonLabel}
                          onChange={(e) => updateActivePanel("buttonLabel", e.target.value)}
                          className={inputCls + " flex-1"}
                          placeholder={_("تقديم", "Apply")}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </SectionCard>

              {/* ── Card 2: Roles & Permissions ── */}
              <SectionCard icon={Users} title={_("الرتب والصلاحيات", "Roles & Permissions")}>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <MultiRolePicker
                    label={_("مسؤولو المراجعة", "Reviewers")}
                    desc={_("يملكون صلاحية القبول والرفض", "Can accept & reject")}
                    roles={roles} selected={activePanel.managerRoles}
                    onChange={(ids) => updateActivePanel("managerRoles", ids)}
                    variant="default" isAr={isAr} readOnly={readOnly}
                  />
                  <MultiRolePicker
                    label={_("مسموح لهم بالتقديم", "Allowed to Apply")}
                    desc={_("فارغ = الجميع مسموح", "Empty = everyone")}
                    roles={roles} selected={activePanel.requiredRoles}
                    onChange={(ids) => updateActivePanel("requiredRoles", ids)}
                    variant="green" isAr={isAr} readOnly={readOnly}
                  />
                  <MultiRolePicker
                    label={_("محظورون من التقديم", "Blocked from Applying")}
                    desc={_("لا يمكنهم فتح النموذج", "Cannot open the modal")}
                    roles={roles} selected={activePanel.ignoredRoles}
                    onChange={(ids) => updateActivePanel("ignoredRoles", ids)}
                    variant="red" isAr={isAr} readOnly={readOnly}
                  />
                </div>
              </SectionCard>

              {/* ── Card 3: Accept & Reject Actions ── */}
              <SectionCard icon={UserCheck} title={_("إجراءات القبول والرفض", "Accept & Reject Actions")}>
                <div className="space-y-5">

                  {/* On Accept */}
                  <div>
                    <p className="text-[11px] font-bold text-emerald-400 flex items-center gap-1.5 mb-3">
                      <UserCheck className="w-3.5 h-3.5" />
                      {_("عند القبول", "On Accept")}
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <MultiRolePicker
                        label={_("رتب تُضاف للمقبول", "Add Roles on Accept")}
                        roles={roles} selected={activePanel.addRolesOnAccept}
                        onChange={(ids) => updateActivePanel("addRolesOnAccept", ids)}
                        variant="green" isAr={isAr} readOnly={readOnly}
                      />
                      <MultiRolePicker
                        label={_("رتب تُزال من المقبول", "Remove Roles on Accept")}
                        roles={roles} selected={activePanel.removeRolesOnAccept}
                        onChange={(ids) => updateActivePanel("removeRolesOnAccept", ids)}
                        variant="muted" isAr={isAr} readOnly={readOnly}
                      />
                    </div>
                  </div>

                  <div className="border-t border-[var(--app-border)]" />

                  {/* On Reject */}
                  <div>
                    <p className="text-[11px] font-bold text-red-400 flex items-center gap-1.5 mb-3">
                      <UserX className="w-3.5 h-3.5" />
                      {_("عند الرفض", "On Reject")}
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <MultiRolePicker
                        label={_("رتب تُضاف للمرفوض", "Add Roles on Reject")}
                        desc={_("مثال: سبق التقديم", "e.g. Already Applied")}
                        roles={roles} selected={activePanel.addRolesOnReject}
                        onChange={(ids) => updateActivePanel("addRolesOnReject", ids)}
                        variant="red" isAr={isAr} readOnly={readOnly}
                      />
                      <div className="space-y-2">
                        <label className="text-[11px] font-semibold text-[var(--app-text)] block">
                          {_("قيود إعادة التقديم", "Re-apply Restrictions")}
                        </label>
                        <div
                          className="flex items-center justify-between px-4 py-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-hover)] cursor-pointer hover:bg-[var(--app-surface-hover)]/80 transition-colors"
                          onClick={() => updateActivePanel("blockAfterAccept", !activePanel.blockAfterAccept)}
                        >
                          <div>
                            <p className="text-sm font-medium text-[var(--app-text)]">
                              {_("منع بعد القبول", "Block After Accept")}
                            </p>
                            <p className="text-[10px] text-[var(--app-muted)]">
                              {_("المقبولون لا يعيدون التقديم", "Accepted can't reapply")}
                            </p>
                          </div>
                          <Switch
                            checked={activePanel.blockAfterAccept}
                            onCheckedChange={(val) => updateActivePanel("blockAfterAccept", val)}
                            className="data-[state=checked]:bg-orange-500"
                            onClick={(e) => e.stopPropagation()}
                          />
                        </div>
                        <div
                          className="flex items-center justify-between px-4 py-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-hover)] cursor-pointer hover:bg-[var(--app-surface-hover)]/80 transition-colors"
                          onClick={() => updateActivePanel("blockAfterReject", !activePanel.blockAfterReject)}
                        >
                          <div>
                            <p className="text-sm font-medium text-[var(--app-text)]">
                              {_("منع بعد الرفض", "Block After Reject")}
                            </p>
                            <p className="text-[10px] text-[var(--app-muted)]">
                              {_("المرفوضون لا يعيدون التقديم", "Rejected can't reapply")}
                            </p>
                          </div>
                          <Switch
                            checked={activePanel.blockAfterReject}
                            onCheckedChange={(val) => updateActivePanel("blockAfterReject", val)}
                            className="data-[state=checked]:bg-orange-500"
                            onClick={(e) => e.stopPropagation()}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-[var(--app-border)]" />

                  {/* DM Messages */}
                  <div>
                    <p className="text-[11px] font-bold text-[var(--app-muted)] flex items-center gap-1.5 mb-3">
                      <MessageSquare className="w-3.5 h-3.5" />
                      {_("رسائل DM للأعضاء", "Member DM Notifications")}
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className={labelCls}>{_("رسالة القبول (DM)", "Acceptance DM")}</label>
                        <SmartTextarea
                          value={activePanel.dmMessageOnAccept}
                          onChange={(val) => updateActivePanel("dmMessageOnAccept", val)}
                          placeholder={_("تهانينا! تم قبول طلبك في {panel}.", "Congrats! Your {panel} application was accepted.")}
                          rows={3}
                          placeholders={PLACEHOLDERS}
                          isAr={isAr}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>{_("رسالة الرفض (DM)", "Rejection DM")}</label>
                        <SmartTextarea
                          value={activePanel.dmMessageOnReject}
                          onChange={(val) => updateActivePanel("dmMessageOnReject", val)}
                          placeholder={_("نأسف، تم رفض طلبك في {panel}.", "Sorry, your {panel} application was rejected.")}
                          rows={3}
                          placeholders={PLACEHOLDERS}
                          isAr={isAr}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap mt-3 p-3 rounded-xl bg-[var(--app-surface-hover)] border border-[var(--app-border)]">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 text-[var(--app-muted)]" />
                      <span className="text-[10px] text-[var(--app-muted)]">
                        {_("المتغيرات المتاحة:", "Available placeholders:")}
                      </span>
                      {PLACEHOLDERS.map((ph) => (
                        <code
                          key={ph.value}
                          className="text-[10px] px-1.5 py-0.5 rounded font-mono cursor-default"
                          style={{ background: `${O}12`, color: O, border: `1px solid ${O}22` }}
                        >
                          {ph.value}
                        </code>
                      ))}
                    </div>
                  </div>
                </div>
              </SectionCard>

              {/* ── Card 4: Questions Builder ── */}
              <SectionCard
                icon={FileText}
                title={_(
                  `أسئلة النموذج (${activePanel.questions.length}/5)`,
                  `Form Questions (${activePanel.questions.length}/5)`
                )}
              >
                <div className="space-y-3">
                  {activePanel.questions.length === 0 ? (
                    <div className="py-10 text-center rounded-xl bg-[var(--app-surface-hover)] border border-dashed border-[var(--app-border)]">
                      <Sparkles className="w-5 h-5 mx-auto mb-2 text-[var(--app-muted)]" />
                      <p className="text-sm text-[var(--app-muted)]">
                        {_("لا توجد أسئلة. أضف سؤالاً للبدء.", "No questions yet. Add one to get started.")}
                      </p>
                    </div>
                  ) : (
                    <AnimatePresence>
                      {activePanel.questions.map((q, idx) => (
                        <motion.div
                          key={q.id}
                          layout
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.97 }}
                          transition={{ duration: 0.15 }}
                          className="flex items-start gap-3 p-4 rounded-xl bg-[var(--app-surface-hover)] border border-[var(--app-border)]"
                        >
                          <div
                            className="w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 text-xs font-bold"
                            style={{ background: `${O}12`, color: O }}
                          >
                            {idx + 1}
                          </div>
                          <div className="flex-1 space-y-2.5">
                            <input
                              value={q.text}
                              onChange={(e) => updateQuestion(q.id, "text", e.target.value)}
                              className={inputCls}
                              placeholder={_("اكتب السؤال هنا...", "Enter question text...")}
                            />
                            <div className="flex gap-2 flex-wrap">
                              <div style={{ width: 155 }}>
                                <CustomSelect
                                  isAr={isAr}
                                  value={q.type}
                                  onChange={(val) => updateQuestion(q.id, "type", val)}
                                  searchable={false}
                                  options={[
                                    { value: "short", label: _("إجابة قصيرة", "Short Answer") },
                                    { value: "long", label: _("فقرة طويلة", "Long Paragraph") },
                                  ]}
                                />
                              </div>
                              <div style={{ width: 130 }}>
                                <CustomSelect
                                  isAr={isAr}
                                  value={q.required ? "required" : "optional"}
                                  onChange={(val) => updateQuestion(q.id, "required", val === "required")}
                                  searchable={false}
                                  options={[
                                    { value: "required", label: _("إجباري", "Required"), icon: <Lock className="w-3 h-3" /> },
                                    { value: "optional", label: _("اختياري", "Optional") },
                                  ]}
                                />
                              </div>
                            </div>
                          </div>
                          {!readOnly && (
                            <button
                              type="button"
                              onClick={() => deleteQuestion(q.id)}
                              className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/10 transition-all flex-shrink-0 mt-0.5"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  )}

                  {!readOnly && activePanel.questions.length < 5 && (
                    <button
                      type="button"
                      onClick={addQuestion}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold text-[var(--app-muted)] border border-dashed border-[var(--app-border)] hover:border-[#E8380D]/40 hover:text-[var(--app-text)] transition-all"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {_("إضافة سؤال", "Add Question")}
                      <span className="opacity-50">
                        ({5 - activePanel.questions.length} {_("متبقية", "remaining")})
                      </span>
                    </button>
                  )}
                </div>
              </SectionCard>

            </div>
          ) : (
            <div className="lg:col-span-9 flex items-center justify-center py-20 rounded-2xl border border-dashed border-[var(--app-border)] bg-[var(--app-surface)]">
              <p className="text-sm text-[var(--app-muted)]">
                {_("اختر لوحة من القائمة للبدء.", "Select a panel from the list to start editing.")}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
