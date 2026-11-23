import { useEffect, useMemo, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { apiFetch, authHeaders } from "../hooks/core";
import { DateTimePicker } from "@/components/date-time";
import { ColorPickerButton } from "@/components/ui/color-picker";

/* ───────────────────────────── types ───────────────────────────── */

import {
  Sparkles,
  Zap,
  Shield,
  Award,
  Trophy,
  Star,
  Crown,
  Bell,
  Bot,
  Flame,
  Globe,
  Coins,
  Terminal,
  TrendingUp,
} from "@/components/ui/glass-icons";
import {
  AnnouncementModal,
  renderGlassIcon,
  GLASS_ICON_MAP,
  type NewsFeature,
} from "@/components/notifications/AnnouncementModal";
import { renderInlineMarkdown } from "@/components/notifications/NewsMarkdown";
import {
  NEWS_GRADIENT_PRESETS,
  newsGradientCss,
} from "@/components/notifications/NewsGradients";
import { BannerStudioModal } from "./BannerStudioModal";
import { AdminBanner } from "@/components/ui/AdminBanner";
import { Eye, Plus, Trash2 as TrashIcon, Sparkles as SparklesIcon, Wand2, Newspaper } from "lucide-react";

/* ───────────────────────────── types ───────────────────────────── */

interface NewsItem {
  id: string;
  newsId?: string;
  title: string;
  description: string;
  imageUrl?: string;
  badge?: string;
  deliveryMode: "popup_modal" | "notification_only";
  features?: NewsFeature[];
  gradientPreset?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  secondaryCtaLabel?: string;
  secondaryCtaUrl?: string;
  createdAt: string;
  expiresAt?: string;
  views?: string[];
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

const AVAILABLE_GLASS_ICONS = [
  "Sparkles",
  "Zap",
  "Shield",
  "Award",
  "Trophy",
  "Star",
  "Crown",
  "Bot",
  "Flame",
  "Globe",
  "Coins",
  "Terminal",
  "TrendingUp",
];

/* ─────────────────────────── main tab ─────────────────────────── */

export function NewsTab() {
  const [mode, setMode] = useState<TabMode>("news");

  return (
    <div className="space-y-6 pb-8" dir="rtl">
      {/* Live 3D Shader Gradient Header Banner */}
      <AdminBanner
        title="إدارة ونشر الأخبار والإعلانات"
        subtitle="نظام إعلانات SaaS الفورية، إشعارات المنصة، واللافتات الترويجية التفاعلية بتقنية Shader Gradient الرسمية."
        badge="Newsroom v2"
        badgeIcon={<Newspaper className="w-3.5 h-3.5 text-pink-300" />}
        initialPreset="sunset"
        defaultSpeed={0.05}
      />

      {/* Sub-tab toggle */}
      <div className="inline-flex rounded-2xl bg-[var(--ap-active-bg)] border border-[var(--ap-border)] p-1.5 gap-1.5 shadow-sm">
        <SubTabButton active={mode === "news"} onClick={() => setMode("news")}>
          إعلانات الـ SaaS والإشعارات
        </SubTabButton>
        <SubTabButton active={mode === "banners"} onClick={() => setMode("banners")}>
          لافتات الهيدر
        </SubTabButton>
      </div>

      {mode === "news" ? <NewsSection /> : <BannersSection />}
    </div>
  );
}

function SubTabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 rounded-[10px] text-xs font-bold transition-all ${
        active
          ? "bg-[var(--ap-surface)] text-[var(--ap-text)]"
          : "text-[var(--ap-muted)] hover:text-[var(--ap-text)]"
      }`}
    >
      {children}
    </button>
  );
}

/* ─────────────────────── SaaS news section ─────────────────── */

function NewsSection() {
  const { toast } = useToast();
  const [items, setItems] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<NewsItem | null>(null);
  const [creating, setCreating] = useState(false);
  const [previewItem, setPreviewItem] = useState<NewsItem | null>(null);
  const [bannerStudioOpen, setBannerStudioOpen] = useState(false);

  const emptyDraft: NewsItem = {
    id: "",
    title: "",
    description: "",
    imageUrl: "",
    badge: "ميزة جديدة",
    deliveryMode: "popup_modal",
    gradientPreset: "newsroom",
    features: [
      { id: "f_1", icon: "Sparkles", text: "تجربة مستخدم محسّنة بالكامل" },
      { id: "f_2", icon: "Zap", text: "سرعة وأداء فائق في المعالجة" },
    ],
    ctaLabel: "البدء الآن",
    ctaUrl: "",
    secondaryCtaLabel: "تخطي في الوقت الحالي",
    secondaryCtaUrl: "",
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
      setItems(Array.isArray(data) ? data : data.items ?? []);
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
        active: draft.active !== false,
        expiresAt: draft.expiresAt ? new Date(draft.expiresAt).toISOString() : undefined,
      };
      const id = editing ? editing.id || editing.newsId : null;
      if (id) {
        await apiFetch(`/api/admin/news/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...authHeaders() },
          body: JSON.stringify(payload),
        });
        toast({ title: "تم تحديث الإعلان بنجاح" });
      } else {
        await apiFetch("/api/admin/news", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeaders() },
          body: JSON.stringify(payload),
        });
        toast({ title: "تم نشر الإعلان بنجاح" });
      }
      setEditing(null);
      setCreating(false);
      setDraft(emptyDraft);
      await load();
    } catch (err: any) {
      toast({ variant: "destructive", title: "فشل الحفظ", description: err.message });
    }
  };

  const handleDelete = async (rawId: string) => {
    if (!confirm("متأكد من حذف هذا الإعلان نهائياً؟")) return;
    try {
      await apiFetch(`/api/admin/news/${rawId}`, { method: "DELETE", headers: authHeaders() });
      toast({ title: "تم حذف الإعلان" });
      await load();
    } catch (err: any) {
      toast({ variant: "destructive", title: "فشل الحذف", description: err.message });
    }
  };

  const handleEdit = (item: NewsItem) => {
    setEditing(item);
    setCreating(false);
    setDraft({
      ...item,
      active: item.active !== false,
      deliveryMode: item.deliveryMode || "popup_modal",
      gradientPreset: item.gradientPreset || "newsroom",
      badge: item.badge || "",
      features: Array.isArray(item.features) ? item.features : [],
      expiresAt: toLocalInput(item.expiresAt),
    });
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
    const id = item.id || item.newsId || "";
    try {
      await apiFetch(`/api/admin/news/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ ...item, active: !item.active }),
      });
      await load();
    } catch (err: any) {
      toast({ variant: "destructive", title: "فشل التبديل", description: err.message });
    }
  };

  // Features builder helpers
  const handleAddFeature = () => {
    setDraft((prev) => ({
      ...prev,
      features: [
        ...(prev.features || []),
        { id: `f_${Date.now()}`, icon: "Sparkles", text: "" },
      ],
    }));
  };

  const handleRemoveFeature = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      features: (prev.features || []).filter((_, i) => i !== index),
    }));
  };

  const handleUpdateFeature = (index: number, key: "icon" | "text", val: string) => {
    setDraft((prev) => {
      const next = [...(prev.features || [])];
      if (next[index]) {
        next[index] = { ...next[index], [key]: val };
      }
      return { ...prev, features: next };
    });
  };

  const stats = useMemo(() => {
    const total = items.length;
    const active = items.filter((i) => i.active).length;
    const totalViews = items.reduce((sum, i) => sum + (i.viewCount || 0), 0);
    const popupCount = items.filter((i) => i.deliveryMode === "popup_modal").length;
    return { total, active, totalViews, popupCount };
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
    <>
      {/* Stats Cards with Glass Icons */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard label="إجمالي الإعلانات" value={stats.total} />
        <StatCard label="نشطة حالياً" value={stats.active} accent="emerald" />
        <StatCard label="إجمالي المشاهدات" value={stats.totalViews} />
        <StatCard label="نوافذ منبثقة (Modals)" value={stats.popupCount} />
      </div>

      {/* Action bar */}
      {!showForm && (
        <div className="flex items-center gap-3">
          <button
            onClick={handleNew}
            className="px-4 py-2 min-h-[40px] rounded-[10px] text-xs font-bold bg-[var(--ap-text)] text-[var(--ap-bg)] hover:opacity-90 transition-all active:scale-[0.98] min-w-[140px] flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>إعلان SaaS جديد</span>
          </button>
        </div>
      )}

      {/* Form Card */}
      {showForm && (
        <Card accent>
          <div className="p-5 sm:p-6 space-y-6">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--ap-border)] pb-4">
              <div className="flex items-center gap-2">
                <Sparkles size={22} />
                <h4 className="text-lg font-bold text-[var(--ap-text)]">
                  {editing ? "تعديل الإعلان" : "إنشاء إعلان جديد"}
                </h4>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewItem(draft)}
                  className="px-3 py-1.5 rounded-[10px] text-xs font-semibold bg-orange-500/10 text-orange-400 hover:bg-orange-500/20 border border-orange-500/30 flex items-center gap-1.5 transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>معاينة حية (Live Preview)</span>
                </button>
                <CloseButton onClick={handleCancel} />
              </div>
            </div>

            {/* Active Status Switch */}
            <div className="flex items-center justify-between p-4 rounded-2xl bg-[var(--ap-active-bg)] border border-[var(--ap-border)]">
              <div>
                <h5 className="font-bold text-sm text-[var(--ap-text)]">
                  حالة الإعلان: {draft.active ? "نشط ومفعل" : "معطل (مسودة)"}
                </h5>
                <p className="text-xs text-[var(--ap-muted)] mt-0.5">
                  {draft.active
                    ? "الإعلان نشط وسيظهر للمستخدمين فور حفظه."
                    : "الإعلان معطل حالياً ولن يظهر للمستخدمين."}
                </p>
              </div>
              <Toggle on={draft.active} onClick={() => setDraft((d) => ({ ...d, active: !d.active }))} />
            </div>

            {/* Delivery Mode Selector */}
            <div>
              <FieldLabel required>طريقة العرض (Delivery Mode)</FieldLabel>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-1.5">
                <button
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, deliveryMode: "popup_modal" }))}
                  className={`p-4 rounded-[10px] border text-right transition-all flex items-start gap-3 ${
                    draft.deliveryMode === "popup_modal"
                      ? "bg-orange-500/10 border-orange-500/40"
                      : "bg-[var(--ap-active-bg)] border-[var(--ap-border)] hover:border-white/20"
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                    <Sparkles size={20} />
                  </div>
                  <div>
                    <h5 className="font-bold text-sm text-[var(--ap-text)]">
                      نافذة منبثقة عند الدخول (Modal Popup)
                    </h5>
                    <p className="text-xs text-[var(--ap-muted)] mt-1 leading-relaxed">
                      يظهر للمستخدم فور دخوله الموقع لأول مرة، وعند إغلاقه يُحفظ لعدم التكرار ويبقى في الإشعارات.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, deliveryMode: "notification_only" }))}
                  className={`p-4 rounded-[10px] border text-right transition-all flex items-start gap-3 ${
                    draft.deliveryMode === "notification_only"
                      ? "bg-orange-500/10 border-orange-500/40"
                      : "bg-[var(--ap-active-bg)] border-[var(--ap-border)] hover:border-white/20"
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                    <Bell size={20} />
                  </div>
                  <div>
                    <h5 className="font-bold text-sm text-[var(--ap-text)]">
                      قائمة الإشعارات فقط (Notifications Only)
                    </h5>
                    <p className="text-xs text-[var(--ap-muted)] mt-1 leading-relaxed">
                      يظهر في جرس الإشعارات بهدوء دون فتح نافذة منبثقة في وجه المستخدم.
                    </p>
                  </div>
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {/* Badge & Title */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <FieldLabel>شارة التمييز (Badge)</FieldLabel>
                  <Input
                    value={draft.badge ?? ""}
                    onChange={(v) => setDraft((d) => ({ ...d, badge: v }))}
                    placeholder="مثال: NEW, تحديث هام"
                    maxLength={30}
                  />
                </div>
                <div className="sm:col-span-2">
                  <FieldLabel required>العنوان الرئيسي</FieldLabel>
                  <Input
                    value={draft.title}
                    onChange={(v) => setDraft((d) => ({ ...d, title: v }))}
                    placeholder="مثال: مرحباً بك في تجربة Dorx الجديدة"
                    maxLength={120}
                  />
                </div>
              </div>

              {/* Gradient Preset Picker — official shadergradient-style backdrops */}
              <div className="space-y-2">
                <FieldLabel>قالب خلفية الغلاف (Gradient Preset)</FieldLabel>
                <p className="text-[11px] text-[var(--ap-muted)] -mt-1">
                  يُستخدم تلقائياً كغلاف شفقي حي في المودال وغلاف mesh متدرج في لوحة الإشعارات — ما لم ترفع صورة غلاف مخصصة.
                </p>
                <div className="flex flex-wrap gap-2">
                  {Object.values(NEWS_GRADIENT_PRESETS).map((p) => {
                    const selected = (draft.gradientPreset || "newsroom") === p.key;
                    return (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() => setDraft((d) => ({ ...d, gradientPreset: p.key }))}
                        title={p.hintAr}
                        className={`group flex items-center gap-2 rounded-full ps-1.5 pe-3 py-1.5 border text-xs font-bold transition-all cursor-pointer ${
                          selected
                            ? "border-orange-500/60 bg-orange-500/10 text-orange-300"
                            : "border-[var(--ap-border)] bg-[var(--ap-active-bg)] text-[var(--ap-text)] hover:border-[var(--ap-active-border)]"
                        }`}
                      >
                        <span
                          className="w-6 h-6 rounded-full ring-2 ring-black/20 shadow-sm shrink-0"
                          style={{ background: newsGradientCss(p) }}
                        />
                        <span>{p.labelAr}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Description */}
              <div>
                <FieldLabel>الوصف التفصيلي</FieldLabel>
                <textarea
                  value={draft.description}
                  onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                  placeholder="اكتب شرحاً جذاباً ومختصراً للإعلان أو التحديث..."
                  rows={3}
                  maxLength={1000}
                  className="w-full min-h-[80px] rounded-xl px-3 py-2.5 text-sm bg-[var(--ap-active-bg)] border border-[var(--ap-border)] text-[var(--ap-text)] placeholder:text-[var(--ap-muted)] outline-none focus:border-[var(--ap-active-border)] transition-all resize-none"
                />
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-[var(--ap-muted)]">
                  <span>يدعم التنسيق الغني (Markdown): **عريض** و *مائل* و - قوائم نقطية و [روابط](url)</span>
                  <span>{draft.description.length} / 1000</span>
                </div>
              </div>

              {/* Cover Image & Banner Studio */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <FieldLabel>صورة الغلاف (Banner Artwork)</FieldLabel>
                  <button
                    type="button"
                    onClick={() => setBannerStudioOpen(true)}
                    className="text-xs font-bold text-orange-400 hover:text-orange-300 flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-orange-500/10 hover:bg-orange-500/20 border border-orange-500/30 transition-all cursor-pointer active:scale-95"
                  >
                    <Wand2 className="w-3.5 h-3.5 text-orange-400" />
                    <span>أستوديو توليد البانرات الاحترافي (ElevenLabs Studio)</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <Input
                    value={draft.imageUrl ?? ""}
                    onChange={(v) => setDraft((d) => ({ ...d, imageUrl: v }))}
                    placeholder="ضع رابط صورة خارجي أو اضغط على الأستوديو لتوليد بانر فوري..."
                    type="url"
                  />
                  {draft.imageUrl && (
                    <button
                      type="button"
                      onClick={() => setDraft((d) => ({ ...d, imageUrl: "" }))}
                      className="px-3 py-2 text-xs font-bold text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 rounded-[10px] border border-rose-500/20 transition-colors shrink-0 cursor-pointer"
                      title="مسح صورة الغلاف"
                    >
                      مسح
                    </button>
                  )}
                </div>

                {draft.imageUrl && (
                  <div className="relative mt-2 rounded-2xl overflow-hidden border border-[var(--ap-border)] max-h-[160px] max-w-md shadow-lg group">
                    <img src={draft.imageUrl} alt="preview" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setBannerStudioOpen(true)}
                        className="px-3.5 py-1.5 rounded-[10px] bg-[hsl(var(--foreground))] hover:opacity-90 text-[hsl(var(--background))] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        <span>تعديل في الأستوديو</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Feature Highlights Builder */}
              <div className="space-y-2.5 pt-2">
                <div className="flex items-center justify-between">
                  <FieldLabel>المزايا والنقاط البارزة (Feature Bullet Points)</FieldLabel>
                  <button
                    type="button"
                    onClick={handleAddFeature}
                    className="text-xs text-orange-400 hover:text-orange-300 font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة نقطة</span>
                  </button>
                </div>

                {(draft.features || []).map((feat, idx) => (
                  <div
                    key={feat.id || idx}
                    className="flex items-center gap-2 p-2 rounded-xl bg-[var(--ap-active-bg)] border border-[var(--ap-border)]"
                  >
                    {/* Icon Selector */}
                    <div className="relative shrink-0">
                      <select
                        value={feat.icon || "Sparkles"}
                        onChange={(e) => handleUpdateFeature(idx, "icon", e.target.value)}
                        className="h-10 px-2 rounded-lg bg-[var(--ap-surface)] border border-[var(--ap-border)] text-xs text-[var(--ap-text)] outline-none cursor-pointer"
                      >
                        {AVAILABLE_GLASS_ICONS.map((iconName) => (
                          <option key={iconName} value={iconName}>
                            {iconName}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="w-7 h-7 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                      {renderGlassIcon(feat.icon, 18)}
                    </div>

                    {/* Feature text */}
                    <input
                      type="text"
                      value={feat.text}
                      onChange={(e) => handleUpdateFeature(idx, "text", e.target.value)}
                      placeholder="وصف الميزة..."
                      maxLength={100}
                      className="flex-1 bg-transparent text-sm text-[var(--ap-text)] placeholder:text-[var(--ap-muted)] outline-none px-2"
                    />

                    {/* Delete row */}
                    <button
                      type="button"
                      onClick={() => handleRemoveFeature(idx)}
                      className="p-1.5 text-zinc-400 hover:text-rose-400 transition-colors"
                      aria-label="حذف الميزة"
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="space-y-2 p-3 rounded-2xl bg-[var(--ap-active-bg)] border border-[var(--ap-border)]">
                  <FieldLabel>الزر الرئيسي (Primary CTA)</FieldLabel>
                  <Input
                    value={draft.ctaLabel ?? ""}
                    onChange={(v) => setDraft((d) => ({ ...d, ctaLabel: v }))}
                    placeholder="نص الزر: مثلاً (البدء الآن)"
                    maxLength={30}
                  />
                  <Input
                    value={draft.ctaUrl ?? ""}
                    onChange={(v) => setDraft((d) => ({ ...d, ctaUrl: v }))}
                    placeholder="الرابط: /dashboard أو https://..."
                    type="url"
                  />
                </div>

                <div className="space-y-2 p-3 rounded-2xl bg-[var(--ap-active-bg)] border border-[var(--ap-border)]">
                  <FieldLabel>الزر الثانوي (Secondary CTA - اختياري)</FieldLabel>
                  <Input
                    value={draft.secondaryCtaLabel ?? ""}
                    onChange={(v) => setDraft((d) => ({ ...d, secondaryCtaLabel: v }))}
                    placeholder="نص الزر: مثلاً (تخطي في الوقت الحالي)"
                    maxLength={30}
                  />
                  <Input
                    value={draft.secondaryCtaUrl ?? ""}
                    onChange={(v) => setDraft((d) => ({ ...d, secondaryCtaUrl: v }))}
                    placeholder="الرابط: https://... (فارغ = مجرد إغلاق)"
                    type="url"
                  />
                </div>
              </div>

              {/* Expiration */}
              <div>
                <FieldLabel>مدة العرض (فارغ = دائم بدون انتهاء)</FieldLabel>
                <DateTimePicker
                  value={toLocalInput(draft.expiresAt)}
                  onChange={(v) => setDraft((d) => ({ ...d, expiresAt: v }))}
                  placeholder="دائم — بدون انتهاء"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-4 border-t border-[var(--ap-border)]">
              <PrimaryButton onClick={handleSave}>
                {editing ? "حفظ التعديلات" : "نشر الإعلان"}
              </PrimaryButton>
              <button
                type="button"
                onClick={() => setPreviewItem(draft)}
                className="px-4 py-2 min-h-[40px] rounded-[10px] text-xs font-semibold bg-orange-500/10 text-orange-400 hover:bg-orange-500/20 border border-orange-500/30 transition-colors"
              >
                معاينة مباشرة
              </button>
              <SecondaryButton onClick={handleCancel}>إلغاء</SecondaryButton>
            </div>
          </div>
        </Card>
      )}

      {/* Announcements List */}
      {items.length === 0 ? (
        <Card>
          <div className="p-12 text-center text-sm text-[var(--ap-muted)] space-y-2">
            <Sparkles size={32} className="mx-auto text-zinc-400" />
            <p>لا توجد إعلانات بعد — أنشئ أول إعلان SaaS ليراه المستخدمون.</p>
          </div>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const id = item.id || item.newsId || "";
            return (
              <Card key={id} accent={item.active}>
                <div className="p-4 sm:p-5 flex items-start gap-4">
                  {/* Thumbnail */}
                  {item.imageUrl ? (
                    <div className="w-20 h-20 rounded-2xl overflow-hidden border border-[var(--ap-border)] shrink-0 bg-zinc-900">
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="w-20 h-20 rounded-2xl border border-[var(--ap-border)] shrink-0 bg-[var(--ap-active-bg)] flex items-center justify-center">
                      <Sparkles size={28} />
                    </div>
                  )}

                  {/* Body */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1.5">
                      <span className="text-base font-bold text-[var(--ap-text)] truncate">
                        {item.title}
                      </span>
                      {item.badge && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-orange-500/20 text-orange-400 border border-orange-500/30">
                          {item.badge}
                        </span>
                      )}
                      <Pill variant={item.active ? "emerald" : "muted"}>
                        {item.active ? "نشط" : "متوقف"}
                      </Pill>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--ap-active-bg)] text-[var(--ap-text)] border border-[var(--ap-border)]">
                        {item.deliveryMode === "popup_modal"
                          ? "نافذة منبثقة + إشعارات"
                          : "إشعارات فقط"}
                      </span>
                      <Pill>{item.viewCount || 0} مشاهدة</Pill>
                      <Pill variant="muted">{relativeFromNow(item.expiresAt)}</Pill>
                    </div>

                    {item.description && (
                      <p className="text-sm text-[var(--ap-muted)] line-clamp-2 leading-relaxed">
                        {renderInlineMarkdown(item.description)}
                      </p>
                    )}

                    {Array.isArray(item.features) && item.features.length > 0 && (
                      <div className="flex items-center gap-3 mt-2 text-xs text-[var(--ap-muted)]">
                        <span>{item.features.length} نقاط ومزايا مضافة</span>
                      </div>
                    )}

                    <div className="text-[11px] text-[var(--ap-muted)] mt-2">
                      تاريخ النشر: {fmt(item.createdAt)}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewItem(item)}
                      title="معاينة"
                      className="p-2 rounded-[10px] text-zinc-400 hover:text-white bg-[var(--ap-active-bg)] border border-[var(--ap-border)] hover:bg-white/5 transition-colors"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <Toggle on={item.active} onClick={() => toggleActive(item)} />
                    <SecondaryButton onClick={() => handleEdit(item)} small>
                      تعديل
                    </SecondaryButton>
                    <DangerButton onClick={() => handleDelete(id)} small>
                      حذف
                    </DangerButton>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Live Preview Modal */}
      <AnnouncementModal
        item={previewItem}
        open={!!previewItem}
        onOpenChange={(open) => {
          if (!open) setPreviewItem(null);
        }}
      />

      {/* ElevenLabs Style Banner Studio Modal */}
      <BannerStudioModal
        open={bannerStudioOpen}
        onOpenChange={setBannerStudioOpen}
        initialTitle={draft.title || "عنوان الإعلان"}
        initialBadge={draft.badge || "v2 alpha"}
        onApply={(imageUrl) => {
          setDraft((d) => ({ ...d, imageUrl }));
        }}
      />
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
          className="px-4 py-2 min-h-[40px] rounded-[10px] text-xs font-bold bg-[var(--ap-text)] text-[var(--ap-bg)] hover:opacity-90 transition-all active:scale-[0.98] min-w-[160px]"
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
                        className={`px-3 py-2 min-h-[36px] rounded-[10px] text-xs font-bold border transition-all ${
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
                  <div className="[&>button]:w-full [&>button]:min-h-[44px]">
                    <ColorPickerButton
                      value={draft.textColor}
                      onChange={(c) => setDraft((d) => ({ ...d, textColor: c }))}
                      align="end"
                      className="w-full h-11"
                    />
                  </div>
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
                <DateTimePicker
                  value={toLocalInput(draft.expiresAt)}
                  onChange={(v) => setDraft((d) => ({ ...d, expiresAt: v }))}
                  placeholder="دائم — بدون انتهاء"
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
      className="px-4 py-2 min-h-[40px] rounded-[10px] text-xs font-bold bg-[var(--ap-text)] text-[var(--ap-bg)] hover:opacity-90 transition-all active:scale-[0.98] flex-1 sm:flex-none"
    >
      {children}
    </button>
  );
}

function SecondaryButton({ children, onClick, small }: { children: React.ReactNode; onClick: () => void; small?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 ${small ? "min-h-[36px]" : "min-h-[40px]"} rounded-[10px] text-xs font-semibold bg-[var(--ap-active-bg)] text-[var(--ap-text)] border border-[var(--ap-border)] hover:bg-[var(--ap-surface-hover)] transition-all`}
    >
      {children}
    </button>
  );
}

function DangerButton({ children, onClick, small }: { children: React.ReactNode; onClick: () => void; small?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 ${small ? "min-h-[36px]" : "min-h-[40px]"} rounded-[10px] text-xs font-semibold text-rose-500 bg-rose-500/10 border border-rose-500/30 hover:bg-rose-500/20 transition-all dark:text-rose-400`}
    >
      {children}
    </button>
  );
}

function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="w-9 h-9 rounded-[10px] flex items-center justify-center text-xl leading-none text-[var(--ap-muted)] hover:bg-[var(--ap-active-bg)] hover:text-[var(--ap-text)] transition-all"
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
