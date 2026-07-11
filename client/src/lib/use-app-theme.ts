import { useState, useEffect } from "react";

function getCSSCustomProp(prop: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const val = getComputedStyle(document.documentElement).getPropertyValue(prop).trim();
  if (!val) return fallback;
  if (/^[\d.%\s]+$/.test(val)) return `hsl(${val})`;
  return val;
}

function resolveAppVars() {
  return {
    bg: getCSSCustomProp("--app-bg", "#111111"),
    card: getCSSCustomProp("--app-surface", "#1A1A1A"),
    border: getCSSCustomProp("--app-border", "#2A2A2A"),
    text: getCSSCustomProp("--app-text", "#F5F5F5"),
    sub: getCSSCustomProp("--app-muted", "#888888"),
  };
}

export function useAppTheme() {
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem("app-theme");
    return saved === null ? true : saved === "dark";
  });
  const [colors, setColors] = useState(resolveAppVars);

  useEffect(() => {
    setColors(resolveAppVars());
    const handler = (e: Event) => {
      const dark = (e as CustomEvent).detail?.theme === "dark";
      setIsDark(dark);
      setColors(resolveAppVars());
    };
    window.addEventListener("app-theme-change", handler);
    return () => window.removeEventListener("app-theme-change", handler);
  }, []);

  return { isDark, colors };
}
