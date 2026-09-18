import type { ReactNode } from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { SkeletonConfig } from "@/components/ui/skeleton";
interface PageShellProps {
  children?: ReactNode;
  loading?: boolean;
  maxWidth?: "xl" | "2xl" | "3xl" | "4xl" | "5xl";
}
const MAX_WIDTH_CLASS: Record<
  NonNullable<PageShellProps["maxWidth"]>,
  string
> = {
  xl: "max-w-xl",
  "2xl": "max-w-2xl",
  "3xl": "max-w-3xl",
  "4xl": "max-w-4xl",
  "5xl": "max-w-5xl",
}; // Outer wrapper for every config page: unified background, padding, and RTL direction.
// Renders a skeleton while `loading`.
export function PageShell({
  children,
  loading = false,
  maxWidth,
}: PageShellProps) {
  const { colors } = useAppTheme();
  const { lang } = useTranslation();
  const widthClass = maxWidth
    ? `${MAX_WIDTH_CLASS[maxWidth]} mx-auto`
    : "w-full";
  if (loading) {
    return (
      <div
        className="min-h-screen"
        style={{ background: colors.bg, color: colors.text }}
        dir={lang === "ar" ? "rtl" : "ltr"}
      >
        {" "}
        <div className="px-4 pt-2 pb-6 md:px-6 lg:px-8">
          {" "}
          <div className={widthClass}>
            {" "}
            <SkeletonConfig />{" "}
          </div>{" "}
        </div>{" "}
      </div>
    );
  }
  return (
    <div
      className="min-h-screen"
      style={{ background: colors.bg, color: colors.text }}
      dir={lang === "ar" ? "rtl" : "ltr"}
    >
      {" "}
      <div className="px-4 pt-2 pb-32 md:px-6 lg:px-8">
        {" "}
        <div className={`${widthClass} space-y-6`}> {children} </div>{" "}
      </div>{" "}
    </div>
  );
}
