import { useState, useEffect, useMemo } from "react";
import { useLocation, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { getSession, isAuthenticated } from "@/lib/auth";
import PageLoadingFallback from "./page-loading-fallback";
import { useGate } from "@/hooks/use-premium-gates";
import { GATE_PAGES } from "@/lib/premium-gates-types";
import { openUpgradeGate } from "@/components/dashboard/UpgradeGateOverlay";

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
 *      /dashboard/123/welcome?tab=image → "welcome"
 *
 * Returns null when the path doesn't map to a gated page (overview, logs,
 * dashboard root, etc.).
 */
function resolvePageSlugFromPath(pathname: string): string | null {
  const segments = pathname.split("/").filter(Boolean);
  // Expecting /dashboard/<guildId>/<pageSlug>...
  if (segments.length < 3 || segments[0] !== "dashboard") return null;
  const raw = segments[2];
  // Some route slugs differ from the GATE_PAGES id — normalize them.
  const slugAliases: Record<string, string> = {
    suggestion: "suggestions",
    levels: "level",
    "server-logs": "logs",
    "auto-systems": "autosystems",
  };
  const normalized = slugAliases[raw] ?? raw;
  if (GATE_PAGES.some((p) => p.id === normalized)) return normalized;
  return null;
}

/**
 * PremiumGateWrapper — wraps the page component and bounces the user to the
 * overview page + opens the upgrade modal when the gates config marks this
 * page as MAX-locked and the user isn't a MAX subscriber.
 *
 * This is the CENTRAL enforcement point — every GuildProtectedRoute passes
 * through here, so adding the check once fixes all 22 gated pages.
 */
function PremiumGateWrapper({
  pageSlug,
  guildId,
  component: Component,
}: {
  pageSlug: string;
  guildId: string;
  component: React.ElementType;
}) {
  const [, navigate] = useLocation();
  // useGate with the page-level mode + a fallback that's only true for the
  // hard-coded MAX pages (botprofile, characterai) — they were already
  // locked before the gates config existed.
  const isHardCodedMax = pageSlug === "botprofile" || pageSlug === "characterai";
  const { locked, loading } = useGate(pageSlug, undefined, isHardCodedMax);

  useEffect(() => {
    if (loading) return;
    if (locked) {
      // Fire the upgrade modal once
      openUpgradeGate({
        plan: "MAX",
        feature: GATE_PAGES.find((p) => p.id === pageSlug)?.ar ?? pageSlug,
      });
      // Bounce back to the overview page so the user doesn't see a frozen page
      navigate(`/dashboard/${guildId}/overview`);
    }
  }, [locked, loading, pageSlug, guildId, navigate]);

  if (loading) {
    return <PageLoadingFallback />;
  }
  if (locked) {
    // While the bounce is in flight, show the loading state instead of the
    // page content (which would otherwise render fully unlocked for a frame).
    return <PageLoadingFallback />;
  }
  return <Component />;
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
  const pageSlug = useMemo(
    () => resolvePageSlugFromPath(location),
    [location],
  );

  if (isAllowed === true) {
    // If this route maps to a gated page, run it through the PremiumGateWrapper
    // so non-MAX users get bounced when the gates config marks it MAX.
    if (pageSlug && guildId) {
      return (
        <PremiumGateWrapper
          pageSlug={pageSlug}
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
