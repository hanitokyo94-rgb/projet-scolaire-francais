import { Switch, Route, useLocation, useParams } from "wouter";
import { useEffect, useState, createContext, useContext, Component } from "react";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppSidebar } from "@/components/app-sidebar";
import { useAppTheme } from "@/lib/use-app-theme";
import DashboardPage from "@/pages/Dashboard";
import UsagePage from "@/pages/Usage";
import SettingsPage from "@/pages/Settings";
import ServerSetupPage from "@/pages/ServerSetup";
import ProtectionPage from "@/pages/Protection";
import WelcomePage from "@/pages/Welcomesettings";
import LogsPage from "@/pages/Logs";
import ServerLogsPage from "@/pages/ServerLogs";
import RollbackServerPage from "@/pages/RollbackServer";
import TicketSettingsPage from "@/pages/TicketSettings";
import TempVoicePage from "@/pages/tempvoice";
import SchedulerPage from "@/pages/scheduler";
import ServerlevelPage from "@/pages/Serverlevel";
import AutoRolePage from "@/pages/autorole";
import BotProfilePage from "@/pages/botprofile";
import CharacterAIPage from "@/pages/charctareai";
import CustomActionsPage from "@/pages/custom-actions";
import AutoSystemsPage from "@/pages/AutoSystems";
import CustomizeMsgPage from "@/pages/CustomizeMsg";
import ApplicationsPage from "@/pages/Applications";
import YouTubeNotification from "@/pages/notifications/youtube";
import TikTokNotification from "@/pages/notifications/tiktok";
import TwitchNotification from "@/pages/notifications/twitch";
import KickNotification from "@/pages/notifications/kick";
import LoginPage from "@/pages/Login";
import DocsPage from "@/pages/Docs";
import AuthCallback from "@/pages/AuthCallback";
import NotFound from "@/pages/not-found";
import AdminPanelPage from "@/pages/AdminPanel";
import PermissionsPage from "@/pages/Permissions";
import BillingPage from "@/pages/Billing";
import { setSession, getSession, isAuthenticated } from "@/lib/auth";
import React from "react";
import { AnimatePresence } from "framer-motion";

// ── Page-level Error Boundary ─────────────────────────────────────────────────
// Catches any runtime error thrown during rendering and shows a helpful UI
// instead of a completely blank/black screen. The sidebar and header remain
// intact so the user can navigate away.
interface EBState { hasError: boolean; error: Error | null; location: string }
class PageErrorBoundary extends Component<{ children: React.ReactNode; location: string }, EBState> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null, location: props.location };
  }

  static getDerivedStateFromProps(props: { location: string }, state: EBState) {
    // Reset when the user navigates to a different page
    if (state.hasError && props.location !== state.location) {
      return { hasError: false, error: null, location: props.location };
    }
    return { location: props.location };
  }

  static getDerivedStateFromError(error: Error): Partial<EBState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[PageErrorBoundary] caught:", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "60vh", gap: 16, padding: 32 }}>
          <div style={{ fontSize: 40 }}>⚠️</div>
          <p style={{ fontWeight: 700, fontSize: 18, color: "#E8380D", textAlign: "center" }}>Something went wrong</p>
          <p style={{ fontSize: 13, color: "#888", textAlign: "center", maxWidth: 400 }}>
            {this.state.error?.message || "An unexpected error occurred in this page."}
          </p>
          <button
            onClick={() => this.setState({ hasError: false, error: null })}
            style={{ marginTop: 8, padding: "10px 24px", borderRadius: 12, background: "#E8380D", color: "#fff", fontWeight: 600, border: "none", cursor: "pointer", fontSize: 14 }}
          >
            Try Again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// Navigation context for loading state
const NavigationContext = createContext<{
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
  currentPath: string;
} | null>(null);

export const useNavigation = () => {
  const context = useContext(NavigationContext);
  if (!context) throw new Error("useNavigation must be used within NavigationProvider");
  return context;
};

