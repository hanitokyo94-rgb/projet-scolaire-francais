import type { ReactNode } from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
interface PageHeaderProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  actions?: ReactNode;
} // Standard page header: optional icon + H1 title + description, with an
// optional actions slot on the trailing edge.
export function PageHeader({
  title,
  description,
  icon,
  actions,
}: PageHeaderProps) {
  const { colors } = useAppTheme();
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  return (
    <div
      className={`flex items-start justify-between gap-4 mb-2 ${isAr ? "flex-row-reverse text-right" : "text-left"}`}
    >
      {" "}
      <div
        className={`flex items-start gap-3 ${isAr ? "flex-row-reverse" : ""}`}
      >
        {" "}
        {icon && (
          <span
            className="flex items-center justify-center shrink-0"
            style={{ color: "hsl(var(--brand))" }}
          >
            {icon}
          </span>
        )}
        <div>
          {" "}
          <h1
            className="text-xl font-bold tracking-tight"
            style={{ color: colors.text }}
          >
            {title}
          </h1>{" "}
          {description && (
            <p className="text-[13px] mt-0.5" style={{ color: colors.sub }}>
              {description}
            </p>
          )}{" "}
        </div>{" "}
      </div>{" "}
      {actions && <div className="shrink-0">{actions}</div>}{" "}
    </div>
  );
}
