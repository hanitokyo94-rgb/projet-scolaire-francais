import { useEffect, useState, useMemo } from "react";
import { useLocation } from "wouter";

/**
 * HeaderBannerOverlay — thin rectangular bar shown ABOVE the dashboard
 * header (or any page). Admin-controlled via /api/header-banners.
 *
 * Features:
 * - Background image (cover) + dark gradient overlay for text readability
 * - Custom text + optional subtext
 * - Click-through URL (tap anywhere on the banner = navigate)
 * - Admin chooses which page types to show on: landing / dashboard / user
 *   / admin / docs / blog / all
 * - Auto-expires when expiresAt passes
 * - Multiple banners: only the FIRST active one matching the current
 *   location is shown (top of the list = highest priority)
 */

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

/**
 * Resolve the current location key from the URL pathname.
 * Used to filter which banners should show here.
 */
function resolveLocationKey(pathname: string): string | null {
  if (pathname === "/" || pathname === "/home") return "landing";
  if (pathname.startsWith("/dashboard/")) return "dashboard";
  if (pathname.startsWith("/admin")) return "admin";
  if (pathname.startsWith("/docs")) return "docs";
  if (pathname === "/blog" || pathname.startsWith("/blog/")) return "blog";
  if (
    pathname === "/membership" ||
    pathname === "/settings" ||
    pathname === "/usage" ||
    pathname === "/notifications"
  ) {
    return "user";
  }
  return null;
}

/**
 * Fetch the active banner for a given location. Returns the first
 * matching banner (highest priority) or null.
 */
async function fetchBanner(location: string): Promise<HeaderBanner | null> {
  try {
    const res = await fetch(`/api/header-banners?location=${encodeURIComponent(location)}`);
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return null;
    return data[0]; // first = highest priority
  } catch {
    return null;
  }
}

/**
 * HeaderBannerOverlay — mounts at the very top of the viewport (fixed).
 * Renders ONLY when there's an active banner for the current location.
 */
export function HeaderBannerOverlay() {
  const [location] = useLocation();
  const [banner, setBanner] = useState<HeaderBanner | null>(null);

  const locationKey = useMemo(() => resolveLocationKey(location), [location]);

  useEffect(() => {
    if (!locationKey) {
      setBanner(null);
      return;
    }
    let cancelled = false;
    fetchBanner(locationKey).then((b) => {
      if (!cancelled) setBanner(b);
    });
    return () => {
      cancelled = true;
    };
  }, [locationKey]);

  if (!banner) return null;

  const height = Math.max(28, Math.min(120, banner.height || 44));
  const alignClass =
    banner.textAlign === "start"
      ? "justify-start text-start"
      : banner.textAlign === "end"
        ? "justify-end text-end"
        : "justify-center text-center";

  // Click handler — if clickUrl is set, the whole banner is a link.
  // Internal URLs use wouter navigation; external URLs open in a new tab.
  const handleClick = () => {
    if (!banner.clickUrl) return;
    if (banner.clickUrl.startsWith("/")) {
      // Internal navigation — use window.location for simplicity (no router dep)
      window.location.href = banner.clickUrl;
    } else {
      window.open(banner.clickUrl, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div
      onClick={handleClick}
      role={banner.clickUrl ? "button" : undefined}
      tabIndex={banner.clickUrl ? 0 : undefined}
      onKeyDown={(e) => {
        if (banner.clickUrl && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          handleClick();
        }
      }}
      style={{
        height: `${height}px`,
        backgroundImage: banner.imageUrl
          ? `linear-gradient(to right, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.35) 50%, rgba(0,0,0,0.55) 100%), url(${banner.imageUrl})`
          : "linear-gradient(135deg, #1a1a1a 0%, #2a2a2a 100%)",
        backgroundSize: "cover",
        backgroundPosition: "center",
        cursor: banner.clickUrl ? "pointer" : "default",
        flexShrink: 0,
      }}
      className={`relative inset-x-0 top-0 z-30 flex items-center px-4 ${alignClass} transition-all hover:brightness-110`}
    >
      <div
        className="min-w-0 flex flex-col gap-0.5"
        style={{ color: banner.textColor || "#ffffff" }}
      >
        <div
          className="font-bold leading-tight truncate"
          style={{
            fontSize: height > 60 ? "15px" : "13px",
            textShadow: "0 1px 3px rgba(0,0,0,0.6)",
          }}
        >
          {banner.text}
        </div>
        {banner.subtext && height > 40 && (
          <div
            className="opacity-90 truncate"
            style={{
              fontSize: "11px",
              textShadow: "0 1px 3px rgba(0,0,0,0.6)",
            }}
          >
            {banner.subtext}
          </div>
        )}
      </div>
    </div>
  );
}