// Mock missing components if they are imported elsewhere
const WebsiteAgentPage = () => <NotFound />;
const ProjectDashboardPage = () => <NotFound />;

function ProtectedRoute({
  component: Component,
}: {
  component: React.ComponentType;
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

// Guild-protected route: verifies the user owns/manages the guild in the URL
function GuildProtectedRoute({
  component: Component,
}: {
  component: React.ComponentType;
}) {
  const [location, navigate] = useLocation();
  const authenticated = isAuthenticated();

  useEffect(() => {
    if (!authenticated) {
      navigate("/");
    }
  }, [authenticated, navigate]);

  if (!authenticated) return null;

  // Extract guildId from URL: /dashboard/:guildId/...
  const segments = location.split("/").filter(Boolean);
  const guildId = segments[1]; // e.g. /dashboard/GUILD_ID/serversetup => segments[1]

  return <GuildAccessGuard guildId={guildId} component={Component} />;
}

// Persist access confirmation across remounts using sessionStorage so it
// survives React re-renders AND page refreshes (but resets on tab close).
function isGuildConfirmed(guildId: string): boolean {
  try {
    return sessionStorage.getItem(`guild_access_${guildId}`) === "1";
  } catch {
    return false;
  }
}
function confirmGuild(guildId: string): void {
  try {
    sessionStorage.setItem(`guild_access_${guildId}`, "1");
  } catch {
    // ignore — sessionStorage unavailable in some private-browsing modes
  }
}

function GuildAccessGuard({
  guildId,
  component: Component,
}: {
  guildId: string | undefined;
  component: React.ComponentType;
}) {
  const [, navigate] = useLocation();
  const session = getSession();
  const isDefaultServer = guildId === "default_server";

  // Initial state reads from sessionStorage so Refresh doesn't clear it
  const [isAllowed, setIsAllowed] = useState<boolean | null>(() => {
    if (!guildId) return false;
    if (isDefaultServer) return true;
    return isGuildConfirmed(guildId) ? true : null;
  });

  // Query permissions for this specific guild — skip if already confirmed
  const { data: perms, error, isPending, isError } = useQuery<any, Error>({
    queryKey: [`/api/guilds/${guildId}/permissions/my`],
    enabled: !!session && !!guildId && !isDefaultServer && !isGuildConfirmed(guildId!),
    staleTime: 5 * 60_000,
    gcTime: 10 * 60_000,
    retry: (failureCount, error: any) => {
      // Don't retry on 403 Forbidden
      if (error?.message?.startsWith("403")) return false;
      return failureCount < 2;
    },
  });

  // Single merged effect — eliminates race condition between two competing effects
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

    // Already confirmed via sessionStorage — nothing to do
    if (isGuildConfirmed(guildId)) {
      setIsAllowed(true);
      return;
    }

    // Still waiting for the permissions query
    if (isPending) return;

    if (perms) {
      confirmGuild(guildId);
      setIsAllowed(true);
    } else if (isError) {
      if (error?.message?.startsWith("403")) {
        console.warn(`[GuildGuard] Access denied to guild ${guildId}:`, error.message);
        navigate("/dashboard");
        setIsAllowed(false);
      } else {
        // Network / 500 errors — allow access as fallback to avoid locking users out
        console.error(`[GuildGuard] Query error for guild ${guildId}:`, error.message);
        confirmGuild(guildId);
        setIsAllowed(true);
      }
    } else {
      // Query finished but returned no data and no error — treat as pending
      setIsAllowed(null);
    }
  }, [guildId, session, isDefaultServer, navigate, perms, isPending, isError, error]);

  if (isAllowed === true) {
    return <Component />;
  }

  // Show a spinner while we wait (null = loading, false = transitioning away)
  return (
    <div className="flex items-center justify-center h-full w-full" style={{ minHeight: "60vh" }}>
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500" />
    </div>
  );
}

