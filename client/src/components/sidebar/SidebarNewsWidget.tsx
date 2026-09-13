import { useEffect, useState, useCallback, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getSession, authHeaders } from "@/lib/auth";

/**
 * SidebarNewsWidget — renders active news items as iOS-style frosted glass
 * cards at the BOTTOM of the sidebar (above the user footer).
 *
 * Color system:
 *   - Surfaces use --ap-card / --ap-active-bg (auto-flipped dark↔light)
 *   - Text uses --ap-text (high contrast in both themes)
 *   - Muted text uses --ap-muted
 *   - Borders use --ap-border (auto-flipped)
 *   - Brand accent is amber #f59e0b — hard-coded, NOT the gray --brand var
 *
 * Mobile overlay supports swipe-right-to-dismiss with pointer events.
 */

const BRAND = "#f59e0b"; // amber-500 — Drox brand accent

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
    const res = await fetch("/api/news", { headers: { ...authHeaders() } });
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
  } catch {}
}

/* ─────────────────── desktop sidebar widget ─────────────────── */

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
      qc.setQueryData<NewsItem[]>(["sidebar-news"], (old) => (old || []).filter((n) => n.id !== newsId));
      await markNewsSeen(newsId);
      setTimeout(() => qc.invalidateQueries({ queryKey: ["sidebar-news"] }), 500);
    },
    [qc],
  );

  if (newsItems.length === 0) return null;

  return (
    <div className="px-2 pt-3 pb-2 mt-2 space-y-2 border-t border-[var(--ap-border)]">
      <div className="text-[9px] font-bold uppercase tracking-[0.15em] text-[var(--ap-muted)] px-2 mb-1">
        الأخبار
      </div>
      {newsItems.slice(0, 3).map((item) => (
        <SidebarNewsCard key={item.id} item={item} onDismiss={() => handleDismiss(item.id)} />
      ))}
    </div>
  );
}

/**
 * Frosted glass card — uses --ap-card for the base color (auto-flipped),
 * layered with backdrop-blur for the iOS feel. No blue, no icon.
 */
