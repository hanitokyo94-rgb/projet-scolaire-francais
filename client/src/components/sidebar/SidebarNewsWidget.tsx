import { useEffect, useState, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Megaphone, X } from "lucide-react";
import {
  InfoCard,
  InfoCardContent,
  InfoCardTitle,
  InfoCardDescription,
  InfoCardMedia,
  InfoCardFooter,
  InfoCardDismiss,
  InfoCardAction,
} from "@/components/ui/info-card";
import { getSession, authHeaders } from "@/lib/auth";

/**
 * SidebarNewsWidget — renders active news items as InfoCards at the top of
 * the sidebar (desktop) and as a center-screen overlay (mobile).
 *
 * - Each news item appears ONCE per user. Once dismissed (via the X button
 *   or by clicking the CTA), it's marked as seen on the server and never
 *   shown again to that user.
 * - On desktop, multiple news items stack at the top of the sidebar nav.
 * - On mobile, the most recent unseen item floats in the center of the
 *   screen (above the dashboard), with a backdrop tap to dismiss.
 * - Items expire automatically once their `expiresAt` passes (server-side).
 */

interface NewsItem {
  id: string;
  title: string;
  description: string;
  imageUrl?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  createdAt: string;
  expiresAt?: string;
  viewCount?: number;
  active: boolean;
}

