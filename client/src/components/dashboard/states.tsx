import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { AlertCircle, Inbox } from "@/components/ui/glass-icons";
import { IconStack } from "@/components/reui/icon-stack";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { resolveSectionIcon } from "./section-icon";
import { SkeletonConfig } from "@/components/ui/skeleton"; // Quiet loading placeholder — wraps the shared SkeletonConfig so pages don't
// reach for a bare spinner.
export function LoadingState() {
  return <SkeletonConfig />;
}
interface EmptyStateProps {
  title?: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
}
export function EmptyState({
  title,
  description,
  icon,
  action,
}: EmptyStateProps) {
  const { colors } = useAppTheme();
  const { t } = useTranslation();
  // Empty frames carry the reui isometric icon stack ("3D object") with the
  // current section's sidebar glyph mounted on the top plate; a page may
  // still override the glyph via the icon prop.
  const SectionIcon = icon
    ? null
    : resolveSectionIcon(window.location.pathname, window.location.search);
  return (
    <div
      className="text-center py-12 rounded-2xl"
      style={{ border: `1px dashed ${colors.border}` }}
    >
      {" "}
      <div className="flex justify-center mb-4">
        {" "}
        <IconStack
          className="h-[92px] w-[82px]"
          style={{ color: colors.text }}
        >
          {icon ?? (SectionIcon ? <SectionIcon active={false} /> : <Inbox size={20} />)}
        </IconStack>{" "}
      </div>{" "}
      <p className="text-sm font-medium" style={{ color: colors.text }}>
        {" "}
        {title ?? t("nothing_here_yet")}{" "}
      </p>{" "}
      {description && (
        <p className="text-xs mt-1" style={{ color: colors.sub }}>
          {description}
        </p>
      )}{" "}
      {action && <div className="mt-4 flex justify-center">{action}</div>}{" "}
    </div>
  );
}
interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
}
export function ErrorState({ title, description, onRetry }: ErrorStateProps) {
  const { colors } = useAppTheme();
  const { t } = useTranslation();
  return (
    <div
      className="text-center py-12 rounded-2xl"
      style={{
        border: "1px solid rgba(239,68,68,0.3)",
        background: "rgba(239,68,68,0.06)",
      }}
    >
      {" "}
      <div className="flex justify-center mb-3" style={{ color: "#ef4444" }}>
        {" "}
        <AlertCircle className="w-8 h-8" />{" "}
      </div>{" "}
      <p className="text-sm font-medium" style={{ color: colors.text }}>
        {" "}
        {title ?? t("something_went_wrong")}{" "}
      </p>{" "}
      {description && (
        <p className="text-xs mt-1" style={{ color: colors.sub }}>
          {description}
        </p>
      )}{" "}
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-[10px] text-xs font-semibold bg-[hsl(var(--foreground))] text-[hsl(var(--background))] hover:opacity-90 transition-all active:scale-95"
        >
          {" "}
          <Loader2 className="w-3.5 h-3.5" /> {t("retry")}{" "}
        </button>
      )}{" "}
    </div>
  );
}
