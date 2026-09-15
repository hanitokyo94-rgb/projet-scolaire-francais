import { useState, useEffect, useMemo } from "react";
import { useLocation, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { getSession, isAuthenticated } from "@/lib/auth";
import PageLoadingFallback from "./page-loading-fallback";
import { usePremiumGates, type EffectiveGates } from "@/hooks/use-premium-gates";
import { useGuildPlan } from "@/hooks/useGuildPlan";
import { GATE_PAGES } from "@/lib/premium-gates-types";
import { cleanGateSlug } from "@/lib/gate-slugs";
import { openUpgradeGate } from "@/components/dashboard/UpgradeGateOverlay";
import { GateTierContext } from "@/components/dashboard/ProLocked";

export function isGuildConfirmed(guildId: string): boolean {
  try {
    return sessionStorage.getItem(`guild_access_${guildId}`) === "1";
  } catch {
    return false;
  }
}
export function confirmGuild(guildId: string): void {
  try {
    sessionStorage.setItem(`guild_access_${guildId}`, "1");
  } catch {}
}

/**
 * Resolve the premium-gates page slug from a URL pathname.
 * e.g. /dashboard/123/welcome → "welcome"
 *      /dashboard/123/server-setup → "server-setup"
 *      /dashboard/123/suggestion → "suggestions" (route renamed, gate id stays)
 *      /dashboard/123/welcome?tab=image → "welcome" (query stripped)
 *
 * Also returns the ?tab= value so tab-level gates (tickets?tab=overview)
 * stay enforced on direct URL access.
 *
 * Returns null when the path doesn't map to a gated page (overview, logs,
 * dashboard root, etc.).
 */
function resolvePageSlugFromPath(fullPath: string): { slug: string; tab: string | null } | null {
  const [pathname, query] = fullPath.split("?");
  const segments = pathname.split("/").filter(Boolean);
  // Expecting /dashboard/<guildId>/<pageSlug>...
  if (segments.length < 3 || segments[0] !== "dashboard") return null;
  const raw = segments[2];
  // Route slugs differ from the GATE_PAGES id — normalize through the SAME
  // central map the sidebar uses (notifications platforms → notifications,
  // server-logs → logs while Dashboard Logs /logs stays non-gateable, …).
  const normalized = cleanGateSlug(raw);
  if (GATE_PAGES.some((p) => p.id === normalized)) {
    const tab = query ? new URLSearchParams(query).get("tab") : null;
    return { slug: normalized, tab };
  }
  return null;
}

/** Pages hard-coded as MAX-gated (mirrors navData requiresMax entries).
 *  All ?tab= children of these pages are MAX too. */
const HARDCODED_MAX_PAGES = new Set(["botprofile", "characterai", "welcome", "adan", "adkar", "quran"]);
/** Per-tab MAX gates: only these tabs of the page are MAX (other tabs stay free). */
const HARDCODED_MAX_TABS: Record<string, string[]> = {
  tickets: ["overview"],
};

function isHardcodedMaxPage(slug: string, tab: string | null): boolean {
  if (HARDCODED_MAX_PAGES.has(slug)) return true;
  const tabs = HARDCODED_MAX_TABS[slug];
  return Array.isArray(tabs) && tab !== null && tabs.includes(tab);
}

/**
 * PremiumGateWrapper — wraps the page component and bounces the user to the
 * overview page + opens the upgrade modal when this page is locked for the
 * guild's plan. CENTRAL enforcement point for direct-URL access — every
 * GuildProtectedRoute passes through here.
 *
 * Lock resolution (mirrors the sidebar's isEntryBlocked exactly):
 *   1. Admin/event freed the page (mode "free", or lock entry locked=false) → open.
 *   2. Config mode "pro" → locked unless PRO/MAX.
 *   3. Config mode "max", a lock entry, or the hard-coded MAX pages/tabs
 *      → locked unless the guild has an active MAX subscription.
 */
function PremiumGateWrapper({
  pageSlug,
  tab,
  guildId,
  component: Component,
}: {
  pageSlug: string;
  tab: string | null;
  guildId: string;
  component: React.ElementType;
}) {
  const [, navigate] = useLocation();
  const { gates, loading: gatesLoading } = usePremiumGates();
  const { isMax, hasProAccess, loading: planLoading } = useGuildPlan(guildId);

  const loading = gatesLoading || planLoading;

  const lockEntry = useMemo(() => {
    const locks = (gates as EffectiveGates).locks;
    if (!Array.isArray(locks)) return undefined;
    return locks.find(
      (l) => l.pageId === pageSlug || (tab ? l.pageId === `${pageSlug}.${tab}` : false),
    );
  }, [gates, pageSlug, tab]);

  const hardcoded = isHardcodedMaxPage(pageSlug, tab);
  const mode =
    lockEntry?.locked === false
      ? "free"
      : (gates.pages?.[pageSlug] ?? (lockEntry?.locked === true || hardcoded ? "max" : "default"));

  let locked: boolean;
  if (mode === "free") locked = false;
  else if (mode === "pro") locked = !hasProAccess;
  else if (mode === "max") locked = !isMax;
  else locked = lockEntry?.locked === true ? !isMax : false;

  useEffect(() => {
    if (loading) return;
    if (locked) {
      // Fire the upgrade modal once
      openUpgradeGate({
        plan: mode === "pro" ? "PRO" : "MAX",
        feature: GATE_PAGES.find((p) => p.id === pageSlug)?.ar ?? pageSlug,
      });
      // Bounce back to the overview page so the user doesn't see a frozen page
      navigate(`/dashboard/${guildId}/overview`);
    }
  }, [locked, loading, pageSlug, guildId, navigate, mode]);

  if (loading) {
    return <PageLoadingFallback />;
  }
  if (locked) {
    // While the bounce is in flight, show the loading state instead of the
    // page content (which would otherwise render fully unlocked for a frame).
    return <PageLoadingFallback />;
  }
  // Provide the page's gate tier so every in-page lock component (butterfly
  // badges, upgrade modals) shows the RIGHT plan (MAX vs PRO) without each
  // call site having to thread it through.
  return (
    <GateTierContext.Provider value={mode === "max" ? "MAX" : "PRO"}>
      <Component />
    </GateTierContext.Provider>
  );
}

export function GuildAccessGuard({
  guildId,
  component: Component,
}: {
  guildId: string | undefined;
  component: React.ElementType;
}) {
  const [location, navigate] = useLocation();
  const session = getSession();
  const isDefaultServer = guildId === "default_server";
  const [isAllowed, setIsAllowed] = useState<boolean | null>(() => {
    if (!guildId) return false;
    if (isDefaultServer) return true;
    return isGuildConfirmed(guildId) ? true : null;
  });
  const {
    data: perms,
    error,
    isPending,
    isError,
  } = useQuery<any, Error>({
    queryKey: [`/api/guilds/${guildId}/permissions/my`],
    enabled:
      !!session && !!guildId && !isDefaultServer && !isGuildConfirmed(guildId!),
    staleTime: 5 * 60_000,
    gcTime: 10 * 60_000,
    retry: (failureCount, error: any) => {
      if (error?.message?.startsWith("403")) return false;
      return failureCount < 2;
    },
  });
  useEffect(() => {
    if (!session) {
      navigate("/");
      return;
    }
    if (!guildId) {
      navigate("/dashboard");
      return;
    }
    if (isDefaultServer) {
      setIsAllowed(true);
      return;
    }
    if (isGuildConfirmed(guildId)) {
      setIsAllowed(true);
      return;
    }
    if (isPending) return;
    if (perms) {
      confirmGuild(guildId);
      setIsAllowed(true);
    } else if (isError) {
      if (error?.message?.startsWith("403")) {
        console.warn(
          `[GuildGuard] Access denied to guild ${guildId}:`,
          error.message,
        );
        navigate("/dashboard");
        setIsAllowed(false);
      } else {
        console.error(
          `[GuildGuard] Query error for guild ${guildId}:`,
          error.message,
        );
        confirmGuild(guildId);
        setIsAllowed(true);
      }
    } else {
      setIsAllowed(null);
    }
  }, [
    guildId,
    session,
    isDefaultServer,
    navigate,
    perms,
    isPending,
    isError,
    error,
  ]);

  // Resolve the page slug from the current location — used to consult the
  // premium-gates config before rendering the page.
  const pageGate = useMemo(
    () => resolvePageSlugFromPath(location),
    [location],
  );

  if (isAllowed === true) {
    // If this route maps to a gated page, run it through the PremiumGateWrapper
    // so users without the required plan get bounced (direct URL access too).
    if (pageGate && guildId) {
      return (
        <PremiumGateWrapper
          pageSlug={pageGate.slug}
          tab={pageGate.tab}
          guildId={guildId}
          component={Component}
        />
      );
    }
    return <Component />;
  }
  return (
    <div
      className="flex items-center justify-center h-full w-full"
      style={{ minHeight: "60vh" }}
    >
      {" "}
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500" />{" "}
    </div>
  );
}
export function ProtectedRoute({
  component: Component,
}: {
  component: React.ElementType;
}) {
  const [, navigate] = useLocation();
  const authenticated = isAuthenticated();
  useEffect(() => {
    if (!authenticated) {
      navigate("/");
    }
  }, [authenticated, navigate]);
  if (!authenticated) return null;
  return <Component />;
}
export function GuildProtectedRoute({
  component: Component,
}: {
  component: React.ElementType;
}) {
  const [location, navigate] = useLocation();
  const authenticated = isAuthenticated();
  useEffect(() => {
    if (!authenticated) {
      navigate("/");
    }
  }, [authenticated, navigate]);
  if (!authenticated) return null;
  const segments = location.split("/").filter(Boolean);
  const guildId = segments[1];
  return <GuildAccessGuard guildId={guildId} component={Component} />;
}
export function WelcomeSettingsRedirect() {
  const { guildId } = useParams<{ guildId: string }>();
  const [, navigate] = useLocation();
  useEffect(() => {
    navigate(guildId ? `/dashboard/${guildId}/welcome` : "/dashboard");
  }, [guildId, navigate]);
  return <PageLoadingFallback />;
}
