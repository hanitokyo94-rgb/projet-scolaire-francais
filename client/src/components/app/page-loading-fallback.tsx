import { useAppTheme } from "@/lib/use-app-theme";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Suspense fallback for lazy-loaded routes — renders a calm full-page
 * skeleton (no spinner, no "loading" text) that matches the dashboard shell.
 */
export default function PageLoadingFallback() {
  const { colors } = useAppTheme();
  return (
    <div
      className="min-h-screen w-full"
      style={{ background: colors.bg, color: colors.text }}
    >
      <div className="px-4 pt-2 pb-6 md:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Page header block */}
          <div className="flex items-center gap-3">
            <Skeleton className="w-10 h-10 rounded-2xl shrink-0" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-5 w-56 rounded-md" />
              <Skeleton className="h-3 w-72 rounded-md" />
            </div>
          </div>
          {/* Stat cards row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
          </div>
          {/* Main content card */}
          <Skeleton className="h-40 rounded-2xl" />
          <div className="space-y-2.5">
            <Skeleton className="h-3 w-[85%] rounded-md" />
            <Skeleton className="h-3 w-[62%] rounded-md" />
            <Skeleton className="h-3 w-[74%] rounded-md" />
          </div>
        </div>
      </div>
    </div>
  );
}
