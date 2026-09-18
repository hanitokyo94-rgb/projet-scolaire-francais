import React, { useState, useMemo } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import {
  Bell,
  Inbox,
} from "@/components/ui/glass-icons";
import { Check, Clock, ExternalLink } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import {
  type NewsItem,
  getVisitorId,
  markNewsItemAsSeen,
  AnnouncementModal,
  NEWSROOM_V2_SHADER,
} from "./AnnouncementModal";
import { renderInlineMarkdown, stripMarkdown } from "./NewsMarkdown";

function formatRelativeTime(dateString?: string): string {
  if (!dateString) return "";
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = Math.max(0, now.getTime() - date.getTime());
  const diffMinutes = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const diffMonths = Math.floor(diffDays / 30);
  const diffYears = Math.floor(diffDays / 365);

  if (diffMinutes < 1) return "الآن";
  if (diffMinutes < 60) return `منذ ${diffMinutes} دقيقة`;
  if (diffHours < 24) return `منذ ${diffHours} ساعة`;
  if (diffDays === 1) return "أمس";
  if (diffDays < 30) return `منذ ${diffDays} يوم`;
  if (diffMonths === 1) return "منذ شهر";
  if (diffMonths === 2) return "منذ شهرين";
  if (diffMonths < 12) return `منذ ${diffMonths} أشهر`;
  if (diffYears === 1) return "منذ سنة";
  return `منذ ${diffYears} سنوات`;
}

