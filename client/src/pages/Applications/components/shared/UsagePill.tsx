import { useTranslation } from "@/hooks/use-translation";
import { BRAND, brandAlpha } from "../../styles";

interface UsagePillProps {
  used: number;
  /** `null` means unlimited. */
  limit: number | null;
  className?: string;
}

/**
 * `used / limit` counter for the panels list. Purely informational — panel-limit
 * enforcement is dark-launched server-side (`isWithinPanelLimit` short-circuits
 * when enforcement is off), so this must never be the thing that blocks a user.
 */
export function UsagePill({ used, limit, className = "" }: UsagePillProps) {
  const { t } = useTranslation();

  const unlimited = limit === null;
  const atLimit = !unlimited && used >= limit;
  const nearLimit = !unlimited && !atLimit && used >= limit - 1;

  // Brand is a CSS variable, so hex-alpha suffixes (`${color}18`) don't apply to
  // it — each state carries its own explicit fill and border.
  const color = atLimit ? "#ef4444" : nearLimit ? "#f59e0b" : BRAND;
  const bg = atLimit ? "#ef444418" : nearLimit ? "#f59e0b18" : brandAlpha(0.12);
  const border = atLimit ? "#ef444433" : nearLimit ? "#f59e0b33" : brandAlpha(0.2);

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 h-7 rounded-full text-[11px] font-bold tabular-nums ${className}`}
      style={{ background: bg, color, border: `1px solid ${border}` }}
      title={unlimited ? t("app_panels_unlimited", { used }) : t("app_panels_used", { used, limit })}
    >
      <span dir="ltr">
        {used} / {unlimited ? "∞" : limit}
      </span>
    </span>
  );
}
