import { useState, useEffect } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { NavigationProvider } from "./hooks/use-navigation";
import { AppContent } from "./components/app/app-content";
import { queryClient } from "./lib/queryClient";
import { setSession } from "@/lib/auth";

(function restoreOAuthSession() {
  try {
    const params = new URLSearchParams(window.location.search);
    const sessionParam = params.get("session");
    if (sessionParam) {
      const session = JSON.parse(decodeURIComponent(sessionParam));
      setSession(session);
      window.dispatchEvent(new CustomEvent("login_success"));
      window.dispatchEvent(new CustomEvent("session_ready"));
      const url = new URL(window.location.href);
      url.searchParams.delete("session");
      window.history.replaceState({}, "", url.pathname);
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
        <Toaster />{" "}
      </TooltipProvider>{" "}
    </QueryClientProvider>
  );
}
