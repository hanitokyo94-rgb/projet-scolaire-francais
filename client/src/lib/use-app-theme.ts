import { useState, useEffect } from "react";

export function useAppTheme() {
  const [isDark, setIsDark] = useState(
    () => localStorage.getItem("app-theme") === "dark"
  );

  useEffect(() => {
    const handler = (e: Event) => {
      setIsDark((e as CustomEvent).detail?.theme === "dark");
    };
    window.addEventListener("app-theme-change", handler);
    return () => window.removeEventListener("app-theme-change", handler);
  }, []);

  const colors = {
    bg:        isDark ? "#111111" : "#F5F5F5",
    card:      isDark ? "#1C1C1E" : "#FFFFFF",
    border:    isDark ? "rgba(255,255,255,0.07)" : "#D1D1D1",
    text:      isDark ? "#F2F2F2" : "#1A1A1A",
    sub:       isDark ? "#888888" : "#888888",
    headerBg:  isDark ? "rgba(17,17,17,0.85)" : "rgba(255,255,255,0.92)",
  };

  return { isDark, colors };
}
