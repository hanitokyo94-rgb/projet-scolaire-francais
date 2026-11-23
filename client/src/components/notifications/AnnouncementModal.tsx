import React, { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { TextureButton as Button } from "@/components/ui/texture-button";
import { ShaderGradientView } from "@/components/ui/ShaderGradientView";
import {
  Sparkles,
  Zap,
  Shield,
  ShieldCheck,
  Award,
  Trophy,
  Star,
  Crown,
  Bell,
  Bot,
  Flame,
  Globe,
  Heart,
  Mail,
  MessageSquare,
  Settings,
  Volume2,
  Users,
  CheckCircle,
  TrendingUp,
  Coins,
  Gift,
  Compass,
  BookOpen,
  Terminal,
  Workflow,
  Rocket,
} from "lucide-react";
import { ArrowLeft, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAppTheme } from "@/lib/use-app-theme";
import { NewsMarkdown, renderInlineMarkdown, type NewsTone } from "./NewsMarkdown";
import {
  NEWS_GRADIENT_PRESETS,
  NEWS_GRAIN_URI,
  newsGradientCss,
  resolveNewsGradient,
  type NewsGradientPreset,
} from "./NewsGradients";

export interface NewsFeature {
  id: string;
  icon?: string;
  text: string;
}

export interface NewsItem {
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
  isSeen?: boolean;
  viewCount?: number;
  createdAt: string;
}

export function getVisitorId(): string {
  if (typeof window === "undefined") return "";
  let vid = localStorage.getItem("drox_visitor_id");
  if (!vid) {
    vid = "v_" + Math.random().toString(36).slice(2, 10) + "_" + Date.now().toString(36);
    localStorage.setItem("drox_visitor_id", vid);
  }
  return vid;
}

export function markNewsItemAsSeen(newsId: string) {
  if (!newsId) return;
  try {
    localStorage.setItem(`drox_seen_news_${newsId}`, "true");
    const vid = getVisitorId();
    api.post(`/news/${encodeURIComponent(newsId)}/view`, {}, {
      headers: { "x-visitor-id": vid },
    }).catch(() => {});
  } catch {
    // ignore
  }
}

/* Legacy icon-name table — kept ONLY as data for the NewsTab editor.
   The Newsroom v2 announcement display itself renders small gray
   outline (lucide) icons — never glass icons. */
export const GLASS_ICON_MAP: Record<string, React.ComponentType<any>> = {
  Sparkles,
  Zap,
  Shield,
  ShieldCheck,
  Award,
  Trophy,
  Star,
  Crown,
  Bell,
  Bot,
  Flame,
  Globe,
  Heart,
  Mail,
  MessageSquare,
  Settings,
  Volume2,
  Users,
  CheckCircle,
  TrendingUp,
  Coins,
  Gift,
  Compass,
  BookOpen,
  Terminal,
  Workflow,
  Rocket: Flame,
};

/** Small gray outline icon set for feature rows (lucide, per design spec). */
const FEATURE_OUTLINE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Sparkles,
  Zap,
  Shield,
  ShieldCheck,
  Award,
  Trophy,
  Star,
  Crown,
  Bell,
  Bot,
  Flame,
  Globe,
  Heart,
  Mail,
  MessageSquare,
  Settings,
  Volume2,
  Users,
  CheckCircle,
  TrendingUp,
  Coins,
  Gift,
  Compass,
  BookOpen,
  Terminal,
  Workflow,
  Rocket,
};

export function renderGlassIcon(iconName?: string, size = 20, className = "") {
  const IconComp = (iconName && GLASS_ICON_MAP[iconName]) || Sparkles;
  return <IconComp size={size} className={className} />;
}

/* ── Newsroom v2 — the official announcement template ────────────────
   · Cover: the LIVE ShaderGradient for the item's gradientPreset
     (defaults to the official newsroom shader: waterPlane, #ff007f →
     #7f00ff → #00ffff, grain on, speed 0.05, brightness 1.15) with
     the newsroom masthead laid over it — badge, bold title, date line.
     A custom image replaces the shader ONLY when the admin explicitly
     attached artwork (imageUrl).
   · NO glass icons on the cover — feature highlights are quiet rows
     with small gray outline icons.
   · Body: markdown description + pill primary CTA + bordered secondary
     CTA with an overlapping avatar stack. Theme-aware (light/dark). */
export const NEWSROOM_V2_SHADER = NEWS_GRADIENT_PRESETS.newsroom;

function formatNewsroomDate(dateString?: string): string {
  try {
    if (!dateString) return "";
    return new Intl.DateTimeFormat("ar", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(dateString));
  } catch {
    return "";
  }
}

/** Decorative overlapping avatar stack (premium SaaS touch on secondary CTA). */
function AvatarStack({ tone, preset }: { tone: NewsTone; preset: NewsGradientPreset }) {
  const ringCls = tone === "dark" ? "ring-[#0d0d0d]" : "ring-white";
  const ringed = [preset, NEWS_GRADIENT_PRESETS.ocean, NEWS_GRADIENT_PRESETS.citrus];
  return (
    <span className="flex items-center shrink-0" aria-hidden>
      {ringed.map((p, i) => (
        <span
          key={p.key}
          className={`h-6 w-6 rounded-full ring-2 ${ringCls} shadow-sm`}
          style={{
            background: newsGradientCss(p),
            marginInlineStart: i === 0 ? 0 : "-9px",
          }}
        />
      ))}
    </span>
  );
}

