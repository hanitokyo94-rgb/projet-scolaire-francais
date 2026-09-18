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
        className="w-[94vw] max-w-[500px] p-0 overflow-hidden border border-white/10 bg-[#0c0e15]/96 backdrop-blur-3xl shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)] rounded-3xl z-[100] text-zinc-100"
        style={{ direction: "rtl" }}
      >
        <DialogTitle className="sr-only">{item.title}</DialogTitle>
        <DialogDescription className="sr-only">{item.description}</DialogDescription>

        {/* Close Button */}
        <button
          onClick={handleClose}
          type="button"
          className="absolute top-3.5 left-3.5 z-30 w-8 h-8 rounded-full bg-black/50 hover:bg-white/15 border border-white/10 flex items-center justify-center text-zinc-400 hover:text-white transition-all cursor-pointer shadow-md"
          aria-label="إغلاق"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Top Cover / Header Artwork (ElevenLabs Aurora Style) */}
        {item.imageUrl ? (
          <div className="relative w-full aspect-[16/9] max-h-[220px] overflow-hidden bg-zinc-950 border-b border-white/5">
            <img
              src={item.imageUrl}
              alt={item.title}
              className="w-full h-full object-cover"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0c0e15] via-transparent to-black/30" />
            {item.badge && (
              <div className="absolute top-4 right-4 z-10">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-500/25 text-blue-200 border border-blue-400/40 backdrop-blur-md shadow-lg shadow-blue-500/20">
                  <Sparkles size={13} />
                  {item.badge}
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="relative w-full h-36 overflow-hidden bg-gradient-to-br from-indigo-950/70 via-slate-900/90 to-blue-950/80 border-b border-white/5 flex items-center justify-center">
            {/* Atmospheric Glow Orbs */}
            <div className="absolute -top-12 -left-12 w-44 h-44 bg-blue-500/20 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-10 -right-10 w-48 h-48 bg-purple-500/20 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(59,130,246,0.18),transparent_70%)]" />

            <div className="relative z-10 flex flex-col items-center text-center p-4">
              <div className="w-13 h-13 rounded-2xl bg-white/[0.08] border border-white/15 shadow-xl backdrop-blur-md flex items-center justify-center mb-2.5 text-blue-400">
                <Sparkles size={26} />
              </div>
              {item.badge && (
                <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold bg-blue-500/25 text-blue-200 border border-blue-400/35 backdrop-blur-md shadow-md shadow-blue-500/10">
                  <Sparkles size={12} />
                  {item.badge}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Modal Body */}
        <div className="p-6 sm:p-7 pt-4 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Header Title & Markdown Description */}
          <div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white leading-snug">
              {item.title}
            </h2>
            {item.description && (
              <NewsMarkdown
                content={item.description}
                className="mt-2.5 text-sm text-zinc-300 leading-relaxed"
              />
            )}
          </div>

          {/* Feature Highlights with 3D Glass Icons (ElevenLabs clean row style) */}
          {features.length > 0 && (
            <div className="space-y-2.5 py-1">
              {features.map((feat) => (
                <div
                  key={feat.id}
                  className="flex items-start gap-3.5 p-3 rounded-2xl bg-white/[0.025] border border-white/[0.07] hover:bg-white/[0.05] transition-all"
                >
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-white/10 to-white/[0.02] border border-white/10 flex items-center justify-center shrink-0 shadow-inner mt-0.5">
                    {renderGlassIcon(feat.icon, 20)}
                  </div>
                  <div className="flex-1 min-w-0 pt-1 text-sm font-medium text-zinc-200 leading-relaxed">
                    {renderInlineMarkdown(feat.text)}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-2 space-y-2.5">
            <Button
              onClick={handlePrimaryCta}
              type="button"
              className="w-full h-12 rounded-2xl font-bold text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-500 hover:from-blue-500 hover:to-indigo-500 shadow-xl shadow-blue-500/25 border border-blue-400/30 transition-all flex items-center justify-center gap-2 group text-sm sm:text-base cursor-pointer"
            >
              <span>{item.ctaLabel || "البدء الآن"}</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
            </Button>

            {item.secondaryCtaLabel ? (
              <Button
                variant="ghost"
                onClick={handleSecondaryCta}
                type="button"
                className="w-full h-10 rounded-xl text-xs text-zinc-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
              >
                {item.secondaryCtaLabel}
              </Button>
            ) : (
              <button
                type="button"
                onClick={handleClose}
                className="w-full text-center text-xs text-zinc-400 hover:text-zinc-200 py-1 transition-colors cursor-pointer"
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