function HomeRedirect() {
  const [, navigate] = useLocation();
  const authenticated = isAuthenticated();
  useEffect(() => {
    if (authenticated) navigate("/dashboard");
  }, [navigate, authenticated]);
  // Show a spinner instead of a blank screen while the navigation fires
  if (authenticated) {
    return (
      <div className="flex items-center justify-center h-screen w-full">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500" />
      </div>
    );
  }
  return <LoginPage />;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={HomeRedirect} />
      <Route path="/home" component={LoginPage} />
      <Route path="/docs" component={DocsPage} />
      <Route path="/docs/:docId" component={DocsPage} />
      <Route path="/api/auth/discord/callback" component={AuthCallback} />
      
      <Route path="/dashboard">
        <ProtectedRoute component={DashboardPage} />
      </Route>
      <Route path="/dashboard/:guildId/overview">
        <GuildProtectedRoute component={DashboardPage} />
      </Route>
      <Route path="/dashboard/:guildId/logs">
        <GuildProtectedRoute component={LogsPage} />
      </Route>
      <Route path="/dashboard/:guildId/usage">
        <GuildProtectedRoute component={UsagePage} />
      </Route>
      <Route path="/dashboard/:guildId/serversetup">
        <GuildProtectedRoute component={ServerSetupPage} />
      </Route>
      <Route path="/dashboard/:guildId/protection">
        <GuildProtectedRoute component={ProtectionPage} />
      </Route>
      <Route path="/dashboard/:guildId/server-logs">
        <GuildProtectedRoute component={ServerLogsPage} />
      </Route>
      <Route path="/dashboard/:guildId/welcome">
        <GuildProtectedRoute component={WelcomePage} />
      </Route>
      <Route path="/dashboard/:guildId/welcome-settings">
        <GuildProtectedRoute component={WelcomePage} />
      </Route>
      <Route path="/dashboard/:guildId/rollback">
        <GuildProtectedRoute component={RollbackServerPage} />
      </Route>
      <Route path="/dashboard/:guildId/tickets">
        <GuildProtectedRoute component={TicketSettingsPage} />
      </Route>
      <Route path="/dashboard/:guildId/tempvoice">
        <GuildProtectedRoute component={TempVoicePage} />
      </Route>
      <Route path="/dashboard/:guildId/scheduler">
        <GuildProtectedRoute component={SchedulerPage} />
      </Route>
      <Route path="/dashboard/:guildId/levels">
        <GuildProtectedRoute component={ServerlevelPage} />
      </Route>
      <Route path="/dashboard/:guildId/autorole">
        <GuildProtectedRoute component={AutoRolePage} />
      </Route>
      <Route path="/dashboard/:guildId/custom-actions">
        <GuildProtectedRoute component={CustomActionsPage} />
      </Route>
      <Route path="/dashboard/:guildId/auto-systems">
        <GuildProtectedRoute component={AutoSystemsPage} />
      </Route>
      <Route path="/dashboard/:guildId/customize-msg">
        <GuildProtectedRoute component={CustomizeMsgPage} />
      </Route>
      <Route path="/dashboard/:guildId/botprofile">
        <GuildProtectedRoute component={BotProfilePage} />
      </Route>
      <Route path="/dashboard/:guildId/characterai">
        <GuildProtectedRoute component={CharacterAIPage} />
      </Route>
      <Route path="/dashboard/:guildId/youtube">
        <GuildProtectedRoute component={YouTubeNotification} />
      </Route>
      <Route path="/dashboard/:guildId/tiktok">
        <GuildProtectedRoute component={TikTokNotification} />
      </Route>
      <Route path="/dashboard/:guildId/twitch">
        <GuildProtectedRoute component={TwitchNotification} />
      </Route>
      <Route path="/dashboard/:guildId/kick">
        <GuildProtectedRoute component={KickNotification} />
      </Route>
      <Route path="/dashboard/:guildId/permissions">
        <GuildProtectedRoute component={PermissionsPage} />
      </Route>
      <Route path="/dashboard/:guildId/billing">
        <GuildProtectedRoute component={BillingPage} />
      </Route>
      <Route path="/dashboard/:guildId/applications">
        <GuildProtectedRoute component={ApplicationsPage} />
      </Route>
      
      <Route path="/usage">
        <ProtectedRoute component={UsagePage} />
      </Route>
      <Route path="/dashboard/membership">
        <ProtectedRoute component={DashboardPage} />
      </Route>
      <Route path="/dashboard/settings">
        <ProtectedRoute component={DashboardPage} />
      </Route>
      <Route path="/notifications">
        <ProtectedRoute component={DashboardPage} />
      </Route>
      <Route path="/settings">
        <ProtectedRoute component={DashboardPage} />
      </Route>
      <Route path="/server-setup">
        <ProtectedRoute component={ServerSetupPage} />
      </Route>
      <Route path="/analytics" component={NotFound} />
      <Route path="/documents" component={NotFound} />
      <Route path="/team" component={NotFound} />
      <Route path="/notifications" component={NotFound} />
      <Route path="/admin">
        <ProtectedRoute component={AdminPanelPage} />
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function Header({ onToggleSidebar }: { onToggleSidebar: () => void }) {
  const [location] = useLocation();
  const { isDark } = useAppTheme();
  const session = getSession();
  const user = session?.user;

  const userAvatar = user?.avatar && user?.discordId
    ? `https://cdn.discordapp.com/avatars/${user.discordId}/${user.avatar}.png`
    : undefined;
  const userInitials = user?.username?.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2) || "?";

  const rawGuildId = location.match(/\/dashboard\/([^/]+)/)?.[1];
  const guildId = rawGuildId && !["membership", "settings"].includes(rawGuildId) ? rawGuildId : undefined;
  const token = session?.token;
  let guildIcon: string | undefined;
  let guildName: string | undefined;
  if (guildId && token) {
    try {
      const raw = localStorage.getItem(`guilds_cache_${token}`);
      const cached = raw ? JSON.parse(raw) : [];
      const g = cached.find((x: any) => x.id === guildId);
      if (g) {
        guildIcon = g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png` : undefined;
        guildName = g.name;
      }
    } catch {}
  }

  const guildInitials = guildName?.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2);

  const sectionName = guildId
    ? (location.replace(/\/dashboard\/[^/]+/, "").replace(/^\//, "") || "Overview")
        .replace(/-/g, " ")
        .replace(/\b\w/g, l => l.toUpperCase())
    : location === "/" || location === "/dashboard" ? "Overview"
    : location.split("/").pop()?.replace(/-/g, " ").replace(/\b\w/g, l => l.toUpperCase()) || "Overview";

  return (
    <header className="flex items-center gap-3 px-5 h-14 sticky top-0 z-30" style={{ background: "transparent" }}>
      <button
        data-testid="button-sidebar-toggle"
        onClick={onToggleSidebar}
        className="w-8 h-8 flex items-center justify-center rounded-lg transition-colors hover:bg-black/5"
        style={{ color: isDark ? "#8E8E93" : "#8E8E93" }}
      >
        <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2"/>
          <path d="M9 3v18"/>
        </svg>
      </button>

      <div className="flex items-center gap-1.5 min-w-0">
        {guildId ? (
          <>
            <div className="w-6 h-6 rounded-full overflow-hidden shrink-0" style={{ background: isDark ? "#3A3A3C" : "#E5E5EA" }}>
              {guildIcon ? (
                <img src={guildIcon} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[9px] font-semibold" style={{ color: isDark ? "#EBEBF0" : "#3A3A3C" }}>{guildInitials}</div>
              )}
            </div>
            <span className="text-[13px] font-semibold truncate" style={{ color: isDark ? "#EBEBF0" : "#3A3A3C" }}>{guildName || guildId}</span>
            <span className="text-[13px] font-medium shrink-0" style={{ color: isDark ? "#8E8E93" : "#8E8E93" }}>/</span>
            <span className="text-[13px] truncate" style={{ color: isDark ? "#8E8E93" : "#8E8E93" }}>{sectionName}</span>
          </>
        ) : (
          <>
            <div className="w-6 h-6 rounded-full overflow-hidden shrink-0" style={{ background: isDark ? "#3A3A3C" : "#E5E5EA" }}>
              {userAvatar ? (
                <img src={userAvatar} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[9px] font-semibold" style={{ color: isDark ? "#EBEBF0" : "#3A3A3C" }}>{userInitials}</div>
              )}
            </div>
            <span className="text-[13px] font-semibold" style={{ color: isDark ? "#EBEBF0" : "#3A3A3C" }}>{sectionName}</span>
          </>
        )}
      </div>
      <div className="flex-1" />
    </header>
  );
}

import { TranslationAssistant } from "@/components/translation-assistant";
import { TourManager } from "@/components/TourDemo";
import AiChatAssistant from "@/components/ai-chat-assistant";

function NavigationProvider({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [isLoading, setIsLoading] = useState(false);
  const [prevLocation, setPrevLocation] = useState(location);
  const [currentPath, setCurrentPath] = useState(location);
  const [isInitial, setIsInitial] = useState(true);

  // Detect location changes and show loading
  useEffect(() => {
    if (isInitial) {
      setIsInitial(false);
      setPrevLocation(location);
      return;
    }

    if (location !== prevLocation) {
      // Skip showing loading for empty "/" path transitions
      if (location === "/" || prevLocation === "/") {
        setPrevLocation(location);
        return;
      }

      // Extract clean path name
      const pathSegments = location.split("/").filter(Boolean);
      const pathName = pathSegments.length > 0 
        ? "/" + pathSegments.join("/")
        : "/dashboard";
      
      setCurrentPath(pathName);
      setIsLoading(true);
      setPrevLocation(location);

      // Hide loading after short delay (route is typically instant with wouter)
      const timer = setTimeout(() => setIsLoading(false), 400);
      return () => clearTimeout(timer);
    }
  }, [location, prevLocation, isInitial]);

  return (
    <NavigationContext.Provider value={{ isLoading, setIsLoading, currentPath }}>
      {children}
    </NavigationContext.Provider>
  );
}

function AppContent() {
  const [location] = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [aiChatOpen, setAiChatOpen] = useState(false);
  const [aiChatWidth, setAiChatWidth] = useState(() => {
    const saved = localStorage.getItem("ai_chat_width");
    return saved ? parseInt(saved, 10) : 420;
  });
  const [isAiChatDragging, setIsAiChatDragging] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem("app-theme");
    if (savedTheme === "dark") {
      document.documentElement.setAttribute("data-app-theme", "dark");
    }
    const handler = (e: any) => {
      const t = e.detail?.theme;
      if (t === "dark") { document.documentElement.setAttribute("data-app-theme", "dark"); }
      else { document.documentElement.removeAttribute("data-app-theme"); }
    };
    window.addEventListener("app-theme-change", handler as EventListener);
    return () => window.removeEventListener("app-theme-change", handler as EventListener);
  }, []);

  useEffect(() => {
    const savedLang = localStorage.getItem("ui-lang") || "en";
    document.documentElement.setAttribute("dir", savedLang === "ar" ? "rtl" : "ltr");
    if (savedLang === "ar") {
      document.body.classList.add("rtl-mode");
    } else {
      document.body.classList.remove("rtl-mode");
    }
    const handler = (e: any) => {
      const l = e.detail?.lang || "en";
      document.documentElement.setAttribute("dir", l === "ar" ? "rtl" : "ltr");
      if (l === "ar") {
        document.body.classList.add("rtl-mode");
      } else {
        document.body.classList.remove("rtl-mode");
      }
    };
    window.addEventListener("lang-change", handler as EventListener);
    return () => window.removeEventListener("lang-change", handler as EventListener);
  }, []);

  useEffect(() => {
    const handler = (e: any) => setSidebarOpen(e.detail?.open ?? false);
    window.addEventListener("tour-sidebar", handler as EventListener);
    return () => window.removeEventListener("tour-sidebar", handler as EventListener);
  }, []);

  const isLoginPage = (location === "/" || location === "/home") && !isAuthenticated();
  const isDocsPage = location.startsWith("/docs");
  if (isLoginPage || isDocsPage) {
    return <Router />;
  }

  return (
    <div className="relative flex h-screen w-full overflow-hidden bg-[var(--app-bg)]">
      {/* Backdrop — closes sidebar when clicked */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar — fixed overlay, slides in from left */}
      <div
        className="fixed top-0 left-0 h-full z-50 transition-transform duration-300 ease-in-out"
        style={{
          width: "16rem",
          transform: sidebarOpen ? "translateX(0)" : "translateX(-100%)",
          boxShadow: sidebarOpen ? "4px 0 32px rgba(0,0,0,0.12)" : "none",
        }}
      >
        <AppSidebar />
      </div>

      {/* Main content — always full width unless AI chat is open */}
      <div 
        className={`flex flex-col overflow-hidden ${isAiChatDragging ? "" : "transition-all duration-300 ease-in-out"}`}
        style={{
          width: aiChatOpen ? `calc(100% - ${aiChatWidth}px)` : "100%",
        }}
      >
        <Header onToggleSidebar={() => setSidebarOpen(o => !o)} />
        <main className="flex-1 overflow-auto">
          <PageErrorBoundary location={location}>
            <Router />
          </PageErrorBoundary>
        </main>
      </div>

      {/* Tour Demo — shown first time and on idle */}
      <TourManager />

      {/* AI Chat Assistant — floating input bar / sliding sidebar */}
      <AiChatAssistant 
        isOpen={aiChatOpen}
        onOpenChange={setAiChatOpen}
        width={aiChatWidth}
        onWidthChange={(w) => {
          setAiChatWidth(w);
          localStorage.setItem("ai_chat_width", w.toString());
        }}
        isDragging={isAiChatDragging}
        onDraggingChange={setIsAiChatDragging}
      />
    </div>
  );
}

// Handle OAuth session synchronously at module level — before React renders anything.
// This prevents the login page from flashing while waiting for a useEffect to fire.
(function handleOAuthSession() {
  try {
    const params = new URLSearchParams(window.location.search);
    const sessionParam = params.get("session");
    if (sessionParam) {
      const session = JSON.parse(decodeURIComponent(sessionParam));
      setSession(session);
      window.dispatchEvent(new CustomEvent("login_success"));
      window.location.replace("/dashboard");
    }
  } catch (err) {
    console.error("Failed to parse session:", err);
  }
})();

// Set initial theme synchronously at module level to prevent light-mode styling flash.
(function handleInitialTheme() {
  try {
    if (typeof window !== "undefined") {
      const savedTheme = localStorage.getItem("app-theme");
      if (savedTheme === "dark") {
        document.documentElement.setAttribute("data-app-theme", "dark");
      } else {
        document.documentElement.removeAttribute("data-app-theme");
      }
    }
  } catch (err) {
    console.error("Failed to apply initial theme:", err);
  }
})();

// Apply the user's saved content width synchronously so config pages don't
// flash at the default width before the preference loads.
(function handleInitialContentWidth() {
  try {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("content-width");
      if (saved) document.documentElement.style.setProperty("--page-max-width", saved);
    }
  } catch (err) {
    console.error("Failed to apply content width:", err);
  }
})();


export default function App() {
  // If there's a ?session= param we already redirected above — render nothing
  // so we don't flash the login page while the browser navigates
  const hasSessionParam = new URLSearchParams(window.location.search).has("session");
  if (hasSessionParam) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <NavigationProvider>
          <AppContent />
        </NavigationProvider>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
