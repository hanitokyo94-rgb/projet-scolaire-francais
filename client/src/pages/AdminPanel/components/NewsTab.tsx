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

interface HeaderBanner {
  id: string;
  text: string;
  subtext?: string;
  imageUrl?: string;
  clickUrl?: string;
  locations: string[];
  textColor: string;
  textAlign: "center" | "start" | "end";
  height: number;
  createdAt: string;
  expiresAt?: string;
  active: boolean;
}

type TabMode = "news" | "banners";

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

/** Location label map — for display. */
const LOCATION_LABELS: Record<string, string> = {
  all: "كل الصفحات",
  landing: "الصفحة الرئيسية",
  dashboard: "إدارة السيرفر",
  user: "قسم المستخدم",
  admin: "لوحة الأدمن",
  docs: "التوثيق",
  blog: "المدونة",
};

const LOCATION_OPTIONS = ["all", "landing", "dashboard", "user", "admin", "docs", "blog"];

/* ─────────────────────────── main tab ─────────────────────────── */

export function NewsTab() {
  const [mode, setMode] = useState<TabMode>("news");

  return (
    <div className="space-y-5 pb-8" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-2xl font-bold text-[var(--ap-text)] tracking-tight">
            الأخبار والإعلانات
          </h3>
          <p className="text-sm text-[var(--ap-muted)] mt-1">
            إعلانات الـ sidebar + لافتات الهيدر — تظهر مرة واحدة لكل مستخدم.
          </p>
        </div>
      </div>

      {/* Sub-tab toggle */}
      <div className="inline-flex rounded-xl bg-[var(--ap-active-bg)] border border-[var(--ap-border)] p-1 gap-1">
        <SubTabButton active={mode === "news"} onClick={() => setMode("news")}>
          أخبار الـ sidebar
        </SubTabButton>
        <SubTabButton active={mode === "banners"} onClick={() => setMode("banners")}>
          لافتات الهيدر
        </SubTabButton>
      </div>

      {mode === "news" ? <NewsSection /> : <BannersSection />}
    </div>
  );
}

function SubTabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
        active
          ? "bg-[var(--ap-surface)] text-[var(--ap-text)] shadow-sm"
          : "text-[var(--ap-muted)] hover:text-[var(--ap-text)]"
      }`}
    >
      {children}
    </button>
  );
}

/* ─────────────────────── sidebar news section ─────────────────── */

function NewsSection() {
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
    return <div className="flex justify-center py-20"><div className="ap-spinner" /></div>;
  }

  const showForm = creating || editing;

  return (
    <>
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard label="إجمالي" value={stats.total} />
        <StatCard label="نشطة" value={stats.active} accent="emerald" />
        <StatCard label="مشاهدات" value={stats.totalViews} />
        <StatCard label="مشاهدين" value={stats.uniqueViewers} />
      </div>

      {/* Action button */}
      {!showForm && (
        <button
          onClick={handleNew}
          className="px-4 py-2 min-h-[40px] rounded-xl text-xs font-bold bg-[var(--ap-text)] text-[var(--ap-bg)] hover:opacity-90 transition-all active:scale-[0.98] min-w-[140px]"
        >
          + خبر جديد
        </button>
      )}

      {/* Form */}
      {showForm && (
        <Card accent>
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-lg font-bold text-[var(--ap-text)]">
                {editing ? "تعديل الخبر" : "خبر جديد"}
              </h4>
              <CloseButton onClick={handleCancel} />
            </div>

            <div className="space-y-3">
              <div>
                <FieldLabel required>العنوان</FieldLabel>
                <Input
                  value={draft.title}
                  onChange={(v) => setDraft((d) => ({ ...d, title: v }))}
                  placeholder="مثلاً: تم إطلاق ميزة التذاكر الجديدة"
                  maxLength={80}
                />
              </div>

              <div>
                <FieldLabel>الوصف</FieldLabel>
                <textarea
                  value={draft.description}
                  onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                  placeholder="وصف مختصر يظهر تحت العنوان"
                  rows={3}
                  maxLength={400}
                  className="w-full min-h-[80px] rounded-xl px-3 py-2.5 text-sm bg-[var(--ap-active-bg)] border border-[var(--ap-border)] text-[var(--ap-text)] placeholder:text-[var(--ap-muted)] outline-none focus:border-[var(--ap-active-border)] transition-all resize-none"
                />
              </div>

              <div>
                <FieldLabel>رابط الصورة</FieldLabel>
                <Input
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
                  <Input
                    value={draft.ctaLabel ?? ""}
                    onChange={(v) => setDraft((d) => ({ ...d, ctaLabel: v }))}
                    placeholder="جرّب الآن"
                    maxLength={30}
                  />
                </div>
                <div>
                  <FieldLabel>رابط الزر</FieldLabel>
                  <Input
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
                  style={{ colorScheme: "light dark" }}
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-[var(--ap-border)]">
              <PrimaryButton onClick={handleSave}>
                {editing ? "حفظ التعديل" : "نشر الخبر"}
              </PrimaryButton>
              <SecondaryButton onClick={handleCancel}>إلغاء</SecondaryButton>
            </div>
          </div>
        </Card>
      )}

      {/* List */}
      {items.length === 0 ? (
        <Card>
          <div className="p-12 text-center text-sm text-[var(--ap-muted)]">
            ما فيه أخبار بعد — أنشئ أول إعلان ليراه المستخدمون في الـ sidebar.
          </div>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id} accent={item.active}>
              <div className="p-4 sm:p-5 flex items-start gap-4">
                {item.imageUrl ? (
                  <div className="w-16 h-16 rounded-2xl overflow-hidden border border-[var(--ap-border)] shrink-0">
                    <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                  </div>
                ) : (
                  <div className="w-16 h-16 rounded-2xl border border-[var(--ap-border)] shrink-0 bg-[var(--ap-active-bg)]" />
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="text-base font-bold text-[var(--ap-text)] truncate">{item.title}</span>
                    <Pill variant={item.active ? "emerald" : "muted"}>
                      {item.active ? "نشط" : "متوقف"}
                    </Pill>
                    <Pill>{item.viewCount || 0} مشاهدة</Pill>
                    <Pill variant="muted">{relativeFromNow(item.expiresAt)}</Pill>
                  </div>
                  {item.description && (
                    <p className="text-sm text-[var(--ap-muted)] line-clamp-2 leading-relaxed">{item.description}</p>
                  )}
                  <div className="text-[11px] text-[var(--ap-muted)] mt-2">
                    أُنشئ: {fmt(item.createdAt)}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <Toggle on={item.active} onClick={() => toggleActive(item)} />
                  <SecondaryButton onClick={() => handleEdit(item)} small>تعديل</SecondaryButton>
                  <DangerButton onClick={() => handleDelete(item.id)} small>حذف</DangerButton>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

/* ──────────────────── header banners section ─────────────────── */

function BannersSection() {
  const { toast } = useToast();
  const [items, setItems] = useState<HeaderBanner[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<HeaderBanner | null>(null);
  const [creating, setCreating] = useState(false);

  const emptyDraft: HeaderBanner = {
    id: "",
    text: "",
    subtext: "",
    imageUrl: "",
    clickUrl: "",
    locations: ["all"],
    textColor: "#ffffff",
    textAlign: "center",
    height: 44,
    createdAt: new Date().toISOString(),
    expiresAt: "",
    active: true,
  };
  const [draft, setDraft] = useState<HeaderBanner>(emptyDraft);

  const load = async () => {
    setLoading(true);
    try {
      const data = await apiFetch("/api/admin/header-banners");
      setItems(Array.isArray(data) ? data : []);
    } catch (err: any) {
      toast({ variant: "destructive", title: "فشل تحميل اللافتات", description: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async () => {
    if (!draft.text.trim()) {
      toast({ variant: "destructive", title: "النص مطلوب" });
      return;
    }
    try {
      const payload = {
        ...draft,
        expiresAt: draft.expiresAt ? new Date(draft.expiresAt).toISOString() : undefined,
      };
      if (editing) {
        await apiFetch(`/api/admin/header-banners/${editing.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...authHeaders() },
          body: JSON.stringify(payload),
        });
        toast({ title: "تم تحديث اللافتة" });
      } else {
        await apiFetch("/api/admin/header-banners", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeaders() },
          body: JSON.stringify(payload),
        });
        toast({ title: "تم إنشاء اللافتة" });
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
    if (!confirm("متأكد من حذف هذه اللافتة؟")) return;
    try {
      await apiFetch(`/api/admin/header-banners/${id}`, { method: "DELETE", headers: authHeaders() });
      toast({ title: "تم حذف اللافتة" });
      await load();
    } catch (err: any) {
      toast({ variant: "destructive", title: "فشل الحذف", description: err.message });
    }
  };

  const handleEdit = (item: HeaderBanner) => {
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

  const toggleActive = async (item: HeaderBanner) => {
    try {
      await apiFetch(`/api/admin/header-banners/${item.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ ...item, active: !item.active }),
      });
      await load();
    } catch (err: any) {
      toast({ variant: "destructive", title: "فشل التبديل", description: err.message });
    }
  };

  const toggleLocation = (loc: string) => {
    setDraft((d) => {
      const has = d.locations.includes(loc);
      let next = has ? d.locations.filter((l) => l !== loc) : [...d.locations, loc];
      if (next.length === 0) next = ["all"];
      return { ...d, locations: next };
    });
  };

  if (loading) {
    return <div className="flex justify-center py-20"><div className="ap-spinner" /></div>;
  }

  const showForm = creating || editing;

  return (
    <>
      {/* Info banner */}
      <Card>
        <div className="p-4 text-sm text-[var(--ap-muted)] leading-relaxed">
          اللافتة تظهر كشريط رفيع <span className="font-bold text-[var(--ap-text)]">فوق الهيدر</span> في الصفحات اللي تحددها.
          تقدر تحط صورة خلفية + نص، والضغط على اللافتة كاملة ينقل المستخدم للرابط اللي تحدده (بدون زر منفصل).
        </div>
      </Card>

      {/* Action */}
      {!showForm && (
        <button
          onClick={handleNew}
          className="px-4 py-2 min-h-[40px] rounded-xl text-xs font-bold bg-[var(--ap-text)] text-[var(--ap-bg)] hover:opacity-90 transition-all active:scale-[0.98] min-w-[160px]"
        >
          + لافتة جديدة
        </button>
      )}

      {/* Form */}
      {showForm && (
        <Card accent>
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-lg font-bold text-[var(--ap-text)]">
                {editing ? "تعديل اللافتة" : "لافتة جديدة"}
              </h4>
              <CloseButton onClick={handleCancel} />
            </div>

            <div className="space-y-3">
              <div>
                <FieldLabel required>النص (يظهر في اللافتة)</FieldLabel>
                <Input
                  value={draft.text}
                  onChange={(v) => setDraft((d) => ({ ...d, text: v }))}
                  placeholder="مثلاً: خصم 50% على باقة MAX لفترة محدودة"
                  maxLength={200}
                />
              </div>

              <div>
                <FieldLabel>نص فرعي (اختياري)</FieldLabel>
                <Input
                  value={draft.subtext ?? ""}
                  onChange={(v) => setDraft((d) => ({ ...d, subtext: v }))}
                  placeholder="تفاصيل إضافية تظهر تحت النص الرئيسي"
                  maxLength={150}
                />
              </div>

              <div>
                <FieldLabel>صورة الخلفية</FieldLabel>
                <Input
                  value={draft.imageUrl ?? ""}
                  onChange={(v) => setDraft((d) => ({ ...d, imageUrl: v }))}
                  placeholder="https://… (لو فارغ = خلفية سوداء)"
                  type="url"
                />
                {draft.imageUrl && (
                  <div className="mt-2 rounded-xl overflow-hidden border border-[var(--ap-border)] max-h-[80px]">
                    <img src={draft.imageUrl} alt="preview" className="w-full h-full object-cover" />
                  </div>
                )}
              </div>

              <div>
                <FieldLabel>رابط النقر (اضغط على اللافتة = ينقلك هنا)</FieldLabel>
                <Input
                  value={draft.clickUrl ?? ""}
                  onChange={(v) => setDraft((d) => ({ ...d, clickUrl: v }))}
                  placeholder="/dashboard أو https://example.com (لو فارغ = بدون رابط)"
                  type="url"
                />
                <div className="text-[10px] text-[var(--ap-muted)] mt-1">
                  استخدم مسار داخلي (مثل <code className="text-[var(--ap-text)]">/dashboard</code>) أو رابط خارجي كامل.
                </div>
              </div>

              {/* Locations — multi-select */}
              <div>
                <FieldLabel>أين تظهر اللافتة؟</FieldLabel>
                <div className="flex flex-wrap gap-2">
                  {LOCATION_OPTIONS.map((loc) => {
                    const selected = draft.locations.includes(loc);
                    return (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => toggleLocation(loc)}
                        className={`px-3 py-2 min-h-[36px] rounded-xl text-xs font-bold border transition-all ${
                          selected
                            ? "bg-[var(--ap-text)] text-[var(--ap-bg)] border-[var(--ap-text)]"
                            : "bg-[var(--ap-active-bg)] text-[var(--ap-muted)] border-[var(--ap-border)] hover:text-[var(--ap-text)]"
                        }`}
                      >
                        {LOCATION_LABELS[loc]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Layout options */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <FieldLabel>محاذاة النص</FieldLabel>
                  <select
                    value={draft.textAlign}
                    onChange={(e) => setDraft((d) => ({ ...d, textAlign: e.target.value as any }))}
                    className="w-full min-h-[44px] rounded-xl px-3 py-2.5 text-sm bg-[var(--ap-active-bg)] border border-[var(--ap-border)] text-[var(--ap-text)] outline-none focus:border-[var(--ap-active-border)] transition-all cursor-pointer"
                  >
                    <option value="center">وسط</option>
                    <option value="start">يمين</option>
                    <option value="end">يسار</option>
                  </select>
                </div>
                <div>
                  <FieldLabel>لون النص</FieldLabel>
                  <input
                    type="color"
                    value={draft.textColor}
                    onChange={(e) => setDraft((d) => ({ ...d, textColor: e.target.value }))}
                    className="w-full min-h-[44px] rounded-xl bg-[var(--ap-active-bg)] border border-[var(--ap-border)] cursor-pointer"
                  />
                </div>
                <div>
                  <FieldLabel>الارتفاع (px)</FieldLabel>
                  <Input
                    value={String(draft.height)}
                    onChange={(v) => setDraft((d) => ({ ...d, height: Number(v) || 44 }))}
                    type="number"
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
                  style={{ colorScheme: "light dark" }}
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-[var(--ap-border)]">
              <PrimaryButton onClick={handleSave}>
                {editing ? "حفظ التعديل" : "نشر اللافتة"}
              </PrimaryButton>
              <SecondaryButton onClick={handleCancel}>إلغاء</SecondaryButton>
            </div>
          </div>
        </Card>
      )}

      {/* List */}
      {items.length === 0 ? (
        <Card>
          <div className="p-12 text-center text-sm text-[var(--ap-muted)]">
            ما فيه لافتات بعد — أنشئ أول لافتة لتظهر فوق الهيدر.
          </div>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id} accent={item.active}>
              <div className="p-4 sm:p-5 flex items-start gap-4">
                {/* Preview thumbnail */}
                <div
                  className="w-32 h-12 rounded-lg overflow-hidden border border-[var(--ap-border)] shrink-0 flex items-center justify-center"
                  style={{
                    backgroundImage: item.imageUrl
                      ? `linear-gradient(to right, rgba(0,0,0,0.5), rgba(0,0,0,0.5)), url(${item.imageUrl})`
                      : "linear-gradient(135deg, #1a1a1a, #2a2a2a)",
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                  }}
                >
                  <span
                    className="text-[10px] font-bold truncate px-1"
                    style={{ color: item.textColor, textShadow: "0 1px 2px rgba(0,0,0,0.6)" }}
                  >
                    {item.text || "(فارغ)"}
                  </span>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="text-base font-bold text-[var(--ap-text)] truncate">{item.text || "(بدون نص)"}</span>
                    <Pill variant={item.active ? "emerald" : "muted"}>
                      {item.active ? "نشط" : "متوقف"}
                    </Pill>
                    <Pill variant="muted">{relativeFromNow(item.expiresAt)}</Pill>
                  </div>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {item.locations.map((loc) => (
                      <span key={loc} className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--ap-active-bg)] text-[var(--ap-muted)] border border-[var(--ap-border)]">
                        {LOCATION_LABELS[loc] || loc}
                      </span>
                    ))}
                  </div>
                  {item.clickUrl && (
                    <div className="text-[11px] text-[var(--ap-muted)] mt-1 truncate">
                      ينقل لـ: <code className="text-[var(--ap-text)]">{item.clickUrl}</code>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <Toggle on={item.active} onClick={() => toggleActive(item)} />
                  <SecondaryButton onClick={() => handleEdit(item)} small>تعديل</SecondaryButton>
                  <DangerButton onClick={() => handleDelete(item.id)} small>حذف</DangerButton>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

/* ─────────────────── shared UI primitives ─────────────────── */

function Card({ children, accent = false }: { children: React.ReactNode; accent?: boolean }) {
  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{
        background: "var(--ap-card)",
        borderColor: accent ? "var(--ap-active-border)" : "var(--ap-border)",
        boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
      }}
    >
      {children}
    </div>
  );
}

function Input({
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
    />
  );
}

function FieldLabel({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <div className="text-[11px] font-semibold text-[var(--ap-muted)] mb-1.5">
      {children} {required && <span className="text-rose-500">*</span>}
    </div>
  );
}

function StatCard({ label, value, accent }: { label: string; value: number; accent?: "emerald" }) {
  return (
    <Card accent={!!accent}>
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
    </Card>
  );
}

function Pill({ children, variant = "default" }: { children: React.ReactNode; variant?: "default" | "muted" | "emerald" }) {
  const styles = {
    default: "bg-[var(--ap-active-bg)] text-[var(--ap-text)] border-[var(--ap-border)]",
    muted: "bg-[var(--ap-active-bg)] text-[var(--ap-muted)] border-[var(--ap-border)]",
    emerald: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30 dark:text-emerald-400",
  };
  return (
    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${styles[variant]}`}>
      {children}
    </span>
  );
}

function PrimaryButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="px-4 py-2 min-h-[40px] rounded-xl text-xs font-bold bg-[var(--ap-text)] text-[var(--ap-bg)] hover:opacity-90 transition-all active:scale-[0.98] flex-1 sm:flex-none"
    >
      {children}
    </button>
  );
}

