import React, { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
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
} from "@/components/ui/glass-icons";
import { ArrowRight, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { NewsMarkdown, renderInlineMarkdown } from "./NewsMarkdown";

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
   The Newsroom v2 announcement display itself renders NO glass icons. */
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

export function renderGlassIcon(iconName?: string, size = 20, className = "") {
  const IconComp = (iconName && GLASS_ICON_MAP[iconName]) || Sparkles;
  return <IconComp size={size} className={className} />;
}

/* ── Newsroom v2 — the official announcement template ────────────────
   · Cover: the LIVE official ShaderGradient (waterPlane, #ff007f →
     #7f00ff → #00ffff, grain on, speed 0.05, brightness 1.15) with the
     newsroom masthead laid over it — badge, bold title, date line.
     A custom image replaces the shader ONLY when the admin explicitly
     attached artwork (imageUrl).
   · NO glass icons anywhere — feature highlights are plain hairline rows.
   · Simple body: markdown description + one quiet primary CTA. */
export const NEWSROOM_V2_SHADER = {
  type: "waterPlane" as const,
  uSpeed: 0.05,
  color1: "#ff007f",
  color2: "#7f00ff",
  color3: "#00ffff",
  grain: "on" as const,
  brightness: 1.15,
};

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
  if (!item) return null;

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

  const features = (item.features || []).filter((f) => f.text?.trim());
  const dateLabel = formatNewsroomDate(item.createdAt);

  /* ── Cover: official Newsroom shader (or custom artwork if attached) ── */
  const cover = item.imageUrl ? (
    <div className="relative w-full aspect-[16/9] max-h-[220px] overflow-hidden bg-zinc-950">
      <img
        src={item.imageUrl}
        alt=""
        className="w-full h-full object-cover"
        loading="lazy"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0c0e15] via-[#0c0e15]/25 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 text-right">
        {item.badge && (
          <span className="mb-2 inline-flex items-center rounded-full px-3 py-1 text-[11px] font-bold bg-white/15 text-white border border-white/25 backdrop-blur-sm">
            {item.badge}
          </span>
        )}
        <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white leading-snug [text-shadow:0_2px_14px_rgba(0,0,0,0.45)]">
          {item.title}
        </h2>
      </div>
    </div>
  ) : (
    <div className="relative w-full h-[185px] sm:h-[205px] overflow-hidden bg-[#12041d]">
      {/* Official DROX Newsroom v2 shader — live, no glass icon, no emblem */}
      <div className="absolute inset-0">
        <ShaderGradientView
          className="w-full h-full"
          pointerEvents="none"
          {...NEWSROOM_V2_SHADER}
        />
      </div>
      {/* Readability scrim for the masthead */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0c0e15] via-[#0c0e15]/20 to-transparent pointer-events-none" />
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
        className="w-[94vw] max-w-[500px] p-0 overflow-hidden border border-white/10 bg-[#0c0e15]/97 backdrop-blur-3xl shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)] rounded-3xl z-[100] text-zinc-100 [&>button:last-of-type]:hidden"
        style={{ direction: "rtl" }}
      >
        <DialogTitle className="sr-only">{item.title}</DialogTitle>
        <DialogDescription className="sr-only">{item.description}</DialogDescription>

        {cover}

        {/* Close Button */}
        <button
          onClick={handleClose}
          type="button"
          className="absolute top-3.5 left-3.5 z-30 w-8 h-8 rounded-full bg-black/45 hover:bg-white/15 border border-white/10 flex items-center justify-center text-zinc-300 hover:text-white transition-all cursor-pointer shadow-md"
          aria-label="إغلاق"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Body — simple: description, plain feature rows, one quiet CTA */}
        <div className="p-6 sm:p-7 pt-5 space-y-5 max-h-[70vh] overflow-y-auto">
          {item.description && (
            <NewsMarkdown
              content={item.description}
              className="text-sm text-zinc-300 leading-relaxed"
            />
          )}

          {/* Feature highlights — plain rows, NO glass icons */}
          {features.length > 0 && (
            <ul className="space-y-2.5">
              {features.map((feat) => (
                <li
                  key={feat.id}
                  className="flex items-start gap-3 text-sm text-zinc-200 leading-relaxed"
                >
                  <span
                    aria-hidden
                    className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{
                      background: "linear-gradient(135deg, #ff007f 0%, #7f00ff 100%)",
                    }}
                  />
                  <span className="flex-1 min-w-0">
                    {renderInlineMarkdown(feat.text)}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {/* Actions — one quiet primary button, skip as plain text */}
          {(item.ctaLabel || item.ctaUrl) && (
            <div className="pt-1">
              <Button
                onClick={handlePrimaryCta}
                type="button"
                className="w-full h-11 rounded-2xl font-bold text-zinc-900 bg-white hover:bg-zinc-200 shadow-lg transition-all flex items-center justify-center gap-2 text-sm sm:text-base cursor-pointer border-0"
              >
                <span>{item.ctaLabel || "البدء الآن"}</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
              </Button>

              {item.secondaryCtaLabel ? (
                <button
                  type="button"
                  onClick={handleSecondaryCta}
                  className="mt-2.5 w-full text-center text-xs text-zinc-400 hover:text-zinc-200 py-1 transition-colors cursor-pointer"
                >
                  {item.secondaryCtaLabel}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleClose}
                  className="mt-2.5 w-full text-center text-xs text-zinc-400 hover:text-zinc-200 py-1 transition-colors cursor-pointer"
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