interface AnnouncementModalProps {
  item: NewsItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDismiss?: () => void;
}

export function AnnouncementModal({
  item,
  open,
  onOpenChange,
  onDismiss,
}: AnnouncementModalProps) {
  const { isDark } = useAppTheme();
  if (!item) return null;

  const tone: NewsTone = isDark ? "dark" : "light";
  const preset = resolveNewsGradient(item);
  const features = (item.features || []).filter((f) => f.text?.trim());
  const dateLabel = formatNewsroomDate(item.createdAt);

  /* theme tokens */
  const panelCls = isDark
    ? "bg-[#0d0d0d]/[0.97] border-white/10 text-zinc-100 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)]"
    : "bg-white/[0.97] border-black/[0.08] text-zinc-900 shadow-[0_25px_70px_-20px_rgba(15,15,35,0.35)]";
  const scrimCls = isDark
    ? "bg-gradient-to-t from-[#0d0d0d] via-[#0d0d0d]/20 to-transparent"
    : "bg-gradient-to-t from-black/55 via-black/15 to-transparent";
  const closeBtnCls = isDark
    ? "bg-black/45 hover:bg-white/15 border-white/10 text-zinc-300 hover:text-white"
    : "bg-white/70 hover:bg-white border-black/10 text-zinc-600 hover:text-zinc-900";
  const featureIconCls = isDark ? "text-zinc-500" : "text-zinc-400";
  const featureTextCls = isDark ? "text-zinc-200" : "text-zinc-700";
  const primaryBtnCls = isDark
    ? "bg-white text-zinc-900 hover:bg-zinc-200 shadow-lg shadow-black/30"
    : "bg-zinc-900 text-white hover:bg-zinc-800 shadow-lg shadow-zinc-900/20";
  const secondaryBtnCls = isDark
    ? "border-white/15 text-zinc-200 hover:bg-white/[0.06]"
    : "border-black/[0.14] text-zinc-800 hover:bg-black/[0.045]";
  const quietSkipCls = isDark ? "text-zinc-400 hover:text-zinc-200" : "text-zinc-400 hover:text-zinc-600";

  const handleClose = () => {
    markNewsItemAsSeen(item.id || item.newsId || "");
    onOpenChange(false);
    onDismiss?.();
  };

  const handlePrimaryCta = () => {
    markNewsItemAsSeen(item.id || item.newsId || "");
    if (item.ctaUrl) {
      if (item.ctaUrl.startsWith("http")) {
        window.open(item.ctaUrl, "_blank", "noopener,noreferrer");
      } else {
        window.location.href = item.ctaUrl;
      }
    }
    onOpenChange(false);
    onDismiss?.();
  };

  const handleSecondaryCta = () => {
    markNewsItemAsSeen(item.id || item.newsId || "");
    if (item.secondaryCtaUrl) {
      if (item.secondaryCtaUrl.startsWith("http")) {
        window.open(item.secondaryCtaUrl, "_blank", "noopener,noreferrer");
      } else {
        window.location.href = item.secondaryCtaUrl;
      }
    }
    onOpenChange(false);
    onDismiss?.();
  };

  /* ── Cover: preset shader with optional artwork overlaid ── */
  const cover = (
    <div className="relative w-full aspect-[16/9] max-h-[230px] overflow-hidden bg-zinc-950">
      {/* Live shader base — always renders (fallback when artwork fails) */}
      <div className="absolute inset-0">
        <ShaderGradientView
          className="w-full h-full"
          pointerEvents="none"
          type={preset.type}
          uSpeed={preset.uSpeed}
          color1={preset.color1}
          color2={preset.color2}
          color3={preset.color3}
          grain={preset.grain}
          brightness={preset.brightness}
        />
      </div>
      {item.imageUrl && (
        <img
          src={item.imageUrl}
          alt=""
          className="absolute inset-0 w-full h-full object-cover"
          loading="lazy"
          onError={(e) => { e.currentTarget.style.display = "none"; }}
        />
      )}
      {/* Readability scrim for the masthead */}
      <div className={`absolute inset-0 pointer-events-none ${scrimCls}`} />
      {/* Newsroom masthead */}
      <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 text-right pointer-events-none">
        <div className="mb-2 flex items-center justify-end gap-2">
          {item.badge && (
            <span className="inline-flex items-center rounded-full px-3 py-1 text-[11px] font-bold bg-white/15 text-white border border-white/25 backdrop-blur-sm">
              {item.badge}
            </span>
          )}
          <span className="inline-flex items-center rounded-full px-3 py-1 text-[11px] font-bold bg-black/25 text-white/85 border border-white/15 backdrop-blur-sm">
            إعلان رسمي
          </span>
        </div>
        <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white leading-snug [text-shadow:0_2px_14px_rgba(0,0,0,0.45)]">
          {item.title}
        </h2>
        {dateLabel && (
          <p className="mt-1.5 text-[11px] font-semibold text-white/70">
            {dateLabel}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={(v) => (!v ? handleClose() : onOpenChange(v))}>
      <DialogContent
        className={`w-[94vw] max-w-[500px] p-0 overflow-hidden border backdrop-blur-3xl rounded-3xl z-[100] [&>button:last-of-type]:hidden ${panelCls}`}
        style={{ direction: "rtl" }}
      >
        <DialogTitle className="sr-only">{item.title}</DialogTitle>
        <DialogDescription className="sr-only">{item.description}</DialogDescription>

        {cover}

        {/* Close Button */}
        <button
          onClick={handleClose}
          type="button"
          className={`absolute top-3.5 left-3.5 z-30 w-8 h-8 rounded-full border flex items-center justify-center transition-all cursor-pointer shadow-md ${closeBtnCls}`}
          aria-label="إغلاق"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Body — description, outline-icon feature rows, pill CTAs */}
        <div className="p-6 sm:p-7 pt-5 space-y-5 max-h-[70vh] overflow-y-auto">
          {item.description && (
            <NewsMarkdown
              content={item.description}
              tone={tone}
              className={`text-sm leading-relaxed ${isDark ? "text-zinc-300" : "text-zinc-600"}`}
            />
          )}

          {/* Feature highlights — small gray outline icons per spec */}
          {features.length > 0 && (
            <ul className="space-y-2.5">
              {features.map((feat) => {
                const IconComp =
                  (feat.icon && FEATURE_OUTLINE_ICONS[feat.icon]) || Sparkles;
                return (
                  <li
                    key={feat.id}
                    className="flex items-start gap-3 text-sm leading-relaxed"
                  >
                    <span
                      className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg border ${
                        isDark
                          ? "border-white/[0.07] bg-white/[0.035]"
                          : "border-black/[0.06] bg-black/[0.03]"
                      }`}
                    >
                      <IconComp className={`h-3.5 w-3.5 ${featureIconCls}`} />
                    </span>
                    <span className={`flex-1 min-w-0 ${featureTextCls}`}>
                      {renderInlineMarkdown(feat.text, tone)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Actions — black pill primary + bordered secondary with avatar stack */}
          {(item.ctaLabel || item.ctaUrl) && (
            <div className="pt-1 space-y-2.5">
              <Button
                onClick={handlePrimaryCta}
                type="button"
                className={`w-full h-11 rounded-full font-bold transition-all flex items-center justify-center gap-2 text-sm sm:text-base cursor-pointer border-0 ${primaryBtnCls}`}
              >
                <span>{item.ctaLabel || "ابدأ الآن"}</span>
                <ArrowLeft className="w-4 h-4" />
              </Button>

              {item.secondaryCtaLabel ? (
                <button
                  type="button"
                  onClick={handleSecondaryCta}
                  className={`w-full h-11 rounded-full font-semibold text-sm flex items-center justify-center gap-2.5 border transition-all cursor-pointer ${secondaryBtnCls}`}
                >
                  <AvatarStack tone={tone} preset={preset} />
                  <span>{item.secondaryCtaLabel}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleClose}
                  className={`w-full text-center text-xs py-1.5 transition-colors cursor-pointer ${quietSkipCls}`}
                >
                  تخطي في الوقت الحالي
                </button>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Global watcher component: mounts in AppContent.
 * Automatically checks for unread modal announcements on first visit.
 * Displays only once and persists seen state in localStorage + server DB.
 */
export function AnnouncementModalWatcher() {
  const [activeItem, setActiveItem] = useState<NewsItem | null>(null);
  const [open, setOpen] = useState(false);

  const { data: newsItems } = useQuery<NewsItem[]>({
    queryKey: ["/api/news"],
    queryFn: async () => {
      const vid = getVisitorId();
      const res = await api.get("/news", {
        headers: { "x-visitor-id": vid },
      });
      return res.data;
    },
    staleTime: 1000 * 60 * 3, // 3 minutes
  });

  useEffect(() => {
    if (!newsItems || !Array.isArray(newsItems) || newsItems.length === 0) return;

    // Find first unread item intended for popup_modal
    const unreadModal = newsItems.find((item) => {
      const id = item.id || item.newsId;
      if (!id) return false;
      if (item.deliveryMode !== "popup_modal") return false;

      // Check client-side persistence
      const localSeen = localStorage.getItem(`drox_seen_news_${id}`);
      if (localSeen === "true") return false;

      // Check server seen flag
      if (item.isSeen) return false;

      return true;
    });

    if (unreadModal) {
      // Small graceful delay after page load before displaying modal
      const timer = setTimeout(() => {
        setActiveItem(unreadModal);
        setOpen(true);
      }, 700);

      return () => clearTimeout(timer);
    }
  }, [newsItems]);

  if (!activeItem) return null;

  return (
    <AnnouncementModal
      item={activeItem}
      open={open}
      onOpenChange={setOpen}
      onDismiss={() => {
        setActiveItem(null);
      }}
    />
  );
}
