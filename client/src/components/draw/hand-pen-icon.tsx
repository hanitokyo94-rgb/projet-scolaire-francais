// hand-pen-icon.tsx — the "hand holding a pen" mark for the DROX Draw studio.
//
// One 24×24 stroke artwork, two renders:
//  · HandPenIcon   — menu/button-sized stroke icon (lucide visual weight),
//                    used in the composer "+ → Draw" action.
//  · HandPenCursor — the live drawing agent's cursor on the paper: the same
//                    artwork rendered larger with a soft drop shadow, an ink
//                    nib dot and a gentle bobbing animation while it draws.
//
// The pen NIB sits at NIB_X/NIB_Y inside the viewBox — DrawScreen anchors the
// cursor wrapper so that exact point lands on the stroke being drawn.

import { cn } from "@/lib/utils";

/** Nib position inside the 24×24 viewBox (the drawing tip). */
export const HAND_PEN_NIB = { x: 7.2, y: 16.6, vb: 24 } as const;

const PATHS = [
  // Pen cap (top-right).
  "M21.2 2.8a2 2 0 0 0-2.83 0l-.94.94 2.83 2.83.94-.94a2 2 0 0 0 0-2.83Z",
  // Pen body — stops where the fist grips it.
  "M16.7 4.45 8.9 12.25l2.83 2.83 7.8-7.8",
  // Pen tip down to the nib.
  "M8.9 12.25 7.2 16.6l4.35-1.7",
  // Fist gripping the pen.
  "M11 13.5h3.4c2 0 3.6 1.6 3.6 3.6v.9c0 2.2-1.8 4-4 4h-2.4c-2.3 0-4.2-1.9-4.2-4.2v-1",
  // Thumb crease.
  "M9.4 15.6c-.8.6-1.2 1.4-1.2 2.4",
] as const;

export function HandPenIcon({
  className,
  strokeWidth = 1.7,
}: {
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={cn("shrink-0", className)}
    >
      {PATHS.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

/** The animated agent cursor (same artwork, bigger + shadow + ink nib). */
export function HandPenCursor({
  size,
  active,
  className,
}: {
  /** Rendered box size in px. */
  size: number;
  /** While true the pen bobs slightly, like a hand actually writing. */
  active?: boolean;
  className?: string;
}) {
  const shadowId = "drox-draw-pen-shadow";
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      width={size}
      height={size}
      aria-hidden
      className={cn("drox-draw-cursor", active && "drox-draw-cursor-active", className)}
    >
      <defs>
        <filter id={shadowId} x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow dx="0.4" dy="0.9" stdDeviation="0.45" floodColor="#0f172a" floodOpacity="0.35" />
        </filter>
      </defs>
      <g filter={`url(#${shadowId})`}>
        {PATHS.map((d) => (
          <path
            key={d}
            d={d}
            stroke="#2A2F3A"
            strokeWidth={1.45}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        {/* Ink nib dot — the exact point touching the paper. */}
        <circle cx={HAND_PEN_NIB.x} cy={HAND_PEN_NIB.y} r="0.85" fill="#2A2F3A" stroke="none" />
      </g>
    </svg>
  );
}
