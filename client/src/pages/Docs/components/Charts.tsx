import React from "react";

/* ── Docs charts kit ──────────────────────────────────────────────
   Pure div/SVG charts, strictly achromatic: fills use the theme
   accent (white in dark / black in light) at graduated opacity, so
   every chart reads correctly in both themes with zero color.
   All charts are RTL-aware (CSS widths, no fixed directions). */

/* Horizontal comparison bars — e.g. cost per operation per model tier. */
export function HBars({
  items,
  max,
  unit,
  highlight,
}: {
  items: { label: string; value: number; display?: string; sub?: string }[];
  max?: number;
  unit?: string;
  highlight?: number;
}) {
  const maxV = max ?? Math.max(...items.map((i) => i.value));
  return (
    <div className="my-5 space-y-3.5">
      {items.map((it, i) => (
        <div key={i}>
          <div className="flex items-baseline justify-between mb-1.5 gap-2">
            <span className="text-[12.5px] font-semibold" style={{ color: "var(--docs-text)" }}>
              {it.label}
              {it.sub && (
                <span className="font-normal ms-2 text-[11px]" style={{ color: "var(--docs-sub)" }}>
                  {it.sub}
                </span>
              )}
            </span>
            <span
              className="text-[12px] font-bold tabular-nums whitespace-nowrap"
              dir="ltr"
              style={{ color: "var(--docs-accent)" }}
            >
              {it.display ?? it.value}
              {unit ? ` ${unit}` : ""}
            </span>
          </div>
          <div
            className="h-2.5 rounded-full overflow-hidden"
            style={{ background: "var(--docs-hover)" }}
          >
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${Math.max(2, (it.value / maxV) * 100)}%`,
                background:
                  highlight === i
                    ? "var(--docs-accent)"
                    : "color-mix(in srgb, var(--docs-accent) 45%, transparent)",
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/* Vertical columns — e.g. how many messages each budget buys. */
export function VBars({
  items,
  unit,
  height = 150,
}: {
  items: { label: string; value: number; display?: string }[];
  unit?: string;
  height?: number;
}) {
  const maxV = Math.max(...items.map((i) => i.value));
  const opacities = [1, 0.66, 0.45, 0.3, 0.2];
  return (
    <div className="my-5 flex items-end justify-around gap-3" style={{ height: height + 46 }}>
      {items.map((it, i) => (
        <div key={i} className="flex flex-col items-center justify-end flex-1 h-full min-w-0">
          <span
            className="text-[11.5px] font-bold tabular-nums mb-1.5 whitespace-nowrap"
            style={{ color: "var(--docs-accent)" }}
          >
            {it.display ?? it.value.toLocaleString("en-US")}
          </span>
          <div
            className="w-full max-w-[64px] rounded-t-lg transition-all duration-500"
            style={{
              height: `${Math.max(4, (it.value / maxV) * height)}px`,
              background: `color-mix(in srgb, var(--docs-accent) ${Math.round((opacities[i % opacities.length] ?? 0.3) * 100)}%, transparent)`,
              border: "1px solid var(--docs-border)",
              borderBottom: "none",
            }}
          />
          <span
            className="text-[11px] font-medium mt-2 text-center leading-tight"
            style={{ color: "var(--docs-sub)" }}
          >
            {it.label}
            {unit ? <span className="block text-[10px] opacity-70">{unit}</span> : null}
          </span>
        </div>
      ))}
    </div>
  );
}

/* Power meter — the ×multiplier of a model tier shown as notches. */
export function Meter({ level, max = 3 }: { level: number; max?: number }) {
  return (
    <div className="flex items-center gap-1" dir="ltr">
      {Array.from({ length: max }).map((_, i) => (
        <div
          key={i}
          className="h-1.5 rounded-full transition-all"
          style={{
            width: i === level - 1 ? 22 : 12,
            background:
              i < level
                ? "var(--docs-accent)"
                : "color-mix(in srgb, var(--docs-accent) 18%, transparent)",
          }}
        />
      ))}
    </div>
  );
}

/* Radial gauge — % of a limit (used for panel quota visuals). */
export function Gauge({
  percent,
  size = 74,
  label,
}: {
  percent: number;
  size?: number;
  label?: string;
}) {
  const clamped = Math.min(100, Math.max(0, percent));
  const stroke = 7;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--docs-hover)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--docs-accent)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${(clamped / 100) * c} ${c}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[13px] font-bold tabular-nums" style={{ color: "var(--docs-text)" }}>
          {label ?? `${Math.round(clamped)}%`}
        </span>
      </div>
    </div>
  );
}
