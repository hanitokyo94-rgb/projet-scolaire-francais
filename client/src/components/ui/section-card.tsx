import type { ReactNode } from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
interface SectionCardProps {
  children: ReactNode;
  title?: ReactNode;
  description?: string;
  icon?: ReactNode;
  iconColor?: string;
  actions?: ReactNode;
  accent?: boolean;
  className?: string;
} // The single card container used across all config pages. Replaces the
// per-page cardStyle duplication.
export function SectionCard({
  children,
  title,
  description,
  icon,
  iconColor,
  actions,
  accent = false,
  className = "",
}: SectionCardProps) {
  const { isDark, colors } = useAppTheme();
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  const borderColor = colors.border;
  const boxShadow = "none";
  return (
    <div
      className={`p-5 rounded-2xl transition-none ${className}`}
      style={{
        background: colors.card,
        border: `1px solid ${borderColor}`,
        boxShadow,
      }}
    >
      {" "}
      {(title || icon || actions) && (
        <div
          className={`flex items-center justify-between gap-4 mb-3 ${isAr ? "flex-row-reverse" : ""}`}
        >
          {" "}
          <div
            className={`flex items-start gap-3 ${isAr ? "flex-row-reverse" : ""}`}
          >
            {" "}
            {icon && (
              <span
                className="flex items-center justify-center shrink-0 -ml-1.5"
                style={{ color: iconColor }}
              >
                {icon}
              </span>
            )}
            {(title || description) && (
              <div
                className={isAr ? "text-right" : "text-left"}
              >
                {" "}
                {title && (
                  <h3
                    className="font-semibold text-sm"
                    style={{ color: colors.text }}
                  >
                    {title}
                  </h3>
                )}{" "}
                {description && (
                  <p
                    className="text-[11px] mt-0.5"
                    style={{ color: colors.sub }}
                  >
                    {description}
                  </p>
                )}{" "}
              </div>
            )}{" "}
          </div>{" "}
          {actions && <div className="shrink-0">{actions}</div>}{" "}
        </div>
      )}{" "}
      {children}{" "}
    </div>
  );
}