function SecondaryButton({ children, onClick, small }: { children: React.ReactNode; onClick: () => void; small?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 ${small ? "min-h-[36px]" : "min-h-[40px]"} rounded-lg text-xs font-semibold bg-[var(--ap-active-bg)] text-[var(--ap-text)] border border-[var(--ap-border)] hover:bg-[var(--ap-surface-hover)] transition-all`}
    >
      {children}
    </button>
  );
}

function DangerButton({ children, onClick, small }: { children: React.ReactNode; onClick: () => void; small?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 ${small ? "min-h-[36px]" : "min-h-[40px]"} rounded-lg text-xs font-semibold text-rose-500 bg-rose-500/10 border border-rose-500/30 hover:bg-rose-500/20 transition-all dark:text-rose-400`}
    >
      {children}
    </button>
  );
}

function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="w-9 h-9 rounded-lg flex items-center justify-center text-xl leading-none text-[var(--ap-muted)] hover:bg-[var(--ap-active-bg)] hover:text-[var(--ap-text)] transition-all"
      aria-label="إغلاق"
    >
      ×
    </button>
  );
}

function Toggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`relative w-11 h-6 rounded-full transition-all ${on ? "" : "bg-[var(--ap-active-border)]"}`}
      style={on ? { background: "#10b981" } : {}}
      aria-label={on ? "إيقاف" : "تفعيل"}
    >
      <span
        className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-all ${on ? "start-[22px]" : "start-0.5"}`}
      />
    </button>
  );
}
