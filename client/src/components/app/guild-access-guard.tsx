import { useState, useEffect } from "react";
import { useLocation, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { getSession, isAuthenticated } from "@/lib/auth";
import PageLoadingFallback from "./page-loading-fallback";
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
export function GuildAccessGuard({
  guildId,
  component: Component,
}: {
  guildId: string | undefined;
  component: React.ElementType;
}) {
  const [, navigate] = useLocation();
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
  if (isAllowed === true) {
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
