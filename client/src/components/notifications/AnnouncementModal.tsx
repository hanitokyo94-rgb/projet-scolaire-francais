import React, { useEffect, useState, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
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
import { ArrowRight, ExternalLink, X } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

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
    fetch(`/api/news/${encodeURIComponent(newsId)}/view`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-visitor-id": vid,
      },
      credentials: "include",
    }).catch(() => {
      // Background non-blocking
    });
  } catch {
    // ignore
  }
}

// Map icon names to Nucleo 3D Glass Icons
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

  const features = item.features || [];

  return (
    <Dialog open={open} onOpenChange={(v) => (!v ? handleClose() : onOpenChange(v))}>
      <DialogContent
        className="w-[94vw] max-w-[480px] p-0 overflow-hidden border border-white/10 bg-[#0d1017]/95 backdrop-blur-2xl shadow-2xl rounded-3xl z-[100] text-zinc-100"
        style={{ direction: "rtl" }}
      >
        <DialogTitle className="sr-only">{item.title}</DialogTitle>
        <DialogDescription className="sr-only">{item.description}</DialogDescription>

        {/* Close Button */}
        <button
          onClick={handleClose}
          type="button"
          className="absolute top-4 left-4 z-20 w-8 h-8 rounded-full bg-black/40 hover:bg-white/10 border border-white/10 flex items-center justify-center text-zinc-400 hover:text-white transition-colors"
          aria-label="إغلاق"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Top Cover / Header Artwork */}
        {item.imageUrl ? (
          <div className="relative w-full aspect-[16/9] overflow-hidden bg-zinc-900/60 border-b border-white/5">
            <img
              src={item.imageUrl}
              alt={item.title}
              className="w-full h-full object-cover"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0d1017] via-transparent to-black/20" />
            {item.badge && (
              <div className="absolute top-4 right-4 z-10">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-500/20 text-blue-300 border border-blue-400/30 backdrop-blur-md shadow-lg shadow-blue-500/10">
                  <Sparkles size={14} />
                  {item.badge}
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="relative w-full pt-8 pb-4 px-6 bg-gradient-to-b from-blue-950/20 to-transparent">
            {item.badge && (
              <div className="mb-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-500/20 text-blue-300 border border-blue-400/30 backdrop-blur-md">
                  <Sparkles size={14} />
                  {item.badge}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Modal Body */}
        <div className="p-6 sm:p-7 pt-3 space-y-5">
          {/* Header Title & Subtitle */}
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white leading-snug">
              {item.title}
            </h2>
            {item.description && (
              <p className="mt-2 text-sm text-zinc-300 leading-relaxed whitespace-pre-line">
                {item.description}
              </p>
            )}
          </div>

          {/* Feature Highlights with 3D Glass Icons */}
          {features.length > 0 && (
            <div className="space-y-2.5 py-1">
              {features.map((feat) => (
                <div
                  key={feat.id}
                  className="flex items-center gap-3.5 p-2.5 rounded-2xl bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.05] transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-white/10 to-white/[0.02] border border-white/10 flex items-center justify-center shrink-0 shadow-inner">
                    {renderGlassIcon(feat.icon, 20)}
                  </div>
                  <span className="text-sm font-medium text-zinc-200 leading-snug">
                    {feat.text}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-2 space-y-2.5">
            <Button
              onClick={handlePrimaryCta}
              type="button"
              className="w-full h-12 rounded-2xl font-semibold text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-500 hover:from-blue-500 hover:to-indigo-500 shadow-xl shadow-blue-500/25 border border-blue-400/30 transition-all flex items-center justify-center gap-2 group"
            >
              <span>{item.ctaLabel || "البدء الآن"}</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
            </Button>

            {item.secondaryCtaLabel ? (
              <Button
                variant="ghost"
                onClick={handleSecondaryCta}
                type="button"
                className="w-full h-10 rounded-xl text-xs text-zinc-400 hover:text-white hover:bg-white/5 transition-colors"
              >
                {item.secondaryCtaLabel}
              </Button>
            ) : (
              <button
                type="button"
                onClick={handleClose}
                className="w-full text-center text-xs text-zinc-400 hover:text-zinc-200 py-1 transition-colors"
              >
                تخطي في الوقت الحالي
              </button>
            )}
          </div>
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
      const res = await fetch("/api/news", {
        headers: { "x-visitor-id": vid },
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch news");
      return res.json();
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
