import { useAppTheme } from "@/lib/use-app-theme";
import { SkeletonConfig } from "@/components/ui/skeleton";

/**
 * Suspense fallback for lazy-loaded routes — renders the SAME skeleton the
 * shared PageShell uses while a page's data loads (SkeletonConfig).
 *
 * Keeping both layers pixel-identical matters: a navigation can pass through
 * this fallback (chunk download), then the premium-gate fallback, then the
 * page's own PageShell loading — if each had a different skeleton the user
 * would see "loading, then a page, then loading again". With one shared
 * skeleton the whole journey reads as a single continuous load.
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
          <SkeletonConfig />
        </div>
      </div>
    </div>
  );
}