function SidebarNewsCard({ item, onDismiss }: { item: NewsItem; onDismiss: () => void }) {
  return (
    <div
      onClick={onDismiss}
      className="relative cursor-pointer rounded-2xl overflow-hidden transition-all hover:scale-[1.02] active:scale-[0.98]"
      style={{
        background: "var(--ap-card)",
        border: "1px solid var(--ap-border)",
        backdropFilter: "blur(20px) saturate(1.6)",
        WebkitBackdropFilter: "blur(20px) saturate(1.6)",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
      }}
    >
      {/* Image — covers the top */}
      {item.imageUrl && (
        <div className="relative w-full h-20 overflow-hidden">
          <img src={item.imageUrl} alt="" className="w-full h-full object-cover" />
          {/* Gradient fade from image to card body — uses currentColor trick */}
          <div
            className="absolute inset-x-0 bottom-0 h-8"
            style={{ background: "linear-gradient(to bottom, transparent, var(--ap-card))" }}
          />
        </div>
      )}

      {/* Body */}
      <div className="p-3">
        <div className="text-[12.5px] font-bold text-[var(--ap-text)] leading-snug line-clamp-2">
          {item.title}
        </div>
        {item.description && (
          <div className="text-[10.5px] text-[var(--ap-muted)] mt-1 leading-relaxed line-clamp-2">
            {item.description}
          </div>
        )}
        {item.ctaUrl && item.ctaLabel && (
          <div
            className="mt-2 text-[10.5px] font-bold flex items-center gap-1"
            style={{ color: BRAND }}
          >
            <span>{item.ctaLabel}</span>
            <span>→</span>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─────────────────── mobile swipe overlay ─────────────────── */

export function MobileNewsOverlay() {
  const qc = useQueryClient();
  const [currentIndex, setCurrentIndex] = useState(0);
  const { data: newsItems = [] } = useQuery<NewsItem[]>({
    queryKey: ["sidebar-news"],
    queryFn: fetchNews,
    staleTime: 60_000,
    refetchOnMount: true,
  });

  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startX = useRef(0);
  const startY = useRef(0);
  const [isHorizontalSwipe, setIsHorizontalSwipe] = useState<boolean | null>(null);

  const handleDismiss = useCallback(
    async (newsId: string) => {
      await markNewsSeen(newsId);
      setCurrentIndex((i) => i + 1);
      qc.invalidateQueries({ queryKey: ["sidebar-news"] });
    },
    [qc],
  );

  useEffect(() => {
    if (currentIndex >= newsItems.length) setCurrentIndex(0);
  }, [newsItems.length, currentIndex]);

  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  if (!isMobile || newsItems.length === 0 || currentIndex >= newsItems.length) return null;
  const item = newsItems[currentIndex];
  const SWIPE_THRESHOLD = 100;

  const onPointerDown = (e: React.PointerEvent) => {
    setIsDragging(true);
    setIsHorizontalSwipe(null);
    startX.current = e.clientX;
    startY.current = e.clientY;
    setDragX(0);
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - startX.current;
    const dy = e.clientY - startY.current;
    if (isHorizontalSwipe === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      setIsHorizontalSwipe(Math.abs(dx) > Math.abs(dy));
    }
    if (isHorizontalSwipe) {
      setDragX(Math.max(0, dx));
    }
  };

  const onPointerUp = () => {
    if (!isDragging) return;
    setIsDragging(false);
    if (dragX > SWIPE_THRESHOLD) {
      handleDismiss(item.id);
    }
    setDragX(0);
    setIsHorizontalSwipe(null);
  };

  const cardOpacity = Math.max(0.3, 1 - dragX / 400);
  const cardRotation = dragX * 0.05;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-6"
      style={{
        background: "rgba(0,0,0,0.6)",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
      }}
    >
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{
          transform: `translateX(${dragX}px) rotate(${cardRotation}deg)`,
          opacity: cardOpacity,
          transition: isDragging ? "none" : "transform 0.3s ease, opacity 0.3s ease",
          touchAction: "pan-y",
        }}
        className="relative max-w-sm w-full rounded-3xl overflow-hidden cursor-grab active:cursor-grabbing"
      >
        <div
          className="relative"
          style={{
            background: "var(--ap-card)",
            border: "1px solid var(--ap-border)",
            backdropFilter: "blur(40px) saturate(2)",
            WebkitBackdropFilter: "blur(40px) saturate(2)",
            boxShadow: "0 24px 80px rgba(0,0,0,0.5)",
          }}
        >
          {item.imageUrl && (
            <div className="relative w-full h-48 overflow-hidden">
              <img src={item.imageUrl} alt="" className="w-full h-full object-cover" />
            </div>
          )}

          <div className="p-6">
            {newsItems.length > 1 && (
              <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-[var(--ap-muted)] mb-2">
                إعلان · {currentIndex + 1} من {newsItems.length}
              </div>
            )}

            <h3 className="text-xl font-bold text-[var(--ap-text)] leading-tight mb-2">
              {item.title}
            </h3>
            {item.description && (
              <p className="text-sm text-[var(--ap-muted)] leading-relaxed mb-4">
                {item.description}
              </p>
            )}

            {item.ctaUrl && (
              <a
                href={item.ctaUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDismiss(item.id);
                }}
                className="block text-center py-3 rounded-2xl font-bold text-sm text-black transition-all hover:brightness-110 active:scale-[0.98]"
                style={{
                  background: `linear-gradient(135deg, ${BRAND} 0%, #d97706 100%)`,
                  boxShadow: `0 4px 16px ${BRAND}40`,
                }}
              >
                {item.ctaLabel || "اعرف المزيد"}
              </a>
            )}

            <div className="mt-4 text-center text-[10px] text-[var(--ap-muted)]">
              اسحب لليمين للإغلاق ←
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
