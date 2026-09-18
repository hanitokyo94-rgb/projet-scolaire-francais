import React, { useState, useMemo } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import {
  Bell,
  Sparkles,
  Inbox,
  CheckCircle2,
} from "@/components/ui/glass-icons";
import { Check, Clock, ExternalLink } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  type NewsItem,
  getVisitorId,
  markNewsItemAsSeen,
  AnnouncementModal,
} from "./AnnouncementModal";

function formatRelativeTime(dateString?: string): string {
  if (!dateString) return "";
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMinutes = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffMinutes < 1) return "الآن";
  if (diffMinutes < 60) return `منذ ${diffMinutes} دقيقة`;
  if (diffHours < 24) return `منذ ${diffHours} ساعة`;
  if (diffDays === 1) return "أمس";
  if (diffDays < 30) return `منذ ${diffDays} يوم`;
  return date.toLocaleDateString("ar-EG", { month: "short", day: "numeric" });
}

export function NotificationsBell() {
  const queryClient = useQueryClient();
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [inspectItem, setInspectItem] = useState<NewsItem | null>(null);

  const { data: newsItems = [], isLoading } = useQuery<NewsItem[]>({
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
      // Mark all in local storage
      newsItems.forEach((item) => {
        const id = item.id || item.newsId;
        if (id) {
          localStorage.setItem(`drox_seen_news_${id}`, "true");
        }
      });

      // Call API
      const vid = getVisitorId();
      await fetch("/api/news/mark-all-read", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-visitor-id": vid,
        },
        credentials: "include",
      });

      // Optimistically update React Query cache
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

    // Optimistically mark this item as seen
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
            className="relative p-2 rounded-xl text-zinc-300 hover:text-white hover:bg-white/5 border border-transparent hover:border-white/10 transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            aria-label="الإشعارات والتحديثات"
          >
            <Bell size={20} />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-blue-500 ring-2 ring-[#0a0c10]" />
              </span>
            )}
          </button>
        </PopoverTrigger>

        <PopoverContent
          align="end"
          sideOffset={8}
          className="w-[360px] sm:w-[410px] p-0 overflow-hidden border border-white/10 bg-[#0c0e14]/95 backdrop-blur-2xl shadow-2xl rounded-2xl text-zinc-100 z-[90]"
          style={{ direction: "rtl" }}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/5 bg-white/[0.02]">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm text-white">الإشعارات والتحديثات</span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 text-[11px] font-medium bg-blue-500/20 text-blue-300 border border-blue-500/30 rounded-full">
                  {unreadCount} جديد
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllAsRead}
                className="text-xs text-zinc-400 hover:text-blue-400 flex items-center gap-1 transition-colors py-0.5 px-1.5 rounded hover:bg-white/5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>تحديد كمقروء</span>
              </button>
            )}
          </div>

          {/* Feed List */}
          <div className="max-h-[420px] overflow-y-auto divide-y divide-white/[0.04]">
            {isLoading ? (
              <div className="p-8 text-center text-xs text-zinc-400 space-y-2">
                <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" />
                <p>جاري تحميل الإشعارات...</p>
              </div>
            ) : newsItems.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-center mx-auto text-zinc-400">
                  <Inbox size={26} />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-zinc-300">أنت على اطلاع بكل جديد</p>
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

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`w-full text-right p-3.5 flex items-start gap-3 transition-colors hover:bg-white/[0.04] ${
                      !isRead ? "bg-blue-950/15" : "bg-transparent"
                    }`}
                  >
                    {/* Thumbnail / Glass Icon */}
                    <div className="w-12 h-12 rounded-xl bg-zinc-900 border border-white/10 overflow-hidden shrink-0 flex items-center justify-center relative">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <Sparkles size={22} />
                      )}
                    </div>

                    {/* Content Details */}
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs sm:text-sm font-semibold text-zinc-100 truncate">
                          {item.title}
                        </h4>
                        {!isRead && (
                          <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0 ring-2 ring-blue-500/20" />
                        )}
                      </div>

                      <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                        {item.description}
                      </p>

                      <div className="flex items-center gap-2 pt-0.5 text-[11px] text-zinc-400">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-zinc-400" />
                          {formatRelativeTime(item.createdAt)}
                        </span>
                        {item.badge && (
                          <>
                            <span className="text-zinc-600">•</span>
                            <span className="text-blue-400 font-medium">{item.badge}</span>
                          </>
                        )}
                      </div>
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
