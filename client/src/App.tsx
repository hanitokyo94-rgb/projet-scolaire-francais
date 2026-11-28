import { useState, useEffect } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { NavigationProvider } from "./hooks/use-navigation";
import { AppContent } from "./components/app/app-content";
import { DroxBloomScreen } from "@/components/brand/DroxBloomScreen";
import { queryClient } from "./lib/queryClient";
import { setSession, refreshSessionUser } from "@/lib/auth";

(function restoreOAuthSession() {
  try {
    const params = new URLSearchParams(window.location.search);
    const ticket = params.get("ticket");
    const sessionParam = params.get("session");

    // Strip one-time credentials from the address bar immediately so they
    // don't linger in history/logs or leak via Referer headers.
    if (ticket || sessionParam) {
      const url = new URL(window.location.href);
      url.searchParams.delete("ticket");
      url.searchParams.delete("session");
      const qs = url.searchParams.toString();
      window.history.replaceState({}, "", url.pathname + (qs ? `?${qs}` : "") + url.hash);
    }

    // Secure flow: exchange the single-use ticket for the session via HTTPS POST.
    // Tokens never appear in the URL (fixes session/token leakage).
    if (ticket) {
      fetch("/api/auth/session/ticket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticket }),
      })
        .then(async (res) => {
          if (!res.ok) throw new Error(`Ticket exchange failed (${res.status})`);
          return res.json();
        })
        .then((session) => {
          setSession(session);
          window.dispatchEvent(new CustomEvent("login_success"));
          window.dispatchEvent(new CustomEvent("session_ready"));
        })
        .catch((err) => console.error("Failed to exchange OAuth ticket:", err));
      return;
    }

    // Legacy fallback for old redirects that embedded the session in the URL.
    if (sessionParam) {
      const session = JSON.parse(decodeURIComponent(sessionParam));
      setSession(session);
      window.dispatchEvent(new CustomEvent("login_success"));
      window.dispatchEvent(new CustomEvent("session_ready"));
    }
  } catch (err) {
    console.error("Failed to restore OAuth session:", err);
  }
})();
(function restoreExistingSession() {
  try {
    const params = new URLSearchParams(window.location.search);
    const hasSessionParam = params.has("session");
    if (!hasSessionParam) {
      const raw = localStorage.getItem("auth_session");
      if (raw) {
        const session = JSON.parse(raw);
        setSession(session);
        window.dispatchEvent(new CustomEvent("login_success"));
        window.dispatchEvent(new CustomEvent("session_ready"));
        // Re-sync the cached user (avatar, username, banner…) with the
        // server — older cached sessions predate the `avatar` field.
        void refreshSessionUser();
      }
    }
  } catch (err) {
    console.error("Failed to restore existing session:", err);
  }
})();
(function handleInitialTheme() {
  try {
    if (typeof window !== "undefined") {
      const savedTheme = localStorage.getItem("app-theme");
      if (savedTheme === null || savedTheme === "dark") {
        document.documentElement.setAttribute("data-app-theme", "dark");
      } else {
        document.documentElement.removeAttribute("data-app-theme");
      }
    }
  } catch (err) {
    console.error("Failed to apply initial theme:", err);
  }
})();
(function handleInitialContentWidth() {
  try {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("content-width");
      if (saved)
        document.documentElement.style.setProperty("--page-max-width", saved);
    }
  } catch (err) {
    console.error("Failed to apply content width:", err);
  }
})();
export default function App() {
  const [isReady, setIsReady] = useState(true);

  useEffect(() => {
    setIsReady(true);
  }, []);

  if (!isReady) {
    return null;
  }

  return (
    <QueryClientProvider client={queryClient}>
      {" "}
      <TooltipProvider>
        {" "}
        <NavigationProvider>
          {" "}
          <AppContent />
        </NavigationProvider>{" "}
        {/* Écran « DROX fleurit » : posé à la racine pour survivre à la
            navigation (landing → /agent) pendant l'échange de session. */}
        <DroxBloomScreen />
        <Toaster />{" "}
      </TooltipProvider>{" "}
    </QueryClientProvider>
  );
}