async function fetchNews(): Promise<NewsItem[]> {
  const session = getSession();
  if (!session?.token) return [];
  try {
    const res = await fetch("/api/news", {
      headers: { ...authHeaders() },
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

async function markNewsSeen(newsId: string): Promise<void> {
  const session = getSession();
  if (!session?.token) return;
  try {
    await fetch(`/api/news/${newsId}/view`, {
      method: "POST",
      headers: { ...authHeaders() },
    });
  } catch {
    // swallow — non-critical
  }
}

/** Desktop widget: stacks InfoCards at the top of the sidebar nav. */
export function SidebarNewsWidget() {
  const qc = useQueryClient();
  const { data: newsItems = [] } = useQuery<NewsItem[]>({
    queryKey: ["sidebar-news"],
    queryFn: fetchNews,
    staleTime: 60_000,
    refetchOnMount: true,
  });

  const handleDismiss = useCallback(
    async (newsId: string) => {
      // Optimistically remove from local list
      qc.setQueryData<NewsItem[]>(["sidebar-news"], (old) => (old || []).filter((n) => n.id !== newsId));
      // Mark as seen on the server (fire-and-forget)
      await markNewsSeen(newsId);
      // Refetch after a moment to pick up any newly-active items
      setTimeout(() => qc.invalidateQueries({ queryKey: ["sidebar-news"] }), 500);
    },
    [qc],
  );

  if (newsItems.length === 0) return null;

  return (
    <div className="px-2 pb-2 space-y-2">
      {newsItems.slice(0, 3).map((item) => (
        <SidebarNewsCard key={item.id} item={item} onDismiss={() => handleDismiss(item.id)} />
      ))}
    </div>
  );
}

/** A single InfoCard instance for one news item. */
function SidebarNewsCard({ item, onDismiss }: { item: NewsItem; onDismiss: () => void }) {
  return (
    <InfoCard
      storageKey={`news_${item.id}`}
      dismissType="once"
      onDismiss={onDismiss}
      className="bg-[#16171a] border-white/10 text-[var(--ap-text,#fff)]"
    >
      <InfoCardContent>
        <div className="flex items-center gap-1.5 mb-1">
          <Megaphone size={11} className="text-sky-400 shrink-0" />
          <span className="text-[9px] font-bold uppercase tracking-wider text-sky-400">إعلان</span>
        </div>
        <InfoCardTitle className="text-[12px] font-bold text-[var(--ap-text,#fff)]">
          {item.title}
        </InfoCardTitle>
        {item.description && (
          <InfoCardDescription className="text-[10.5px] text-[var(--ap-muted,#999)]">
            {item.description}
          </InfoCardDescription>
        )}
        {item.imageUrl && (
          <InfoCardMedia
            media={[{ src: item.imageUrl, alt: item.title }]}
            shrinkHeight={60}
            expandHeight={120}
            loading="lazy"
          />
        )}
        <InfoCardFooter>
          <InfoCardDismiss className="text-[10px] text-[var(--ap-muted,#999)] hover:text-[var(--ap-text,#fff)] transition-colors">
            إخفاء
          </InfoCardDismiss>
          {item.ctaUrl && (
            <InfoCardAction>
              <a
                href={item.ctaUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onDismiss}
                className="flex flex-row items-center gap-1 text-[10px] text-sky-400 hover:text-sky-300 underline"
              >
                {item.ctaLabel || "اعرف المزيد"} <ExternalLink size={10} />
              </a>
            </InfoCardAction>
          )}
        </InfoCardFooter>
      </InfoCardContent>
    </InfoCard>
  );
}

/**
 * MobileNewsOverlay — full-screen center card shown once per news item on
 * mobile devices. Backdrop tap dismisses + marks as seen.
 */
export function MobileNewsOverlay() {
  const qc = useQueryClient();
  const [currentIndex, setCurrentIndex] = useState(0);
  const { data: newsItems = [] } = useQuery<NewsItem[]>({
    queryKey: ["sidebar-news"],
    queryFn: fetchNews,
    staleTime: 60_000,
    refetchOnMount: true,
  });

  const handleDismiss = useCallback(
    async (newsId: string) => {
      await markNewsSeen(newsId);
      setCurrentIndex((i) => i + 1);
      qc.invalidateQueries({ queryKey: ["sidebar-news"] });
    },
    [qc],
  );

  // Reset index when the list shrinks
  useEffect(() => {
    if (currentIndex >= newsItems.length) setCurrentIndex(0);
  }, [newsItems.length, currentIndex]);

  // Only show on mobile viewports (width < 768)
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  if (!isMobile || newsItems.length === 0 || currentIndex >= newsItems.length) return null;
  const item = newsItems[currentIndex];

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-6"
      onClick={() => handleDismiss(item.id)}
    >
      <div
        className="relative max-w-sm w-full rounded-2xl border border-white/15 bg-[#16171a] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          type="button"
          onClick={() => handleDismiss(item.id)}
          className="absolute top-2 right-2 z-10 p-1.5 rounded-lg bg-black/40 text-white/70 hover:text-white hover:bg-black/60 transition-all"
          aria-label="إغلاق"
        >
          <X size={16} />
        </button>

        {/* Header banner */}
        <div className="px-4 pt-4 pb-2 flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-sky-500/20 border border-sky-500/30 flex items-center justify-center shrink-0">
            <Megaphone size={14} className="text-sky-400" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[9px] font-bold uppercase tracking-wider text-sky-400">إعلان جديد</div>
            <div className="text-[10px] text-white/50">
              {newsItems.length > 1 ? `${currentIndex + 1} من ${newsItems.length}` : ""}
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="px-4 pb-4">
          <h3 className="text-base font-bold text-white mb-1">{item.title}</h3>
          {item.description && (
            <p className="text-[12px] text-white/70 leading-relaxed mb-3">{item.description}</p>
          )}
          {item.imageUrl && (
            <div className="rounded-lg overflow-hidden border border-white/10 mb-3 max-h-40">
              <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
            </div>
          )}
          {item.ctaUrl && (
            <a
              href={item.ctaUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => handleDismiss(item.id)}
              className="block w-full text-center py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-white text-xs font-bold transition-all"
            >
              {item.ctaLabel || "اعرف المزيد"}
            </a>
          )}
          {!item.ctaUrl && (
            <button
              type="button"
              onClick={() => handleDismiss(item.id)}
              className="block w-full text-center py-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition-all"
            >
              تم
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
