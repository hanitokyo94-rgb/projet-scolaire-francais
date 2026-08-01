import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { NavigationProvider } from "./hooks/use-navigation";
import { AppContent } from "./components/app/app-content";
import { queryClient } from "./lib/queryClient";
import { setSession } from "@/lib/auth";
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
  const hasSessionParam = new URLSearchParams(window.location.search).has(
    "session",
  );
  if (hasSessionParam) return null;
  return (
    <QueryClientProvider client={queryClient}>
      {" "}
      <TooltipProvider>
        {" "}
        <NavigationProvider>
          {" "}
          <AppContent />{" "}
        </NavigationProvider>{" "}
        <Toaster />{" "}
      </TooltipProvider>{" "}
    </QueryClientProvider>
  );
}
