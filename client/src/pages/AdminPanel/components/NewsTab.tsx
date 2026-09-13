import { useEffect, useMemo, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { apiFetch, authHeaders } from "../hooks/core";

/* ───────────────────────────── types ───────────────────────────── */

interface NewsItem {
  id: string;
  title: string;
  description: string;
  imageUrl?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  createdAt: string;
  expiresAt?: string;
  views: string[];
  viewCount: number;
  active: boolean;
}

/* ─────────────────────────── helpers ──────────────────────────── */

function fmt(iso: string): string {
  try {
    return new Date(iso).toLocaleString("ar", { dateStyle: "medium", timeStyle: "short" });
  } catch {
    return iso;
  }
}

function relativeFromNow(iso?: string): string {
  if (!iso) return "دائم";
  const ms = Date.parse(iso) - Date.now();
  if (ms <= 0) return "منتهي";
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  if (h >= 24) return `${Math.floor(h / 24)} يوم متبقي`;
  if (h >= 1) return `${h} ساعة متبقية`;
  return `${m} دقيقة متبقية`;
}

function toLocalInput(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/* ─────────────────────── glass primitives ────────────────────── */

/**
 * All colors use CSS variables that work in both dark and light themes:
 *   --ap-bg, --ap-card, --ap-text, --ap-muted, --ap-border
 * In light theme these are auto-flipped by the app's theme system.
 * No blue anywhere — accent uses the app's brand orange/purple.
 */

function GlassCard({ children, className = "", accent = false }: { children: React.ReactNode; className?: string; accent?: boolean }) {
  return (
    <div
      className={`rounded-2xl backdrop-blur-xl border border-white/10 dark:border-white/10
        bg-white/70 dark:bg-white/[0.04]
        shadow-[0_8px_32px_rgba(0,0,0,0.08)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.4)]
        ${accent ? "ring-1 ring-[var(--brand,theme(colors.amber.500))]/30" : ""}
        ${className}`}
      style={{
        background: "var(--glass-bg, rgba(255,255,255,0.7))",
        backdropFilter: "blur(20px) saturate(1.8)",
        WebkitBackdropFilter: "blur(20px) saturate(1.8)",
      }}
    >
      {children}
    </div>
  );
}

function GlassButton({
  children,
  onClick,
  variant = "default",
  disabled = false,
  type = "button",
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: "default" | "primary" | "danger" | "ghost";
  disabled?: boolean;
  type?: "button" | "submit";
  className?: string;
}) {
  const variants = {
    default:
      "bg-white/60 dark:bg-white/[0.06] text-[var(--ap-text)] hover:bg-white/80 dark:hover:bg-white/[0.12] border-white/30 dark:border-white/10",
    primary:
      "bg-gradient-to-br from-[var(--brand,theme(colors.amber.400))] to-[var(--brand,theme(colors.amber.600))] text-black font-bold hover:brightness-110 border-transparent",
    danger:
      "bg-white/60 dark:bg-white/[0.04] text-rose-500 hover:bg-rose-500/10 border-rose-500/20",
    ghost: "bg-transparent text-[var(--ap-muted)] hover:bg-white/50 dark:hover:bg-white/[0.06] border-transparent",
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`px-4 py-2 min-h-[40px] rounded-xl text-xs font-semibold border backdrop-blur-md transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

function GlassInput({
  value,
  onChange,
  placeholder,
  type = "text",
  maxLength,
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  maxLength?: number;
  className?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      maxLength={maxLength}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={`w-full min-h-[44px] rounded-xl px-3 py-2.5 text-sm
        bg-white/50 dark:bg-black/20 backdrop-blur-md
        border border-white/30 dark:border-white/10
        text-[var(--ap-text)] placeholder:text-[var(--ap-muted)]
        outline-none focus:border-[var(--brand,theme(colors.amber.500))]/50
        focus:ring-2 focus:ring-[var(--brand,theme(colors.amber.500))]/20
        transition-all ${className}`}
    />
  );
}

/* ─────────────────────────── main tab ─────────────────────────── */

export function NewsTab() {
  const { toast } = useToast();
  const [items, setItems] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<NewsItem | null>(null);
  const [creating, setCreating] = useState(false);

  const emptyDraft: NewsItem = {
    id: "",
    title: "",
    description: "",
    imageUrl: "",
    ctaLabel: "",
    ctaUrl: "",
    createdAt: new Date().toISOString(),
    expiresAt: "",
    views: [],
    viewCount: 0,
    active: true,
  };
  const [draft, setDraft] = useState<NewsItem>(emptyDraft);

  const load = async () => {
    setLoading(true);
    try {
      const data = await apiFetch("/api/admin/news");
      setItems(Array.isArray(data) ? data : (data.items ?? []));
    } catch (err: any) {
      toast({ variant: "destructive", title: "فشل تحميل الأخبار", description: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async () => {
    if (!draft.title.trim()) {
      toast({ variant: "destructive", title: "العنوان مطلوب" });
      return;
    }
    try {
      const payload = {
        ...draft,
        expiresAt: draft.expiresAt ? new Date(draft.expiresAt).toISOString() : undefined,
      };
      if (editing) {
        await apiFetch(`/api/admin/news/${editing.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...authHeaders() },
          body: JSON.stringify(payload),
        });
        toast({ title: "تم تحديث الخبر" });
      } else {
        await apiFetch("/api/admin/news", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeaders() },
          body: JSON.stringify(payload),
        });
        toast({ title: "تم إنشاء الخبر" });
      }
      setEditing(null);
      setCreating(false);
      setDraft(emptyDraft);
      await load();
    } catch (err: any) {
      toast({ variant: "destructive", title: "فشل الحفظ", description: err.message });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("متأكد من حذف هذا الخبر؟")) return;
    try {
      await apiFetch(`/api/admin/news/${id}`, { method: "DELETE", headers: authHeaders() });
      toast({ title: "تم حذف الخبر" });
      await load();
    } catch (err: any) {
      toast({ variant: "destructive", title: "فشل الحذف", description: err.message });
    }
  };

  const handleEdit = (item: NewsItem) => {
    setEditing(item);
    setCreating(false);
    setDraft({ ...item, expiresAt: toLocalInput(item.expiresAt) });
  };

  const handleNew = () => {
    setCreating(true);
    setEditing(null);
    setDraft({ ...emptyDraft, createdAt: new Date().toISOString() });
  };

  const handleCancel = () => {
    setEditing(null);
    setCreating(false);
    setDraft(emptyDraft);
  };

  const toggleActive = async (item: NewsItem) => {
    try {
      await apiFetch(`/api/admin/news/${item.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ ...item, active: !item.active }),
      });
      await load();
    } catch (err: any) {
      toast({ variant: "destructive", title: "فشل التبديل", description: err.message });
    }
  };

  const stats = useMemo(() => {
    const total = items.length;
    const active = items.filter((i) => i.active).length;
    const totalViews = items.reduce((sum, i) => sum + (i.viewCount || 0), 0);
    const uniqueViewers = new Set(items.flatMap((i) => i.views || [])).size;
    return { total, active, totalViews, uniqueViewers };
  }, [items]);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="ap-spinner" />
      </div>
    );
  }

  const showForm = creating || editing;

  return (
    <div className="space-y-5 pb-8" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-2xl font-bold text-[var(--ap-text)] tracking-tight">
            الأخبار والإعلانات
          </h3>
          <p className="text-sm text-[var(--ap-muted)] mt-1">
            أنشئ إعلانات تظهر في الـ sidebar — تختفي تلقائياً بعد أن يراها المستخدم مرة واحدة.
          </p>
        </div>
        {!showForm && (
          <GlassButton variant="primary" onClick={handleNew} className="min-w-[140px]">
            <span className="text-base leading-none">+</span>
            <span className="mr-1">خبر جديد</span>
          </GlassButton>
        )}
      </div>

      {/* Stats — 4 glass cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <GlassCard className="p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ap-muted)]">إجمالي الأخبار</div>
          <div className="text-2xl font-bold text-[var(--ap-text)] mt-1">{stats.total}</div>
        </GlassCard>
        <GlassCard className="p-4" accent>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-500">نشطة</div>
          <div className="text-2xl font-bold text-emerald-500 mt-1">{stats.active}</div>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ap-muted)]">إجمالي المشاهدات</div>
          <div className="text-2xl font-bold text-[var(--ap-text)] mt-1">{stats.totalViews}</div>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ap-muted)]">مشاهدين فريدين</div>
          <div className="text-2xl font-bold text-[var(--ap-text)] mt-1">{stats.uniqueViewers}</div>
        </GlassCard>
      </div>

      {/* Create/Edit form — glass card */}
      {showForm && (
        <GlassCard className="p-5 sm:p-6 space-y-4" accent>
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-lg font-bold text-[var(--ap-text)]">
              {editing ? "تعديل الخبر" : "خبر جديد"}
            </h4>
            <GlassButton variant="ghost" onClick={handleCancel} className="min-w-[40px] min-h-[40px] p-0 text-xl leading-none">×</GlassButton>
          </div>

          <div className="space-y-3">
            <label className="block">
              <div className="text-[11px] font-semibold text-[var(--ap-muted)] mb-1.5">العنوان <span className="text-rose-500">*</span></div>
              <GlassInput
                value={draft.title}
                onChange={(v) => setDraft((d) => ({ ...d, title: v }))}
                placeholder="مثلاً: تم إطلاق ميزة التذاكر الجديدة"
                maxLength={80}
              />
            </label>

            <label className="block">
              <div className="text-[11px] font-semibold text-[var(--ap-muted)] mb-1.5">الوصف</div>
              <textarea
                value={draft.description}
                onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                placeholder="وصف مختصر يظهر تحت العنوان"
                rows={3}
                maxLength={400}
                className="w-full rounded-xl px-3 py-2.5 text-sm bg-white/50 dark:bg-black/20 backdrop-blur-md border border-white/30 dark:border-white/10 text-[var(--ap-text)] placeholder:text-[var(--ap-muted)] outline-none focus:border-[var(--brand,theme(colors.amber.500))]/50 focus:ring-2 focus:ring-[var(--brand,theme(colors.amber.500))]/20 transition-all resize-none"
              />
            </label>

            <label className="block">
              <div className="text-[11px] font-semibold text-[var(--ap-muted)] mb-1.5">رابط الصورة</div>
              <GlassInput
                value={draft.imageUrl ?? ""}
                onChange={(v) => setDraft((d) => ({ ...d, imageUrl: v }))}
                placeholder="https://…"
                type="url"
              />
              {draft.imageUrl && (
                <div className="mt-2 rounded-xl overflow-hidden border border-white/20 max-h-[100px]">
                  <img src={draft.imageUrl} alt="preview" className="w-full h-full object-cover" />
                </div>
              )}
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <div className="text-[11px] font-semibold text-[var(--ap-muted)] mb-1.5">نص الزر</div>
                <GlassInput
                  value={draft.ctaLabel ?? ""}
                  onChange={(v) => setDraft((d) => ({ ...d, ctaLabel: v }))}
                  placeholder="جرّب الآن"
                  maxLength={30}
                />
              </label>
              <label className="block">
                <div className="text-[11px] font-semibold text-[var(--ap-muted)] mb-1.5">رابط الزر</div>
                <GlassInput
                  value={draft.ctaUrl ?? ""}
                  onChange={(v) => setDraft((d) => ({ ...d, ctaUrl: v }))}
                  placeholder="https://…"
                  type="url"
                />
              </label>
            </div>

            <label className="block">
              <div className="text-[11px] font-semibold text-[var(--ap-muted)] mb-1.5">مدة العرض (فارغ = دائم)</div>
              <input
                type="datetime-local"
                value={toLocalInput(draft.expiresAt)}
                onChange={(e) => setDraft((d) => ({ ...d, expiresAt: e.target.value }))}
                className="w-full min-h-[44px] rounded-xl px-3 py-2.5 text-sm bg-white/50 dark:bg-black/20 backdrop-blur-md border border-white/30 dark:border-white/10 text-[var(--ap-text)] outline-none focus:border-[var(--brand,theme(colors.amber.500))]/50 focus:ring-2 focus:ring-[var(--brand,theme(colors.amber.500))]/20 transition-all"
              />
            </label>
          </div>

          <div className="flex items-center gap-2 pt-3 border-t border-white/10">
            <GlassButton variant="primary" onClick={handleSave} className="flex-1 sm:flex-none">
              {editing ? "حفظ التعديل" : "نشر الخبر"}
            </GlassButton>
            <GlassButton variant="default" onClick={handleCancel}>إلغاء</GlassButton>
          </div>
        </GlassCard>
      )}

      {/* News list */}
      {items.length === 0 ? (
        <GlassCard className="p-12 text-center">
          <div className="text-sm text-[var(--ap-muted)]">ما فيه أخبار بعد — أنشئ أول إعلان ليراه المستخدمون في الـ sidebar.</div>
        </GlassCard>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <GlassCard
              key={item.id}
              className="p-4 sm:p-5"
              accent={item.active}
            >
              <div className="flex items-start gap-4">
                {/* Image / placeholder (no icons) */}
                {item.imageUrl ? (
                  <div className="w-16 h-16 rounded-2xl overflow-hidden border border-white/20 shrink-0">
                    <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                  </div>
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-white/40 dark:bg-white/[0.04] border border-white/20 shrink-0" />
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="text-base font-bold text-[var(--ap-text)] truncate">{item.title}</span>
                    {/* Status pill — emerald (active) or muted (inactive) */}
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        item.active
                          ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/30"
                          : "bg-white/40 dark:bg-white/[0.04] text-[var(--ap-muted)] border-white/20"
                      }`}
                    >
                      {item.active ? "نشط" : "متوقف"}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/40 dark:bg-white/[0.04] text-[var(--ap-muted)] border border-white/20">
                      {item.viewCount || 0} مشاهدة
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/40 dark:bg-white/[0.04] text-[var(--ap-muted)] border border-white/20">
                      {relativeFromNow(item.expiresAt)}
                    </span>
                  </div>
                  {item.description && (
                    <p className="text-sm text-[var(--ap-muted)] line-clamp-2 leading-relaxed">{item.description}</p>
                  )}
                  <div className="text-[11px] text-[var(--ap-muted)] mt-2">
                    أُنشئ: {fmt(item.createdAt)}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0">
                  {/* Toggle */}
                  <button
                    onClick={() => toggleActive(item)}
                    className={`relative w-11 h-6 rounded-full transition-all ${
                      item.active ? "bg-emerald-500" : "bg-black/20 dark:bg-white/10"
                    }`}
                    aria-label={item.active ? "إيقاف" : "تفعيل"}
                  >
                    <span
                      className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-all ${
                        item.active ? "start-[22px]" : "start-0.5"
                      }`}
                    />
                  </button>
                  <GlassButton variant="ghost" onClick={() => handleEdit(item)} className="min-w-[44px] min-h-[44px] p-0 text-sm font-bold">
                    تعديل
                  </GlassButton>
                  <GlassButton variant="danger" onClick={() => handleDelete(item.id)} className="min-w-[44px] min-h-[44px] p-0 text-sm font-bold">
                    حذف
                  </GlassButton>
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
