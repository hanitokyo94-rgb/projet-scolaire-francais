import React, { useState, useMemo } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Bell, Check, Clock, Inbox, Sparkles } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAppTheme } from "@/lib/use-app-theme";
import {
  type NewsItem,
  getVisitorId,
  markNewsItemAsSeen,
  AnnouncementModal,
} from "./AnnouncementModal";
import { NewsGradientCover, resolveNewsGradient } from "./NewsGradients";
import { stripMarkdown } from "./NewsMarkdown";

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

function cleanSnippet(description?: string, max = 180): string {
  const lines = (description || "")
    .split("\n")
    .map((l) => l.replace(/^[-*•]\s+/, "").replace(/^#{1,6}\s+/, "").trim())
    .filter(Boolean);
  return stripMarkdown(lines.slice(0, 3).join(" ")).slice(0, max);
}

/* ────────────────────────────────────────────────────────────────────────────
   NotificationsBell — the What's New / Notifications dropdown panel (v2).

   Structure (ElevenLabs-changelog style, light & dark aware):
   · Near-full-width white panel (rounded-2xl) sliding from the header.
   · Update cards stacked vertically, separated by thin light dividers.
   · FIRST (newest) card = hero: bold title on top, gray description,
     then a large full-width 16:9 mesh-gradient banner (grain + clean
     white title centered inside), publish date below the banner.
   · Following cards = compact horizontal rows: title + description on
     the text side, ~112px gradient thumbnail with the title inside on
     the other side.
   · Every card gets its own signature gradient (shader preset rendition).
   ──────────────────────────────────────────────────────────────────────── */
export function NotificationsBell() {
  const { isDark } = useAppTheme();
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

  /* theme tokens */
  const triggerCls = isDark
    ? "text-zinc-300 hover:text-white hover:bg-white/5 hover:border-white/10"
    : "text-zinc-500 hover:text-zinc-900 hover:bg-black/[0.045] hover:border-black/[0.08]";
  const panelCls = isDark
    ? "border border-white/10 bg-[#0d0d0d]/[0.98] shadow-[0_30px_80px_-16px_rgba(0,0,0,0.8)] text-zinc-100"
    : "border border-black/[0.07] bg-white shadow-[0_32px_90px_-24px_rgba(15,15,35,0.3)] text-zinc-900";
  const headerCls = isDark
    ? "border-b border-white/[0.06] bg-white/[0.02]"
    : "border-b border-black/[0.05] bg-black/[0.012]";
  const unreadChipCls = isDark
    ? "bg-red-500/15 text-red-300 border border-red-500/30"
    : "bg-red-500/[0.08] text-red-600 border border-red-500/25";
  const markAllCls = isDark
    ? "text-zinc-400 hover:text-red-300 hover:bg-white/5"
    : "text-zinc-500 hover:text-red-600 hover:bg-black/[0.04]";
  const dividerCls = isDark ? "divide-white/[0.06]" : "divide-black/[0.06]";
  const titleHeroCls = isDark ? "text-white" : "text-zinc-950";
  const titleCompactCls = isDark ? "text-zinc-100" : "text-zinc-900";
  const descCls = isDark ? "text-zinc-400" : "text-zinc-500";
  const dateCls = isDark ? "text-zinc-500" : "text-zinc-400";
  const spinBorderCls = "border-red-500 border-t-transparent";
  const emptyBoxCls = isDark
    ? "bg-white/[0.03] border-white/10 text-zinc-400"
    : "bg-black/[0.02] border-black/[0.07] text-zinc-400";
  const emptyTitleCls = isDark ? "text-zinc-200" : "text-zinc-700";
  const emptySubCls = isDark ? "text-zinc-500" : "text-zinc-400";
  const badgeHeroCls = isDark
    ? "bg-zinc-900/80 text-zinc-200 border-white/15"
    : "bg-white/90 text-zinc-700 border-black/10";
  const badgeCoverCls =
    "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold bg-white/15 text-white border border-white/25 backdrop-blur-sm";

  return (
    <>
      <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={`relative p-1.5 rounded-[10px] border border-transparent transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-orange-500 cursor-pointer ${triggerCls}`}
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
          align="center"
          sideOffset={10}
          avoidCollisions
          className={`w-[min(94vw,820px)] p-0 overflow-hidden rounded-2xl backdrop-blur-3xl z-[90] ${panelCls}`}
          style={{ direction: "rtl" }}
        >
          {/* Header */}
          <div className={`flex items-center justify-between px-5 sm:px-6 py-4 ${headerCls}`}>
            <div className="flex items-center gap-2.5">
              <span className="font-bold text-[15px] tracking-tight">ما الجديد</span>
              {unreadCount > 0 && (
                <span className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full ${unreadChipCls}`}>
                  {unreadCount} غير مقروء
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllAsRead}
                className={`text-xs flex items-center gap-1.5 transition-colors py-1 px-2.5 rounded-[10px] cursor-pointer font-medium ${markAllCls}`}
              >
                <Check className="w-3.5 h-3.5" />
                <span>تحديد الكل كمقروء</span>
              </button>
            )}
          </div>

          {/* Feed — cards separated by thin dividers */}
          <div className="max-h-[76vh] overflow-y-auto">
            {isLoading ? (
              <div className="p-12 text-center text-xs space-y-3">
                <div className={`w-7 h-7 border-2 ${spinBorderCls} rounded-full animate-spin mx-auto`} />
                <p className={`font-medium ${isDark ? "text-zinc-400" : "text-zinc-500"}`}>
                  جاري مزامنة الإشعارات...
                </p>
              </div>
            ) : newsItems.length === 0 ? (
              <div className="p-14 text-center space-y-3.5">
                <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto shadow-inner ${emptyBoxCls}`}>
                  <Inbox size={28} />
                </div>
                <div className="space-y-1">
                  <p className={`text-sm font-semibold ${emptyTitleCls}`}>أنت على اطلاع بكل جديد</p>
                  <p className={`text-xs ${emptySubCls}`}>لا توجد إشعارات أو تحديثات جديدة حالياً</p>
                </div>
              </div>
            ) : (
              <div className={`divide-y ${dividerCls}`}>
                {newsItems.map((item, index) => {
                  const id = item.id || item.newsId;
                  const localSeen =
                    typeof window !== "undefined"
                      ? localStorage.getItem(`drox_seen_news_${id}`) === "true"
                      : false;
                  const isRead = item.isSeen || localSeen;
                  const preset = resolveNewsGradient(item);
                  const snippet = cleanSnippet(item.description);
                  const dateLabel = formatRelativeTime(item.createdAt);
                  const isHero = index === 0;

                  /* ── HERO card (newest) ── */
                  if (isHero) {
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleItemClick(item)}
                        className={`group w-full text-right p-5 sm:p-6 pb-5 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-orange-500 focus:outline-none ${
                          isDark ? "hover:bg-white/[0.02]" : "hover:bg-black/[0.015]"
                        }`}
                      >
                        {/* Title on top — bold black, 18-20px */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-1.5">
                              {item.badge && (
                                <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10.5px] font-bold border ${badgeHeroCls}`}>
                                  {item.badge}
                                </span>
                              )}
                              {!isRead && (
                                <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold bg-red-500/10 text-red-500 border border-red-500/25">
                                  <Sparkles className="w-2.5 h-2.5" />
                                  جديد
                                </span>
                              )}
                            </div>
                            <h3 className={`text-lg sm:text-xl font-extrabold tracking-tight leading-snug ${titleHeroCls}`}>
                              {item.title}
                            </h3>
                          </div>
                          {!isRead && (
                            <span className="mt-2 w-2.5 h-2.5 rounded-full bg-red-500 shrink-0 shadow-[0_0_10px_rgba(239,68,68,0.85)]" />
                          )}
                        </div>

                        {/* Description — medium gray, 2-3 comfortable lines */}
                        {snippet && (
                          <p className={`mt-2 text-sm leading-[1.8] line-clamp-3 ${descCls}`}>
                            {snippet}
                          </p>
                        )}

                        {/* Full-width 16:9 banner — mesh gradient + grain + centered white title */}
                        <div className="mt-4">
                          <div className={`relative w-full aspect-[16/9] sm:aspect-[21/9] rounded-xl overflow-hidden ring-1 shadow-sm group-hover:shadow-md transition-shadow ${
                            isDark ? "ring-white/10" : "ring-black/[0.06]"
                          }`}>
                            {/* gradient base always renders; artwork overlays it when present */}
                            <NewsGradientCover preset={preset} className="absolute inset-0" scrim={false} />
                            {item.imageUrl && (
                              <img
                                src={item.imageUrl}
                                alt={item.title}
                                className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                                loading="lazy"
                                onError={(e) => { e.currentTarget.style.display = "none"; }}
                              />
                            )}
                            {/* readability veil + centered clean white title */}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/15 to-black/10 pointer-events-none" />
                            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                              {item.badge && (
                                <span className={`mb-2 ${badgeCoverCls}`}>{item.badge}</span>
                              )}
                              <span className="text-xl sm:text-2xl font-extrabold text-white tracking-tight leading-snug [text-shadow:0_2px_18px_rgba(0,0,0,0.45)] line-clamp-2">
                                {item.title}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Date below the banner — small light gray */}
                        <div className={`mt-3 flex items-center gap-1.5 text-[11px] font-medium ${dateCls}`}>
                          <Clock className="w-3 h-3" />
                          {dateLabel}
                        </div>
                      </button>
                    );
                  }

                  /* ── COMPACT cards (thumbnail layout) ── */
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleItemClick(item)}
                      className={`group w-full text-right p-4 sm:p-5 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-orange-500 focus:outline-none ${
                        isDark ? "hover:bg-white/[0.02]" : "hover:bg-black/[0.015]"
                      }`}
                    >
                      {/* RTL: first child renders on the RIGHT → thumbnail right, text left */}
                      <div className="flex items-stretch gap-4">
                        {/* Thumbnail — gradient with title inside */}
                        <div className={`relative w-[104px] h-[104px] sm:w-[118px] sm:h-[118px] rounded-xl overflow-hidden ring-1 shrink-0 shadow-sm group-hover:shadow-md transition-shadow ${
                          isDark ? "ring-white/10" : "ring-black/[0.06]"
                        }`}>
                          {item.imageUrl && (
                            <img
                              src={item.imageUrl}
                              alt={item.title}
                              className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                              loading="lazy"
                              onError={(e) => { e.currentTarget.style.display = "none"; }}
                            />
                          )}
                          {!item.imageUrl && (
                            <>
                              <NewsGradientCover preset={preset} className="absolute inset-0" scrim={false} />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/20 to-black/10 pointer-events-none" />
                              <div className="absolute inset-0 flex items-center justify-center px-2.5 text-center pointer-events-none">
                                <span className="text-[11px] sm:text-xs font-bold text-white leading-snug [text-shadow:0_1px_8px_rgba(0,0,0,0.45)] line-clamp-3">
                                  {item.title}
                                </span>
                              </div>
                            </>
                          )}
                          {!isRead && (
                            <span className="absolute top-1.5 left-1.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-white/50 shadow-[0_0_8px_rgba(239,68,68,0.9)]" />
                          )}
                        </div>

                        {/* Text block — title, description, date */}
                        <div className="flex-1 min-w-0 flex flex-col justify-center space-y-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            {item.badge && (
                              <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[9.5px] font-bold border ${badgeHeroCls}`}>
                                {item.badge}
                              </span>
                            )}
                            <h4 className={`text-[15px] font-bold tracking-tight leading-snug line-clamp-1 ${titleCompactCls}`}>
                              {item.title}
                            </h4>
                          </div>

                          {snippet && (
                            <p className={`text-xs leading-[1.75] line-clamp-2 ${descCls}`}>
                              {snippet}
                            </p>
                          )}

                          <div className={`flex items-center gap-1.5 text-[11px] font-medium pt-0.5 ${dateCls}`}>
                            <Clock className="w-3 h-3" />
                            {dateLabel}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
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