export function NotificationsBell() {
  const queryClient = useQueryClient();
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [inspectItem, setInspectItem] = useState<NewsItem | null>(null);

  const { data: newsItems = [], isLoading } = useQuery<NewsItem[]>({
    queryKey: ["/api/news"],
    queryFn: async () => {
      const vid = getVisitorId();
      const res = await api.get("/news", {
        headers: { "x-visitor-id": vid },
      });
      return Array.isArray(res.data) ? res.data : [];
    },
    staleTime: 1000 * 60 * 2, // 2 minutes
    refetchOnWindowFocus: true,
  });

  // Calculate unread items considering both server state and local storage
  const unreadCount = useMemo(() => {
    return newsItems.filter((item) => {
      const id = item.id || item.newsId;
      if (!id) return false;
      const localSeen = typeof window !== "undefined" ? localStorage.getItem(`drox_seen_news_${id}`) : null;
      if (localSeen === "true") return false;
      return !item.isSeen;
    }).length;
  }, [newsItems]);

  const handleMarkAllAsRead = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      newsItems.forEach((item) => {
        const id = item.id || item.newsId;
        if (id) {
          localStorage.setItem(`drox_seen_news_${id}`, "true");
        }
      });

      const vid = getVisitorId();
      await api.post(
        "/news/mark-all-read",
        {},
        {
          headers: { "x-visitor-id": vid },
        }
      );

      queryClient.setQueryData<NewsItem[]>(["/api/news"], (old) => {
        if (!old) return [];
        return old.map((item) => ({ ...item, isSeen: true }));
      });
    } catch {
      // ignore
    }
  };

  const handleItemClick = (item: NewsItem) => {
    const id = item.id || item.newsId || "";
    markNewsItemAsSeen(id);

    queryClient.setQueryData<NewsItem[]>(["/api/news"], (old) => {
      if (!old) return [];
      return old.map((i) => ((i.id || i.newsId) === id ? { ...i, isSeen: true } : i));
    });

    setInspectItem(item);
    setPopoverOpen(false);
  };

  return (
    <>
      <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="relative p-2 rounded-xl text-zinc-300 hover:text-white hover:bg-white/5 border border-transparent hover:border-white/10 transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
            aria-label="الإشعارات والتحديثات"
          >
            <Bell size={20} />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-red-600 text-[10px] font-black text-white ring-2 ring-[#0c0e15] shadow-[0_0_12px_rgba(239,68,68,0.9)]">
                <span className="animate-ping absolute inset-0 rounded-full bg-red-500 opacity-75 pointer-events-none" />
                <span className="relative z-10 leading-none">{unreadCount > 9 ? "+9" : unreadCount}</span>
              </span>
            )}
          </button>
        </PopoverTrigger>

        <PopoverContent
          align="end"
          sideOffset={8}
          className="w-[380px] sm:w-[440px] p-0 overflow-hidden border border-white/10 bg-[#0c0e15]/96 backdrop-blur-3xl shadow-[0_20px_50px_rgba(0,0,0,0.7)] rounded-3xl text-zinc-100 z-[90]"
          style={{ direction: "rtl" }}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/5 bg-white/[0.02]">
            <div className="flex items-center gap-2.5">
              <span className="font-bold text-sm text-white tracking-tight">الإشعارات والتحديثات</span>
              {unreadCount > 0 && (
                <span className="px-2.5 py-0.5 text-[11px] font-bold bg-red-500/20 text-red-300 border border-red-500/30 rounded-full shadow-sm shadow-red-500/20">
                  {unreadCount} غير مقروء
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllAsRead}
                className="text-xs text-zinc-400 hover:text-red-400 flex items-center gap-1.5 transition-colors py-1 px-2.5 rounded-lg hover:bg-white/5 cursor-pointer font-medium"
              >
                <Check className="w-3.5 h-3.5" />
                <span>تحديد الكل كمقروء</span>
              </button>
            )}
          </div>

          {/* Feed List (ElevenLabs style cards) */}
          <div className="max-h-[460px] overflow-y-auto divide-y divide-white/[0.05] p-1.5">
            {isLoading ? (
              <div className="p-10 text-center text-xs text-zinc-400 space-y-3">
                <div className="w-7 h-7 border-2 border-red-500 border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="font-medium">جاري مزامنة الإشعارات...</p>
              </div>
            ) : newsItems.length === 0 ? (
              <div className="p-12 text-center space-y-3.5">
                <div className="w-14 h-14 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-center mx-auto text-zinc-400 shadow-inner">
                  <Inbox size={28} />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-zinc-200">أنت على اطلاع بكل جديد</p>
                  <p className="text-xs text-zinc-400">لا توجد إشعارات أو تحديثات جديدة حالياً</p>
                </div>
              </div>
            ) : (
              newsItems.map((item) => {
                const id = item.id || item.newsId;
                const localSeen =
                  typeof window !== "undefined"
                    ? localStorage.getItem(`drox_seen_news_${id}`) === "true"
                    : false;
                const isRead = item.isSeen || localSeen;

                // Clean snippet without raw bullet prefixes
                const lines = (item.description || "")
                  .split("\n")
                  .map((l) => l.replace(/^[-*•]\s+/, "").replace(/^#{1,6}\s+/, "").trim())
                  .filter(Boolean);
                const snippet = lines.slice(0, 2).join(" ");

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`w-full text-right p-3.5 sm:p-4 rounded-2xl transition-all cursor-pointer flex items-start gap-3.5 group hover:bg-white/[0.04] ${
                      !isRead ? "bg-red-500/[0.06] border border-red-500/15" : "bg-transparent border border-transparent"
                    }`}
                  >
                    {/* Content Details */}
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <h4 className="text-sm font-bold text-zinc-100 group-hover:text-red-300 transition-colors truncate">
                            {item.title}
                          </h4>
                          {item.badge && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/20 text-red-300 border border-red-500/30 shrink-0">
                              {item.badge}
                            </span>
                          )}
                        </div>

                        {!isRead && (
                          <span className="w-2.5 h-2.5 rounded-full bg-red-500 shrink-0 ring-4 ring-red-500/20 shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
                        )}
                      </div>

                      {snippet && (
                        <p className="text-xs text-zinc-400 leading-relaxed line-clamp-2">
                          {renderInlineMarkdown(snippet)}
                        </p>
                      )}

                      <div className="flex items-center gap-2 pt-0.5 text-[11px] text-zinc-500 font-medium">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-zinc-500" />
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                    </div>

                    {/* Side Thumbnail — Newsroom v2 shader tint (NO glass icon) */}
                    <div className="w-16 h-16 sm:w-20 sm:h-16 rounded-2xl bg-zinc-950 border border-white/10 overflow-hidden shrink-0 relative shadow-sm group-hover:border-white/20 transition-colors">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          loading="lazy"
                        />
                      ) : (
                        <div
                          className="w-full h-full"
                          style={{
                            background: `linear-gradient(135deg, ${NEWSROOM_V2_SHADER.color1} 0%, ${NEWSROOM_V2_SHADER.color2} 55%, ${NEWSROOM_V2_SHADER.color3} 140%)`,
                          }}
                        >
                          <div
                            className="w-full h-full"
                            style={{
                              background:
                                "radial-gradient(circle at 30% 25%, rgba(255,255,255,0.35), transparent 55%)",
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </PopoverContent>
      </Popover>

      {/* Detail Modal if clicked */}
      <AnnouncementModal
        item={inspectItem}
        open={!!inspectItem}
        onOpenChange={(open) => {
          if (!open) setInspectItem(null);
        }}
      />
    </>
  );
}
