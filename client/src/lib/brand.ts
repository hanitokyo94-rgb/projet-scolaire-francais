// Single source for the brand accent color.
//
// The dashboard uses a monochrome `--brand` CSS token (HSL 0 0% 10% in light
// theme, 0 0% 92% in dark theme). This constant mirrors the light-theme value
// for cases where a raw hex is required (e.g. SVG presentation attributes
// that don't resolve `var()`).
//
// For CSS-via-Tailwind, prefer `bg-brand` / `text-brand-foreground` — those
// flip with the theme automatically. For inline styles, prefer
// `hsl(var(--brand))` over this constant.
export const BRAND_ORANGE = "#1a1a1a";
