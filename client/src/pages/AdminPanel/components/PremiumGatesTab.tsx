import { useEffect, useMemo, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { Calendar, Clock, RotateCcw, Save, Sparkles, Trash2 } from "@/components/ui/glass-icons";
import { useAdminApi } from "../hooks/useAdminApi";
import { useToast } from "@/hooks/use-toast";
import {
  GATE_PAGES,
  GATE_FEATURES,
  GATE_LIMITS,
  EMPTY_GATES_CONFIG,
  type PremiumGatesConfig,
  type PremiumEvent,
  type GateMode,
} from "@/lib/premium-gates-types";

const MODE_LABELS: Record<GateMode, { ar: string; en: string; cls: string }> = {
  default: { ar: "افتراضي",    en: "Default", cls: "bg-white/5 text-[var(--ap-muted)] border-white/10" },
  free:    { ar: "مجانية للجميع", en: "Free for all", cls: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" },
  pro:     { ar: "PRO فقط",    en: "PRO only",    cls: "bg-amber-500/10 text-amber-400 border-amber-500/30" },
  max:     { ar: "MAX فقط",    en: "MAX only",    cls: "bg-fuchsia-500/10 text-fuchsia-400 border-fuchsia-500/30" },
};

function eventStatus(e: PremiumEvent): { label: string; cls: string; live: boolean } {
  const now = Date.now();
  const s = Date.parse(e.startAt);
  const en = Date.parse(e.endAt);
  if (!e.enabled) return { label: "متوقف", cls: "bg-white/5 text-[var(--ap-muted)]", live: false };
  if (now < s) return { label: "قادم", cls: "bg-sky-500/10 text-sky-400", live: false };
  if (now > en) return { label: "منتهي", cls: "bg-white/5 text-[var(--ap-muted)]", live: false };
  return { label: "نشط الآن", cls: "bg-emerald-500/15 text-emerald-400 animate-pulse", live: true };
}

function fmt(iso: string) {
  try { return new Date(iso).toLocaleString("ar", { dateStyle: "medium", timeStyle: "short" }); }
  catch { return iso; }
}

function toLocalInput(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function PremiumGatesTab() {
  const api = useAdminApi();
  const { toast } = useToast();
  const { data, isLoading } = api.usePremiumGatesConfig();

  const [cfg, setCfg] = useState<PremiumGatesConfig>(EMPTY_GATES_CONFIG);
  const [dirty, setDirty] = useState(false);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({
    name: "",
    startAt: "",
    endAt: "",
    scopeMode: "all" as "all" | "custom",
    pages: [] as string[],
    features: [] as string[],
  });

  useEffect(() => {
    if (data) { setCfg({ ...EMPTY_GATES_CONFIG, ...data }); setDirty(false); }
  }, [data]);

  const setPages = (k: string, v: GateMode) => {
    setCfg((c) => {
      const pages = { ...c.pages };
      if (v === "default") delete pages[k]; else pages[k] = v;
      return { ...c, pages };
    });
    setDirty(true);
  };

  const setFeature = (k: string, v: GateMode) => {
    setCfg((c) => {
      const features = { ...c.features };
      if (v === "default") delete features[k]; else features[k] = v;
      return { ...c, features };
    });
    setDirty(true);
  };

  const setLimit = (k: string, v: number) => {
    setCfg((c) => {
      const limits = { ...c.limits };
      if (!v || v === 0 || v === GATE_LIMITS.find((l) => l.key === k)?.builtin) delete limits[k];
      else limits[k] = v;
      return { ...c, limits };
    });
    setDirty(true);
  };

  const addEvent = () => {
    if (!draft.name || !draft.startAt || !draft.endAt) {
      toast({ variant: "destructive", title: "أكمل بيانات الإيفنت", description: "الاسم والتاريخين مطلوبون." });
      return;
    }
    if (Date.parse(draft.endAt) <= Date.parse(draft.startAt)) {
      toast({ variant: "destructive", title: "تاريخ النهاية لازم يكون بعد البداية" });
      return;
    }
    const ev: PremiumEvent = {
      id: `ev_${Date.now().toString(36)}`,
      name: draft.name,
      startAt: new Date(draft.startAt).toISOString(),
      endAt: new Date(draft.endAt).toISOString(),
      scope: draft.scopeMode === "all"
        ? { mode: "all" }
        : { mode: "custom", pages: draft.pages, features: draft.features },
      enabled: true,
    };
    setCfg((c) => ({ ...c, events: [...c.events, ev] }));
    setDirty(true);
    setAdding(false);
    setDraft({ name: "", startAt: "", endAt: "", scopeMode: "all", pages: [], features: [] });
  };

  const removeEvent = (id: string) => {
    setCfg((c) => ({ ...c, events: c.events.filter((e) => e.id !== id) }));
    setDirty(true);
  };

  const toggleEvent = (id: string) => {
    setCfg((c) => ({ ...c, events: c.events.map((e) => (e.id === id ? { ...e, enabled: !e.enabled } : e)) }));
    setDirty(true);
  };

  const handleSave = async () => {
    try {
      await api.updatePremiumGatesConfig.mutateAsync(cfg);
      toast({ title: "تم الحفظ ✅", description: "التخصيصات انطبقت على كل السيرفرات فوراً." });
      setDirty(false);
    } catch (err: any) {
      toast({ variant: "destructive", title: "فشل الحفظ", description: err.message });
    }
  };

  const overriddenPages = useMemo(() => Object.keys(cfg.pages).length, [cfg.pages]);
  const overriddenFeatures = useMemo(() => Object.keys(cfg.features).length, [cfg.features]);
  const overriddenLimits = useMemo(() => Object.keys(cfg.limits).length, [cfg.limits]);

  if (isLoading) {
    return <div className="flex justify-center py-20"><div className="ap-spinner" /></div>;
  }

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-[var(--ap-text)] flex items-center gap-2">
            <Sparkles size={18} className="text-amber-400" />
            التحكم بالمزايا المدفوعة
          </h3>
          <p className="text-xs text-[var(--ap-muted)] mt-1">
            حدد أي صفحة تصير مجانية أو PRO أو MAX — وحدود المجاني — وإيفنتات فتح مؤقتة. التغييرات تشتغل فوراً على كل السيرفرات.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {dirty && (
            <button onClick={() => { if (data) { setCfg({ ...EMPTY_GATES_CONFIG, ...data }); setDirty(false); } }}
              className="px-3 py-2 text-xs font-semibold rounded-lg bg-white/5 hover:bg-white/10 text-[var(--ap-muted)] flex items-center gap-1.5 transition-all">
              <RotateCcw size={14} /> تراجع
            </button>
          )}
          <button onClick={handleSave} disabled={!dirty || api.updatePremiumGatesConfig.isPending}
            className="px-4 py-2 text-xs font-bold rounded-lg bg-amber-500 hover:bg-amber-400 text-black disabled:opacity-40 flex items-center gap-1.5 transition-all">
            {api.updatePremiumGatesConfig.isPending ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            حفظ التخصيصات
          </button>
        </div>
      </div>

      {/* Stats chips */}
      <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
        <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[var(--ap-muted)]">{overriddenPages} صفحات مخصصة</span>
        <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[var(--ap-muted)]">{overriddenFeatures} مزايا مخصصة</span>
        <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[var(--ap-muted)]">{overriddenLimits} حدود معدلة</span>
        <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[var(--ap-muted)]">{cfg.events.filter((e) => e.enabled).length} إيفنتات مفعلة</span>
      </div>

      {/* ── Pages ── */}
      <div className="ap-card p-5 border-2 border-white/5">
        <h4 className="text-base font-bold text-[var(--ap-text)] mb-1">صفحات إدارة السيرفر</h4>
        <p className="text-xs text-[var(--ap-muted)] mb-4">كل صفحة تقدر تخليها افتراضي (زي ما هي) أو مجانية للجميع أو مقفلة على PRO أو MAX.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {GATE_PAGES.map((p) => {
            const mode = cfg.pages[p.id] ?? "default";
            return (
              <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] border border-white/5 px-3 py-2">
                <span className="text-[13px] font-semibold text-[var(--ap-text)] truncate">{p.ar}</span>
                <div className="flex gap-1 shrink-0">
                  {(Object.keys(MODE_LABELS) as GateMode[]).map((m) => (
                    <button key={m} onClick={() => setPages(p.id, m)} title={MODE_LABELS[m].ar}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-all ${
                        mode === m ? MODE_LABELS[m].cls + " ring-1 ring-white/20" : "bg-transparent text-[var(--ap-muted)] border-transparent hover:bg-white/5"}`}>
                      {MODE_LABELS[m].ar}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Features ── */}
      <div className="ap-card p-5 border-2 border-white/5">
        <h4 className="text-base font-bold text-[var(--ap-text)] mb-1">مزايا مفردة</h4>
        <p className="text-xs text-[var(--ap-muted)] mb-4">تقدر تفتح أو تقفل ميزة واحدة داخل صفحة بدون ما تمس باقي الصفحة.</p>
        <div className="space-y-4">
          {GATE_PAGES.filter((p) => GATE_FEATURES.some((f) => f.pageId === p.id)).map((p) => (
            <div key={p.id}>
              <div className="text-[11px] font-bold text-amber-400/90 mb-1.5">{p.ar}</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {GATE_FEATURES.filter((f) => f.pageId === p.id).map((f) => {
                  const mode = cfg.features[f.id] ?? "default";
                  return (
                    <div key={f.id} className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] border border-white/5 px-3 py-2">
                      <span className="text-[12px] font-semibold text-[var(--ap-text)] truncate">{f.ar}</span>
                      <div className="flex gap-1 shrink-0">
                        {(Object.keys(MODE_LABELS) as GateMode[]).map((m) => (
                          <button key={m} onClick={() => setFeature(f.id, m)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-all ${
                              mode === m ? MODE_LABELS[m].cls + " ring-1 ring-white/20" : "bg-transparent text-[var(--ap-muted)] border-transparent hover:bg-white/5"}`}>
                            {MODE_LABELS[m].ar}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Free limits ── */}
      <div className="ap-card p-5 border-2 border-white/5">
        <h4 className="text-base font-bold text-[var(--ap-text)] mb-1">حدود الخطة المجانية</h4>
        <p className="text-xs text-[var(--ap-muted)] mb-4">عدد العناصر اللي يقدر المستخدم المجاني يسويها. اكتب -1 = غير محدود، أو اتركه فارغ = الافتراضي.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {GATE_LIMITS.map((l) => {
            const cur = cfg.limits[l.key];
            const shown = cur === undefined ? "" : String(cur);
            return (
              <div key={l.key} className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] border border-white/5 px-3 py-2">
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold text-[var(--ap-text)] truncate">{l.ar}</div>
                  <div className="text-[10px] text-[var(--ap-muted)]">الافتراضي: {l.builtin}</div>
                </div>
                <input type="number" value={shown} placeholder="افتراضي" min={-1}
                  onChange={(e) => setLimit(l.key, e.target.value === "" ? Number.NaN : parseInt(e.target.value, 10))}
                  className="w-20 shrink-0 rounded-lg bg-black/20 border border-white/10 px-2 py-1.5 text-xs text-[var(--ap-text)] text-center outline-none focus:border-amber-500/50" />
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Events ── */}
      <div className="ap-card p-5 border-2 border-white/5">
        <div className="flex items-center justify-between mb-1">
          <h4 className="text-base font-bold text-[var(--ap-text)] flex items-center gap-2">
            <Calendar size={16} className="text-amber-400" /> إيفنتات الفتح المجاني
          </h4>
          <button onClick={() => setAdding((a) => !a)}
            className="px-3 py-1.5 text-xs font-bold rounded-lg bg-amber-500 hover:bg-amber-400 text-black flex items-center gap-1.5 transition-all">
            <Plus size={14} /> إيفنت جديد
          </button>
        </div>
        <p className="text-xs text-[var(--ap-muted)] mb-4">
          مثلاً يوم تأسيس دروكس: من تاريخ لتاريخ المزايا المحددة تصير مجانية للجميع، ولما يخلص الوقت ترجع زي ما كانت تلقائياً.
        </p>

        {adding && (
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.04] p-4 mb-4 space-y-3">
            <input value={draft.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
              placeholder="اسم الإيفنت — مثلاً: ذكرى تأسيس دروكس 🎉"
              className="w-full rounded-lg bg-black/20 border border-white/10 px-3 py-2 text-sm text-[var(--ap-text)] outline-none focus:border-amber-500/50" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="text-[11px] font-semibold text-[var(--ap-muted)]">
                من
                <input type="datetime-local" value={draft.startAt} onChange={(e) => setDraft((d) => ({ ...d, startAt: e.target.value }))}
                  className="mt-1 w-full rounded-lg bg-black/20 border border-white/10 px-3 py-2 text-xs text-[var(--ap-text)] outline-none focus:border-amber-500/50" />
              </label>
              <label className="text-[11px] font-semibold text-[var(--ap-muted)]">
                إلى
                <input type="datetime-local" value={draft.endAt} onChange={(e) => setDraft((d) => ({ ...d, endAt: e.target.value }))}
                  className="mt-1 w-full rounded-lg bg-black/20 border border-white/10 px-3 py-2 text-xs text-[var(--ap-text)] outline-none focus:border-amber-500/50" />
              </label>
            </div>
            <div className="flex gap-2">
              {(["all", "custom"] as const).map((m) => (
                <button key={m} onClick={() => setDraft((d) => ({ ...d, scopeMode: m }))}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-all ${
                    draft.scopeMode === m ? "bg-amber-500/15 text-amber-400 border-amber-500/30" : "bg-white/5 text-[var(--ap-muted)] border-white/10"}`}>
                  {m === "all" ? "كل المزايا والصفحات" : "تخصيص محدد"}
                </button>
              ))}
            </div>
            {draft.scopeMode === "custom" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <div className="text-[11px] font-bold text-[var(--ap-muted)] mb-1">صفحات</div>
                  <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                    {GATE_PAGES.map((p) => (
                      <button key={p.id}
                        onClick={() => setDraft((d) => ({ ...d, pages: d.pages.includes(p.id) ? d.pages.filter((x) => x !== p.id) : [...d.pages, p.id] }))}
                        className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-all ${
                          draft.pages.includes(p.id) ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" : "bg-white/5 text-[var(--ap-muted)] border-white/10"}`}>
                        {p.ar}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-bold text-[var(--ap-muted)] mb-1">مزايا</div>
                  <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                    {GATE_FEATURES.map((f) => (
                      <button key={f.id}
                        onClick={() => setDraft((d) => ({ ...d, features: d.features.includes(f.id) ? d.features.filter((x) => x !== f.id) : [...d.features, f.id] }))}
                        className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-all ${
                          draft.features.includes(f.id) ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" : "bg-white/5 text-[var(--ap-muted)] border-white/10"}`}>
                        {f.ar}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
            <button onClick={addEvent}
              className="px-4 py-2 text-xs font-bold rounded-lg bg-amber-500 hover:bg-amber-400 text-black flex items-center gap-1.5 transition-all">
              <Plus size={14} /> إنشاء الإيفنت
            </button>
          </div>
        )}

        {cfg.events.length === 0 && !adding && (
          <div className="text-center py-8 text-xs text-[var(--ap-muted)]">ما فيه إيفنتات بعد — سوي واحد وابدع 🎉</div>
        )}

        <div className="space-y-2">
          {cfg.events.map((e) => {
            const st = eventStatus(e);
            return (
              <div key={e.id} className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 transition-all ${st.live ? "border-emerald-500/30 bg-emerald-500/[0.05]" : "border-white/5 bg-white/[0.03]"}`}>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[13px] font-bold text-[var(--ap-text)]">{e.name}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${st.cls} flex items-center gap-1`}>
                      <Clock size={10} /> {st.label}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/5 text-[var(--ap-muted)]">
                      {e.scope.mode === "all" ? "الكل" : `مخصص: ${e.scope.pages.length} صفحات + ${e.scope.features.length} مزايا`}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--ap-muted)] mt-1">
                    {fmt(e.startAt)} ← {fmt(e.endAt)}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => toggleEvent(e.id)} title={e.enabled ? "إيقاف" : "تفعيل"}
                    className={`relative w-10 h-5 rounded-full transition-all ${e.enabled ? "bg-emerald-500" : "bg-white/10"}`}>
                    <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${e.enabled ? "left-[22px]" : "left-0.5"}`} />
                  </button>
                  <button onClick={() => removeEvent(e.id)} title="حذف"
                    className="p-2 rounded-lg text-red-400 hover:bg-red-500/10 transition-all">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
