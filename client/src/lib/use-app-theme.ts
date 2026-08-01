import { useState, useEffect } from "react";

function getCSSCustomProp(prop: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const val = getComputedStyle(document.documentElement).getPropertyValue(prop).trim();
  if (!val) return fallback;
  if (/^[\d.%\s]+$/.test(val)) return `hsl(${val})`;
  return val;
}

export interface AppColors {
  bg: string;
  card: string;
  border: string;
  text: string;
  sub: string;
}

function resolveAppVars(): AppColors {
  return {
    bg: getCSSCustomProp("--background", "#111113"),
    card: getCSSCustomProp("--card", "#141417"),
    border: getCSSCustomProp("--card-border", "#222226"),
    text: getCSSCustomProp("--foreground", "#f0f2f8"),
    sub: getCSSCustomProp("--muted-foreground", "#93939a"),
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
