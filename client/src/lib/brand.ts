// Single source for the brand accent color.
//
// `--brand` is the orange brand token (HSL ~25 95% 53% in dark theme) — see
// index.css. This constant mirrors it as a raw hex for cases where a real
// color value is required (SVG presentation attributes like recharts
// `fill` / `stroke` / `stopColor` don't resolve `var()`).
//
// For CSS-via-Tailwind, prefer `bg-brand` / `text-brand-foreground` — those
// flip with the theme automatically. For inline styles, prefer
// `hsl(var(--brand))` over this constant when the value is only used in CSS.
export const BRAND_ORANGE = "#F97316";
