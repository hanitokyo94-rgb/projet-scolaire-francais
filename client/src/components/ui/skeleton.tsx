import { cn } from "@/lib/utils"
import { useState, useEffect, useRef } from "react";

/**
 * Skeleton base: uses a smooth shimmer sweep (CSS class) instead of the old
 * `animate-pulse` opacity blink — no layout-affecting animation, no jitter.
 */
function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("skeleton-shimmer rounded-md bg-muted", className)}
      {...props}
    />
  )
}

/**
 * Stable pseudo-random pick: derives a deterministic value from a seed string
 * + index, so widths/heights NEVER change between re-renders (the old
 * `Math.random()`-in-render approach re-randomized on every render and made
 * skeletons visibly shake/jitter).
 */
function seededPick(seed: string, index: number, pool: number[]): number {
  let h = 2166136261;
  const str = `${seed}:${index}`;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return pool[Math.abs(h) % pool.length];
}

/**
 * Ensures the skeleton is shown for at least `minMs` milliseconds
 * even if content loads faster.
 */
function SkeletonWrapper({ loading, skeleton, children, minMs = 200 }: {
  loading: boolean;
  skeleton: React.ReactNode;
  children: React.ReactNode;
  minMs?: number;
}) {
  const [showSkeleton, setShowSkeleton] = useState(true);
  const startRef = useRef(Date.now());

  useEffect(() => {
    if (loading) {
      startRef.current = Date.now();
      setShowSkeleton(true);
    } else {
      const elapsed = Date.now() - startRef.current;
      const remaining = Math.max(0, minMs - elapsed);
      const timer = setTimeout(() => setShowSkeleton(false), remaining);
      return () => clearTimeout(timer);
    }
  }, [loading, minMs]);

  if (showSkeleton) return skeleton;
  return children;
}

/* ── Text lines with varied widths (stable per instance) ── */
const LINE_WIDTHS = [52, 68, 75, 82, 90, 100]
let skeletonSeedCounter = 0

function useStableSeed(): string {
  // One seed per component instance — keeps widths stable across re-renders
  // while still varying between different skeletons on the same page.
  const [seed] = useState(() => `sk-${skeletonSeedCounter++}`);
  return seed;
}

function SkeletonText({ lines = 3, lastLineWidth = 40, className }: {
  lines?: number
  lastLineWidth?: number
  className?: string
}) {
  const seed = useStableSeed();
  return (
    <div className={cn("space-y-2.5", className)}>
      {Array.from({ length: lines }).map((_, i) => {
        const isLast = i === lines - 1
        const w = isLast ? lastLineWidth : seededPick(seed, i, LINE_WIDTHS)
        return (
          <Skeleton
            key={i}
            className="h-3"
            style={{ width: `${w}%` }}
          />
        )
      })}
    </div>
  )
}

/* ── Avatar + text combo ── */
function SkeletonAvatar({ size = "md", lines = 2, className }: {
  size?: "sm" | "md" | "lg" | "xl"
  lines?: number
  className?: string
}) {
  const seed = useStableSeed();
  const dims = { sm: 8, md: 10, lg: 14, xl: 18 } as const;
  const dim = dims[size];
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <Skeleton
        className="rounded-full shrink-0"
        style={{ width: `${dim * 4}px`, height: `${dim * 4}px` }}
      />
      <div className="flex-1 min-w-0 space-y-2">
        {Array.from({ length: lines }).map((_, i) => (
          <Skeleton
            key={i}
            className="h-3"
            style={{ width: `${i === lines - 1 ? 40 : seededPick(seed, i, LINE_WIDTHS)}%` }}
          />
        ))}
      </div>
    </div>
  )
}

/* ── Card skeleton ── */
function SkeletonCard({ lines = 4, avatar = false, actions = false, className }: {
  lines?: number
  avatar?: boolean
  actions?: boolean
  className?: string
}) {
  return (
    <div className={cn("rounded-xl border border-card-border p-4 space-y-3", className)}>
      {avatar && <SkeletonAvatar size="md" lines={1} />}
      <SkeletonText lines={lines} lastLineWidth={30} />
      {actions && (
        <div className="flex gap-2 pt-2">
          <Skeleton className="h-8 flex-1 rounded-lg" />
          <Skeleton className="h-8 flex-1 rounded-lg" />
        </div>
      )}
    </div>
  )
}

/* ── List skeleton ── */
function SkeletonList({ items = 4, avatar = false, lines = 1, className }: {
  items?: number
  avatar?: boolean
  lines?: number
  className?: string
}) {
  return (
    <div className={cn("divide-y", className)}>
      {Array.from({ length: items }).map((_, i) => (
        <div key={i} className="py-3">
          {avatar
            ? <SkeletonAvatar size="sm" lines={lines} />
            : <SkeletonText lines={lines} lastLineWidth={25} />
          }
        </div>
      ))}
    </div>
  )
}

