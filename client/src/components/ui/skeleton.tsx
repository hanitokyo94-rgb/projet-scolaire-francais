import { cn } from "@/lib/utils"
import { useState, useEffect, useRef } from "react";

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-muted", className)}
      {...props}
    />
  )
}

/**
 * Ensures the skeleton is shown for at least `minMs` milliseconds
 * even if content loads faster.
 */
function SkeletonWrapper({ loading, skeleton, children, minMs = 3000 }: {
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

/* ── Text lines with varied widths ── */
const LINE_WIDTHS = [52, 68, 75, 82, 90, 100]

function SkeletonText({ lines = 3, lastLineWidth = 40, className }: {
  lines?: number
  lastLineWidth?: number
  className?: string
}) {
  return (
    <div className={cn("space-y-2.5", className)}>
      {Array.from({ length: lines }).map((_, i) => {
        const isLast = i === lines - 1
        const w = isLast ? lastLineWidth : LINE_WIDTHS[Math.floor(Math.random() * LINE_WIDTHS.length)]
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
  const dims = { sm: 8, md: 10, lg: 14, xl: 18 }
  const dim = dims[size]
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <Skeleton className={`w-${dim} h-${dim} rounded-full shrink-0`} />
      <div className="flex-1 min-w-0 space-y-2">
        {Array.from({ length: lines }).map((_, i) => (
          <Skeleton
            key={i}
            className="h-3"
            style={{ width: `${i === lines - 1 ? 40 : LINE_WIDTHS[Math.floor(Math.random() * LINE_WIDTHS.length)]}%` }}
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
    <div className={cn("rounded-xl border p-4 space-y-3", className)} style={{ borderColor: "var(--app-border)" }}>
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
  return (
    <div className={cn("space-y-5", className)}>
      {Array.from({ length: fields }).map((_, i) => (
        <div key={i} className="space-y-1.5">
          <Skeleton className="h-3 w-20 rounded" />
          <Skeleton
            className="h-10 rounded-lg"
            style={{ width: `${Math.random() > 0.5 ? 100 : LINE_WIDTHS[Math.floor(Math.random() * LINE_WIDTHS.length)]}%` }}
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
function SkeletonChart({ bars = 6, height = "h-32", className }: {
  bars?: number
  height?: string
  className?: string
}) {
  return (
    <div className={cn("flex items-end gap-2", height, className)}>
      {Array.from({ length: bars }).map((_, i) => {
        const h = 20 + Math.floor(Math.random() * 80)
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
  minMs = 3000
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
