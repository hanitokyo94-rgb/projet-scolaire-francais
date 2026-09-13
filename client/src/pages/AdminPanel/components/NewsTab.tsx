import { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Eye,
  Image as ImageIcon,
  Loader2,
  Megaphone,
  Plus,
  Save,
  Trash2,
  X,
  Clock,
} from "lucide-react";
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
  expiresAt?: string;        // ISO string; undefined = never expires
  views: string[];           // array of user IDs who saw it
  viewCount: number;         // denormalized for fast reads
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
  if (!iso) return "لا ينتهي";
  const ms = Date.parse(iso) - Date.now();
  if (ms <= 0) return "منتهي";
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  if (h >= 24) return `ينتهي بعد ${Math.floor(h / 24)} يوم`;
  if (h >= 1) return `ينتهي بعد ${h} ساعة`;
  return `ينتهي بعد ${m} دقيقة`;
}

function toLocalInput(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/* ─────────────────────────── main tab ─────────────────────────── */

export function NewsTab() {
  const { toast } = useToast();
  const [items, setItems] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<NewsItem | null>(null);
  const [creating, setCreating] = useState(false);

  // Draft for the create/edit form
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
        toast({ title: "تم تحديث الخبر ✅" });
      } else {
        await apiFetch("/api/admin/news", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeaders() },
          body: JSON.stringify(payload),
        });
        toast({ title: "تم إنشاء الخبر ✅" });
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

  // Aggregate stats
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
    <div className="space-y-4 pb-4" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-[var(--ap-text)] flex items-center gap-2">
            <Megaphone size={18} className="text-sky-400" />
            الأخبار والإعلانات
          </h3>
          <p className="text-xs text-[var(--ap-muted)] mt-1">
            أنشئ إعلانات تظهر في الـ sidebar (ديسكتوب) وفي شاشة وسط الجوال — تختفي تلقائياً بعد أن يراها المستخدم مرة واحدة.
            تقدر تحدد مدة عرض (ينتهي تلقائياً)، وتشوف كم واحد شاف كل خبر.
          </p>
        </div>
        {!showForm && (
          <button
            onClick={handleNew}
            className="px-4 py-2 text-xs font-bold rounded-lg bg-sky-500 hover:bg-sky-400 text-white flex items-center gap-1.5 transition-all min-h-[38px]"
          >
            <Plus size={14} /> خبر جديد
          </button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="ap-card p-3 border-2 border-white/5">
          <div className="text-[10px] font-semibold text-[var(--ap-muted)]">إجمالي الأخبار</div>
          <div className="text-xl font-bold text-[var(--ap-text)] mt-1">{stats.total}</div>
        </div>
        <div className="ap-card p-3 border-2 border-emerald-500/10">
          <div className="text-[10px] font-semibold text-emerald-400">نشطة</div>
          <div className="text-xl font-bold text-emerald-400 mt-1">{stats.active}</div>
        </div>
        <div className="ap-card p-3 border-2 border-sky-500/10">
          <div className="text-[10px] font-semibold text-sky-400 flex items-center gap-1">
            <Eye size={10} /> إجمالي المشاهدات
          </div>
          <div className="text-xl font-bold text-sky-400 mt-1">{stats.totalViews}</div>
        </div>
        <div className="ap-card p-3 border-2 border-fuchsia-500/10">
          <div className="text-[10px] font-semibold text-fuchsia-400">مشاهدين فريدين</div>
          <div className="text-xl font-bold text-fuchsia-400 mt-1">{stats.uniqueViewers}</div>
        </div>
      </div>

      {/* Create/Edit form */}
      {showForm && (
        <div className="ap-card p-4 sm:p-5 border-2 border-sky-500/20 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-base font-bold text-[var(--ap-text)]">
              {editing ? "تعديل خبر" : "خبر جديد"}
            </h4>
            <button onClick={handleCancel} className="p-2 rounded-lg text-[var(--ap-muted)] hover:bg-white/10 transition-all">
              <X size={16} />
            </button>
          </div>

          <label className="block text-[11px] font-semibold text-[var(--ap-muted)]">
            العنوان *
            <input
              type="text"
              maxLength={80}
              value={draft.title}
              onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
              placeholder="مثلاً: تم إطلاق ميزة التذاكر الجديدة!"
              className="mt-1 w-full min-h-[42px] rounded-lg bg-black/20 border border-white/10 px-3 py-2 text-sm text-[var(--ap-text)] outline-none focus:border-sky-500/50"
            />
          </label>

          <label className="block text-[11px] font-semibold text-[var(--ap-muted)]">
            الوصف
            <textarea
              maxLength={400}
              value={draft.description}
              onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
              placeholder="وصف مختصر يظهر تحت العنوان"
              rows={3}
              className="mt-1 w-full rounded-lg bg-black/20 border border-white/10 px-3 py-2 text-sm text-[var(--ap-text)] outline-none focus:border-sky-500/50 resize-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="block text-[11px] font-semibold text-[var(--ap-muted)]">
              <ImageIcon size={11} className="inline ml-1" /> رابط الصورة
              <input
                type="url"
                value={draft.imageUrl ?? ""}
                onChange={(e) => setDraft((d) => ({ ...d, imageUrl: e.target.value }))}
                placeholder="https://…"
                className="mt-1 w-full min-h-[42px] rounded-lg bg-black/20 border border-white/10 px-3 py-2 text-sm text-[var(--ap-text)] outline-none focus:border-sky-500/50"
              />
            </label>

            {/* Image preview */}
            {draft.imageUrl && (
              <div className="rounded-lg overflow-hidden border border-white/10 max-h-[80px]">
                <img src={draft.imageUrl} alt="preview" className="w-full h-full object-cover" />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="block text-[11px] font-semibold text-[var(--ap-muted)]">
              نص الزر (CTA)
              <input
                type="text"
                maxLength={30}
                value={draft.ctaLabel ?? ""}
                onChange={(e) => setDraft((d) => ({ ...d, ctaLabel: e.target.value }))}
                placeholder="جرّب الآن"
                className="mt-1 w-full min-h-[42px] rounded-lg bg-black/20 border border-white/10 px-3 py-2 text-sm text-[var(--ap-text)] outline-none focus:border-sky-500/50"
              />
            </label>
            <label className="block text-[11px] font-semibold text-[var(--ap-muted)]">
              رابط الزر
              <input
                type="url"
                value={draft.ctaUrl ?? ""}
                onChange={(e) => setDraft((d) => ({ ...d, ctaUrl: e.target.value }))}
                placeholder="https://…"
                className="mt-1 w-full min-h-[42px] rounded-lg bg-black/20 border border-white/10 px-3 py-2 text-sm text-[var(--ap-text)] outline-none focus:border-sky-500/50"
              />
            </label>
          </div>

          <label className="block text-[11px] font-semibold text-[var(--ap-muted)]">
            <Clock size={11} className="inline ml-1" /> مدة العرض (اختياري — فارغ = دائم)
            <input
              type="datetime-local"
              value={toLocalInput(draft.expiresAt)}
              onChange={(e) => setDraft((d) => ({ ...d, expiresAt: e.target.value }))}
              className="mt-1 w-full min-h-[42px] rounded-lg bg-black/20 border border-white/10 px-3 py-2 text-sm text-[var(--ap-text)] outline-none focus:border-sky-500/50"
            />
          </label>

          <div className="flex items-center gap-2 pt-2 border-t border-white/5">
            <button
              onClick={handleSave}
              className="px-4 py-2 min-h-[38px] text-xs font-bold rounded-lg bg-sky-500 hover:bg-sky-400 text-white flex items-center gap-1.5 transition-all"
            >
              <Save size={14} /> {editing ? "حفظ التعديل" : "نشر الخبر"}
            </button>
            <button
              onClick={handleCancel}
              className="px-4 py-2 min-h-[38px] text-xs font-bold rounded-lg bg-white/5 hover:bg-white/10 text-[var(--ap-muted)] transition-all"
            >
              إلغاء
            </button>
          </div>
        </div>
      )}

      {/* News list */}
      {items.length === 0 ? (
        <div className="ap-card p-8 text-center text-xs text-[var(--ap-muted)]">
          ما فيه أخبار بعد — أنشئ أول إعلان ليراه المستخدمون في الـ sidebar.
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              className={`ap-card p-3 sm:p-4 border-2 transition-all ${
                item.active ? "border-emerald-500/15" : "border-white/5 opacity-70"
              }`}
            >
              <div className="flex items-start gap-3">
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-14 h-14 rounded-lg object-cover border border-white/10 shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-lg bg-sky-500/10 border border-sky-500/20 flex items-center justify-center shrink-0">
                    <Megaphone size={20} className="text-sky-400" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[14px] font-bold text-[var(--ap-text)] truncate">{item.title}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border flex items-center gap-1 ${
                      item.active
                        ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                        : "bg-white/5 text-[var(--ap-muted)] border-white/10"
                    }`}>
                      {item.active ? "نشط" : "متوقف"}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/10 text-sky-400 border border-sky-500/20 flex items-center gap-1">
                      <Eye size={9} /> {item.viewCount || 0} مشاهدة
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/5 text-[var(--ap-muted)] border border-white/10 flex items-center gap-1">
                      <Clock size={9} /> {relativeFromNow(item.expiresAt)}
                    </span>
                  </div>
                  {item.description && (
                    <div className="text-[11.5px] text-[var(--ap-muted)] mt-1 line-clamp-2">{item.description}</div>
                  )}
                  <div className="text-[10px] text-[var(--ap-muted)] mt-2 flex items-center gap-1">
                    <Calendar size={10} /> أُنشئ: {fmt(item.createdAt)}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => toggleActive(item)}
                    title={item.active ? "إيقاف" : "تفعيل"}
                    className={`relative w-10 h-6 rounded-full transition-all shrink-0 ${
                      item.active ? "bg-emerald-500" : "bg-white/10"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${
                        item.active ? "start-[18px]" : "start-0.5"
                      }`}
                    />
                  </button>
                  <button
                    onClick={() => handleEdit(item)}
                    title="تعديل"
                    className="p-2 rounded-lg text-sky-400 hover:bg-sky-500/10 transition-all"
                  >
                    <Save size={14} />
                  </button>
                  <button
                    onClick={() => handleDelete(item.id)}
                    title="حذف"
                    className="p-2 rounded-lg text-red-400 hover:bg-red-500/10 transition-all"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
