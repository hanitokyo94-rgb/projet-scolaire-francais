import type { ReactNode } from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
interface SettingRowProps {
  label: string;
  hint?: string;
  icon?: ReactNode;
  iconColor?: string;
  children?: ReactNode;
  stacked?: boolean;
} // A single labelled setting: name + optional hint on one side, a control on
// the other. Used inside SectionCard to compose forms.
export function SettingRow({
  label,
  hint,
  icon,
  iconColor,
  children,
  stacked = false,
}: SettingRowProps) {
  const { isDark, colors } = useAppTheme();
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  const labelBlock = (
    <div className={`flex items-start gap-3 ${isAr ? "flex-row-reverse" : ""}`}>
      {" "}
      {icon && (
        <span
          className="flex items-center justify-center shrink-0 -ml-1.5"
          style={{ color: iconColor }}
        >
          {icon}
        </span>
      )}
      <div className={isAr ? "text-right" : "text-left"}>
        {" "}
        <p className="font-semibold text-sm" style={{ color: colors.text }}>
          {label}
        </p>{" "}
        {hint && (
          <p className="text-[11px] mt-0.5" style={{ color: colors.sub }}>
            {hint}
          </p>
        )}{" "}
      </div>{" "}
    </div>
  );
  if (stacked) {
    return (
      <div className="space-y-2.5">
        {" "}
        {labelBlock} {children}{" "}
      </div>
    );
  }
  return (
    <div
      className={`flex items-center justify-between gap-4 ${isAr ? "flex-row-reverse" : ""}`}
    >
      {" "}
      {labelBlock} {children && <div className="shrink-0">{children}</div>}{" "}
    </div>
  );
}
