import type { ReactNode } from "react";
import { Loader2, AlertCircle, Inbox } from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { SkeletonConfig } from "@/components/ui/skeleton";

// Quiet loading placeholder — wraps the shared SkeletonConfig so pages don't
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

export function EmptyState({ title, description, icon, action }: EmptyStateProps) {
  const { colors } = useAppTheme();
  const { _ } = useTranslation();

  return (
    <div className="text-center py-12 rounded-2xl" style={{ border: `1px dashed ${colors.border}` }}>
      <div className="flex justify-center mb-3 opacity-30" style={{ color: colors.sub }}>
        {icon ?? <Inbox className="w-8 h-8" />}
      </div>
      <p className="text-sm font-medium" style={{ color: colors.text }}>
        {title ?? _("لا يوجد شيء بعد", "Nothing here yet", "Rien pour le moment")}
      </p>
      {description && <p className="text-xs mt-1" style={{ color: colors.sub }}>{description}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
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
  const { _ } = useTranslation();

  return (
    <div className="text-center py-12 rounded-2xl" style={{ border: "1px solid rgba(239,68,68,0.3)", background: "rgba(239,68,68,0.06)" }}>
      <div className="flex justify-center mb-3" style={{ color: "#ef4444" }}>
        <AlertCircle className="w-8 h-8" />
      </div>
      <p className="text-sm font-medium" style={{ color: colors.text }}>
        {title ?? _("حدث خطأ", "Something went wrong", "Une erreur s'est produite")}
      </p>
      {description && <p className="text-xs mt-1" style={{ color: colors.sub }}>{description}</p>}
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-brand hover:opacity-90 transition-all active:scale-95"
        >
          <Loader2 className="w-3.5 h-3.5" />
          {_("إعادة المحاولة", "Retry", "Réessayer")}
        </button>
      )}
    </div>
  );
}
