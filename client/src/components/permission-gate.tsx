import type { ReactNode } from "react";
import { usePermissions } from "@/hooks/use-permissions";
import { useTranslation } from "@/hooks/use-translation";

// Banner shown atop a page when the user can view but not edit it.
export function ReadOnlyBanner() {
  const { lang } = useTranslation();
  return (
    <div
      className="flex items-center gap-2 px-4 py-3 mb-4 rounded-xl text-[13px] font-medium"
      style={{
        background: "rgba(232,56,13,0.10)",
        border: "1px solid rgba(232,56,13,0.30)",
        color: "#E8380D",
      }}
      dir={lang === "ar" ? "rtl" : "ltr"}
    >
      <span aria-hidden>🔒</span>
      <span>
        {lang === "ar"
          ? "أنت في وضع المشاهدة — ليس لديك صلاحية التعديل في هذه الصفحة"
          : "You are in view-only mode — you don't have edit permissions for this page"}
      </span>
    </div>
  );
}

// Renders children only when the user can manage the given scope.
export function PermissionGate({
  scope,
  guildId,
  children,
  fallback,
}: {
  scope: string;
  guildId?: string;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const { canManage } = usePermissions(guildId);
  if (!canManage(scope)) return <>{fallback ?? null}</>;
  return <>{children}</>;
}
