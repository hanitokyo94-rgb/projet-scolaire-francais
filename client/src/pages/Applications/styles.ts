// Shared class strings for the Applications pages. Replaces the old pattern of
// drilling `labelCls` / `inputCls` / `O` down through every child component.

/** Brand color as a CSS variable — safe in inline styles. */
export const BRAND = "hsl(var(--brand))";

/**
 * Hex equivalent of `--brand`. Needed for SVG presentation attributes
 * (recharts `stroke` / `fill` / `stopColor`), where `var()` does not resolve.
 * `--brand` is the orange brand token in both themes.
 */
export const BRAND_HEX = "#F97316";

/** Brand at partial alpha, e.g. `brandAlpha(0.12)` for a tint background. */
export const brandAlpha = (a: number) => `hsl(var(--foreground) / ${a})`;

/** Semantic status palette. Fixed 3-color scale, not the categorical brand ramp. */
export const STATUS_COLORS = {
  pending: "#f59e0b",
  accepted: "#10b981",
  rejected: "#ef4444",
} as const;

export const fieldLabel =
  "text-[11px] font-medium text-muted-foreground block mb-1.5";

export const textInput =
  "w-full h-10 rounded-[10px] px-3.5 text-sm outline-none transition-all " +
  "border border-card-border bg-secondary text-foreground " +
  "focus:ring-2 focus:ring-[hsl(var(--foreground)/0.12)] focus:border-[hsl(var(--border))]";

export const primaryButton =
  "inline-flex items-center gap-2 px-4 h-10 rounded-[10px] text-[13px] font-semibold " +
  "text-[hsl(var(--background))] transition-all disabled:opacity-50 disabled:cursor-not-allowed " +
  "bg-[hsl(var(--foreground))] hover:opacity-90 active:scale-[0.97]";

export const secondaryButton =
  "inline-flex items-center gap-2 px-4 h-10 rounded-[10px] text-[13px] font-semibold " +
  "border border-border bg-[hsl(var(--btn-secondary-bg))] text-[hsl(var(--btn-secondary-fg))] transition-all " +
  "hover:bg-[hsl(var(--btn-secondary-bg-hover))] hover:border-[hsl(var(--btn-secondary-border))] " +
  "active:scale-[0.97] disabled:opacity-50 disabled:cursor-not-allowed";

/**
 * Layout for a settings tab that stacks several `SectionCard`s. The page runs
 * full-bleed, so a single column would stretch each card across the whole
 * viewport and leave every label marooned from its control; two columns keep the
 * cards at a readable width and halve the scrolling.
 */
export const settingsGrid = "grid gap-4 items-start xl:grid-cols-2";

/**
 * Reading-width cap for a tab that is *one* card. Without it the lone card
 * inherits the full-bleed width and its inputs end up metres from their labels.
 */
export const settingsColumn = "max-w-5xl";

export const ghostIconButton =
  "p-2 rounded-[10px] text-muted-foreground transition-all " +
  "hover:bg-[hsl(var(--btn-secondary-bg))] hover:text-foreground disabled:opacity-40";