/* ── Form skeleton ── */
function SkeletonForm({ fields = 4, withSubmit = true, className }: {
  fields?: number
  withSubmit?: boolean
  className?: string
}) {
  const seed = useStableSeed();
  return (
    <div className={cn("space-y-5", className)}>
      {Array.from({ length: fields }).map((_, i) => (
        <div key={i} className="space-y-1.5">
          <Skeleton className="h-3 w-20 rounded" />
          <Skeleton
            className="h-10 rounded-lg"
            style={{ width: `${i % 2 === 0 ? 100 : seededPick(seed, i, LINE_WIDTHS)}%` }}
          />
          {i % 2 === 0 && <Skeleton className="h-2.5 w-32 rounded" />}
        </div>
      ))}
      {withSubmit && (
        <div className="flex gap-3 pt-2">
          <Skeleton className="h-10 rounded-lg flex-1" />
          <Skeleton className="h-10 w-24 rounded-lg" />
        </div>
      )}
    </div>
  )
}

/* ── Bar chart skeleton ── */
const BAR_HEIGHTS = [22, 35, 48, 60, 72, 85, 95, 40, 55, 68, 30, 78]

function SkeletonChart({ bars = 6, height = "h-32", className }: {
  bars?: number
  height?: string
  className?: string
}) {
  const seed = useStableSeed();
  return (
    <div className={cn("flex items-end gap-2", height, className)}>
      {Array.from({ length: bars }).map((_, i) => {
        const h = seededPick(seed, i, BAR_HEIGHTS)
        return (
          <Skeleton
            key={i}
            className="flex-1 rounded-t"
            style={{ height: `${h}%` }}
          />
        )
      })}
    </div>
  )
}

/* ── Page-level skeleton wrappers ── */

/** Dashboard overview page skeleton */
function SkeletonOverview({ className }: { className?: string }) {
  return (
    <div className={cn("space-y-6", className)}>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SkeletonCard lines={2} />
        <SkeletonCard lines={2} />
        <SkeletonCard lines={2} />
      </div>
      <SkeletonCard lines={5} />
      <SkeletonCard lines={4} avatar />
    </div>
  )
}

/** Settings-like page skeleton */
function SkeletonSettings({ className }: { className?: string }) {
  return (
    <div className={cn("space-y-6", className)}>
      <SkeletonText lines={1} lastLineWidth={30} />
      <div className="space-y-1">
        <Skeleton className="h-10 rounded-lg w-full" />
        <Skeleton className="h-10 rounded-lg w-3/4" />
        <Skeleton className="h-10 rounded-lg w-5/6" />
      </div>
      <SkeletonCard lines={3} />
      <SkeletonForm fields={3} />
    </div>
  )
}

/** List-heavy page skeleton */
function SkeletonListPage({ className }: { className?: string }) {
  return (
    <div className={cn("space-y-4", className)}>
      <SkeletonText lines={1} lastLineWidth={20} />
      <SkeletonList items={6} avatar lines={2} />
    </div>
  )
}

/** Stats/metrics page skeleton */
function SkeletonStats({ className }: { className?: string }) {
  return (
    <div className={cn("space-y-6", className)}>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <SkeletonCard lines={1} />
        <SkeletonCard lines={1} />
        <SkeletonCard lines={1} />
        <SkeletonCard lines={1} />
      </div>
      <SkeletonCard lines={6} />
      <SkeletonChart bars={12} />
      <SkeletonCard lines={3} avatar />
    </div>
  )
}

/** Config form page skeleton (server setup, welcome, protection) */
function SkeletonConfig({ className }: { className?: string }) {
  return (
    <div className={cn("space-y-6", className)}>
      <div className="flex items-start gap-4">
        <SkeletonAvatar size="lg" lines={2} />
      </div>
      <SkeletonForm fields={5} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SkeletonCard lines={3} />
        <SkeletonCard lines={3} />
      </div>
      <SkeletonForm fields={2} withSubmit />
    </div>
  )
}

/**
 * Call in a fetch `finally` block to ensure skeleton shows ≥`minMs`.
 * Usage: `finally { doneLoading(setIsLoading, loadStart); }`
 */
function doneLoading(
  setter: (v: boolean) => void,
  startTime: number,
  minMs = 200
) {
  const elapsed = Date.now() - startTime;
  const remaining = Math.max(0, minMs - elapsed);
  setTimeout(() => setter(false), remaining);
}

export {
  Skeleton,
  SkeletonWrapper,
  SkeletonText,
  SkeletonAvatar,
  SkeletonCard,
  SkeletonList,
  SkeletonForm,
  SkeletonChart,
  SkeletonOverview,
  SkeletonSettings,
  SkeletonListPage,
  SkeletonStats,
  SkeletonConfig,
  doneLoading,
}
