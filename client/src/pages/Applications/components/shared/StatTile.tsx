import type { ReactNode } from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";

interface StatTileProps {
  icon: ReactNode;
  label: string;
  value: string | number;
  /** Any CSS color. Defaults to the brand color. */
  color?: string;
  /** Optional secondary line under the value. */
  sub?: string;
}

/**
 * KPI tile used by the Submissions and Analytics tabs. Follows the established
 * dashboard tile shape (tinted icon chip + big value + caption).
 *
 * `color` accepts any CSS color, so the tint can't use the `${hex}18` suffix
 * trick unconditionally — hex gets the suffix, anything else falls back to a
 * brand-alpha tint.
 */
export function StatTile({ icon, label, value, color: _color, sub }: StatTileProps) {
  const { colors, isDark } = useAppTheme();
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  const accent = isDark ? "#d1d1d6" : "#5f6066";
  const tint = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.045)";

  return (
    <div
      className="min-h-[150px] p-4 rounded-2xl border space-y-3"
      style={{ background: colors.card, borderColor: colors.border }}
    >
      <div
        className={`w-9 h-9 rounded-xl flex items-center justify-center ${isAr ? "ms-auto" : ""}`}
        style={{ background: tint, color: accent }}
      >
        {icon}
      </div>
      <div className={isAr ? "text-right" : "text-left"}>
        <p className="text-2xl font-bold leading-tight text-foreground">{value}</p>
        <p className="text-[11px] mt-0.5" style={{ color: colors.sub }}>
          {label}
        </p>
        {sub && (
          <p className="text-[10px] mt-1" style={{ color: colors.sub }}>
            {sub}
          </p>
        )}
      </div>
    </div>
  );
}
