// Brand accent — reads from CSS `--brand` so it follows light/dark theme
export const ORANGE = "hsl(var(--brand))";
export const BRAND  = ORANGE; // alias

export const YOUTUBE = "#FF0000";
export const TIKTOK  = "#FE2C55";
export const TWITCH  = "#9146FF";
export const KICK    = "#53FC18";

export function cssVar(name: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  if (!val) return fallback;
  // HSL components (e.g. "0 0% 94%") → wrap in hsl()
  if (/^[\d.%\s]+$/.test(val)) return `hsl(${val})`;
  return val;
}

export function useSidebarTheme() {
  return {
    bg:           "hsl(var(--background))",
    surface:      "hsl(var(--sidebar-accent))",
    surfaceHover: "hsl(var(--sidebar-accent))",
    card:         "hsl(var(--card))",
    text:         "hsl(var(--foreground))",
    muted:        "hsl(var(--muted-foreground))",
    border:       "hsl(var(--card-border))",
    divider:      "hsl(var(--sidebar-border))",
    activeText:   "hsl(var(--brand-foreground))",
    activeBg:     "hsl(var(--brand))",
    // 10% tint of brand for hover highlight
    hoverBg:      "hsl(var(--brand) / 0.10)",
    disabledText: "hsl(var(--muted-foreground))",
    logoutText:   "hsl(var(--destructive))",
    logoutHover:  "hsl(var(--destructive) / 0.12)",
  };
}
