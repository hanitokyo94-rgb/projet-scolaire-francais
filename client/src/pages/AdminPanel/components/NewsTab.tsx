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

/* ──────────────────── theme-aware glass system ───────────────── */
/*
 * The app uses CSS vars that flip with data-app-theme:
 *   --ap-bg, --ap-card, --ap-text, --ap-muted, --ap-border
 * For glass surfaces we layer a translucent white (dark theme) or
 * translucent dark (light theme) over them. We use the .dark:/.light:
 * Tailwind dark-variant via the data-app-theme attribute to flip.
 *
 * Brand color is amber (#f59e0b) — hard-coded so it never gets washed
 * out by the --brand gray var.
 */

const BRAND = "#f59e0b"; // amber-500 — the Drox brand accent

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
          <button
            onClick={handleNew}
            className="px-4 py-2 min-h-[40px] rounded-xl text-xs font-bold text-black transition-all hover:brightness-110 active:scale-[0.98] min-w-[140px]"
            style={{
              background: `linear-gradient(135deg, ${BRAND} 0%, #d97706 100%)`,
              boxShadow: `0 4px 16px ${BRAND}40`,
            }}
          >
            <span className="text-base leading-none align-middle">+</span>
            <span className="mr-1 align-middle">خبر جديد</span>
          </button>
        )}
      </div>

      {/* Stats — 4 cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard label="إجمالي الأخبار" value={stats.total} />
        <StatCard label="نشطة" value={stats.active} accent="emerald" />
        <StatCard label="إجمالي المشاهدات" value={stats.totalViews} />
        <StatCard label="مشاهدين فريدين" value={stats.uniqueViewers} />
      </div>

      {/* Create/Edit form */}
      {showForm && (
        <GlassCard accent>
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-lg font-bold text-[var(--ap-text)]">
                {editing ? "تعديل الخبر" : "خبر جديد"}
              </h4>
              <button
                onClick={handleCancel}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-xl leading-none text-[var(--ap-muted)] hover:bg-[var(--ap-active-bg)] hover:text-[var(--ap-text)] transition-all"
                aria-label="إغلاق"
              >
                ×
              </button>
            </div>

            <div className="space-y-3">
              <FieldLabel required>العنوان</FieldLabel>
              <GlassInput
                value={draft.title}
                onChange={(v) => setDraft((d) => ({ ...d, title: v }))}
                placeholder="مثلاً: تم إطلاق ميزة التذاكر الجديدة"
                maxLength={80}
              />

              <div>
                <FieldLabel>الوصف</FieldLabel>
                <textarea
                  value={draft.description}
                  onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                  placeholder="وصف مختصر يظهر تحت العنوان"
                  rows={3}
                  maxLength={400}
                  className="w-full min-h-[80px] rounded-xl px-3 py-2.5 text-sm bg-[var(--ap-active-bg)] border border-[var(--ap-border)] text-[var(--ap-text)] placeholder:text-[var(--ap-muted)] outline-none focus:border-[var(--ap-active-border)] transition-all resize-none"
                  style={{ outlineColor: BRAND }}
                />
              </div>

              <div>
                <FieldLabel>رابط الصورة</FieldLabel>
                <GlassInput
                  value={draft.imageUrl ?? ""}
                  onChange={(v) => setDraft((d) => ({ ...d, imageUrl: v }))}
                  placeholder="https://…"
                  type="url"
                />
                {draft.imageUrl && (
                  <div className="mt-2 rounded-xl overflow-hidden border border-[var(--ap-border)] max-h-[100px]">
                    <img src={draft.imageUrl} alt="preview" className="w-full h-full object-cover" />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <FieldLabel>نص الزر</FieldLabel>
                  <GlassInput
                    value={draft.ctaLabel ?? ""}
                    onChange={(v) => setDraft((d) => ({ ...d, ctaLabel: v }))}
                    placeholder="جرّب الآن"
                    maxLength={30}
                  />
                </div>
                <div>
                  <FieldLabel>رابط الزر</FieldLabel>
                  <GlassInput
                    value={draft.ctaUrl ?? ""}
                    onChange={(v) => setDraft((d) => ({ ...d, ctaUrl: v }))}
                    placeholder="https://…"
                    type="url"
                  />
                </div>
              </div>

              <div>
                <FieldLabel>مدة العرض (فارغ = دائم)</FieldLabel>
                <input
                  type="datetime-local"
                  value={toLocalInput(draft.expiresAt)}
                  onChange={(e) => setDraft((d) => ({ ...d, expiresAt: e.target.value }))}
                  className="w-full min-h-[44px] rounded-xl px-3 py-2.5 text-sm bg-[var(--ap-active-bg)] border border-[var(--ap-border)] text-[var(--ap-text)] outline-none focus:border-[var(--ap-active-border)] transition-all"
                  style={{ outlineColor: BRAND, colorScheme: "light dark" }}
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-[var(--ap-border)]">
              <button
                onClick={handleSave}
                className="px-4 py-2 min-h-[40px] rounded-xl text-xs font-bold text-black transition-all hover:brightness-110 active:scale-[0.98] flex-1 sm:flex-none"
                style={{ background: `linear-gradient(135deg, ${BRAND} 0%, #d97706 100%)` }}
              >
                {editing ? "حفظ التعديل" : "نشر الخبر"}
              </button>
              <button
                onClick={handleCancel}
                className="px-4 py-2 min-h-[40px] rounded-xl text-xs font-semibold bg-[var(--ap-active-bg)] text-[var(--ap-text)] border border-[var(--ap-border)] hover:bg-[var(--ap-surface-hover)] transition-all"
              >
                إلغاء
              </button>
            </div>
          </div>
        </GlassCard>
      )}

      {/* News list */}
      {items.length === 0 ? (
        <GlassCard>
          <div className="p-12 text-center">
            <div className="text-sm text-[var(--ap-muted)]">ما فيه أخبار بعد — أنشئ أول إعلان ليراه المستخدمون في الـ sidebar.</div>
          </div>
        </GlassCard>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <GlassCard key={item.id} accent={item.active}>
              <div className="p-4 sm:p-5 flex items-start gap-4">
                {/* Image / placeholder */}
                {item.imageUrl ? (
                  <div className="w-16 h-16 rounded-2xl overflow-hidden border border-[var(--ap-border)] shrink-0">
                    <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                  </div>
                ) : (
                  <div
                    className="w-16 h-16 rounded-2xl border border-[var(--ap-border)] shrink-0 flex items-center justify-center text-[var(--ap-muted)]"
                    style={{ background: `linear-gradient(135deg, ${BRAND}15 0%, transparent 100%)` }}
                  >
                    <span className="text-lg font-bold" style={{ color: BRAND }}>●</span>
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="text-base font-bold text-[var(--ap-text)] truncate">{item.title}</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        item.active
                          ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/30 dark:text-emerald-400"
                          : "bg-[var(--ap-active-bg)] text-[var(--ap-muted)] border-[var(--ap-border)]"
                      }`}
                    >
                      {item.active ? "نشط" : "متوقف"}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[var(--ap-active-bg)] text-[var(--ap-text)] border border-[var(--ap-border)]">
                      {item.viewCount || 0} مشاهدة
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[var(--ap-active-bg)] text-[var(--ap-muted)] border border-[var(--ap-border)]">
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
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => toggleActive(item)}
                    className={`relative w-11 h-6 rounded-full transition-all ${
                      item.active ? "" : "bg-[var(--ap-active-border)]"
                    }`}
                    style={item.active ? { background: "#10b981" } : {}}
                    aria-label={item.active ? "إيقاف" : "تفعيل"}
                  >
                    <span
                      className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-all ${
                        item.active ? "start-[22px]" : "start-0.5"
                      }`}
                    />
                  </button>
                  <button
                    onClick={() => handleEdit(item)}
                    className="px-3 py-2 min-h-[36px] rounded-lg text-xs font-semibold bg-[var(--ap-active-bg)] text-[var(--ap-text)] border border-[var(--ap-border)] hover:bg-[var(--ap-surface-hover)] transition-all"
                  >
                    تعديل
                  </button>
                  <button
                    onClick={() => handleDelete(item.id)}
                    className="px-3 py-2 min-h-[36px] rounded-lg text-xs font-semibold text-rose-500 bg-rose-500/10 border border-rose-500/30 hover:bg-rose-500/20 transition-all dark:text-rose-400"
                  >
                    حذف
                  </button>
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─────────────────── glass UI primitives ─────────────────── */

function GlassCard({ children, accent = false }: { children: React.ReactNode; accent?: boolean }) {
  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{
        background: "var(--ap-card)",
        borderColor: accent ? `${BRAND}40` : "var(--ap-border)",
        boxShadow: accent
          ? `0 8px 32px ${BRAND}10, 0 1px 2px rgba(0,0,0,0.04)`
          : "0 1px 2px rgba(0,0,0,0.04)",
      }}
    >
      {children}
    </div>
  );
}

function GlassInput({
  value,
  onChange,
  placeholder,
  type = "text",
  maxLength,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  maxLength?: number;
}) {
  return (
    <input
      type={type}
      value={value}
      maxLength={maxLength}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full min-h-[44px] rounded-xl px-3 py-2.5 text-sm bg-[var(--ap-active-bg)] border border-[var(--ap-border)] text-[var(--ap-text)] placeholder:text-[var(--ap-muted)] outline-none focus:border-[var(--ap-active-border)] transition-all"
      style={{ outlineColor: BRAND }}
    />
  );
}

function StatCard({ label, value, accent }: { label: string; value: number; accent?: "emerald" }) {
  return (
    <GlassCard accent={!!accent}>
      <div className="p-4">
        <div
          className="text-[10px] font-semibold uppercase tracking-wider"
          style={{ color: accent === "emerald" ? "#10b981" : "var(--ap-muted)" }}
        >
          {label}
        </div>
        <div
          className="text-2xl font-bold mt-1"
          style={{ color: accent === "emerald" ? "#10b981" : "var(--ap-text)" }}
        >
          {value}
        </div>
      </div>
    </GlassCard>
  );
}

function FieldLabel({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <div className="text-[11px] font-semibold text-[var(--ap-muted)] mb-1.5">
      {children} {required && <span className="text-rose-500">*</span>}
    </div>
  );
}
