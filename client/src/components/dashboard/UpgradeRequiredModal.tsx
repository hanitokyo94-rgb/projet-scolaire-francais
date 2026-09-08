import { useLocation } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";

export type UpgradePlan = "PRO" | "MAX";

interface UpgradeRequiredModalProps {
  plan?: UpgradePlan;
  feature?: string;
  onClose: () => void;
}

/**
 * Inline "Please upgrade" frame (NOT a modal).
 *
 * Deliberately renders in the page flow with NO fixed backdrop and NO
 * screen-covering blur — the section stays fully visible and usable
 * underneath; this frame simply sits at the top of the content telling
 * the user a MAX plan is required to apply changes.
 */
export function UpgradeRequiredModal({
  plan = "PRO",
  feature,
  onClose,
}: UpgradeRequiredModalProps) {
  const { colors, isDark } = useAppTheme();
  const { isAr } = useTranslation();
  const [, navigate] = useLocation();
  const planLabel = plan === "MAX" ? "MAX" : "PRO";
  const featureLabel = feature || (isAr ? "هذه الميزة" : "this feature");

  const goToMembership = () => {
    onClose();
    navigate("/membership");
  };

  return (
    <div
      className="relative w-full"
      role="alert"
      aria-labelledby="upgrade-required-title"
      aria-describedby="upgrade-required-description"
      dir={isAr ? "rtl" : "ltr"}
    >
      <div
        className="relative w-full overflow-hidden rounded-[22px] border"
        style={{
          borderColor: isDark ? "rgba(255,255,255,0.30)" : "rgba(20,24,32,0.20)",
          backgroundImage: "url('/upgrade-glass-background.webp')",
          backgroundPosition: "center",
          backgroundSize: "cover",
          boxShadow: isDark
            ? "0 10px 34px rgba(0,0,0,0.30)"
            : "0 10px 34px rgba(30,34,40,0.12)",
          backdropFilter: "blur(16px) saturate(1.1)",
          WebkitBackdropFilter: "blur(16px) saturate(1.1)",
        }}
      >
        <div
          className="relative overflow-hidden rounded-[21px] px-6 py-6"
          style={{
            background: isDark ? "rgba(12, 15, 22, 0.52)" : "rgba(255,255,255,0.94)",
            border: `1px solid ${isDark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.10)"}`,
            color: colors.text,
            backdropFilter: "blur(14px) saturate(1.06)",
            WebkitBackdropFilter: "blur(14px) saturate(1.06)",
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-35"
            style={{
              background: "linear-gradient(135deg, rgba(255,255,255,0.26), transparent 46%, rgba(255,255,255,0.08))",
              mixBlendMode: isDark ? "screen" : "normal",
            }}
          />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="flex-1 space-y-1.5">
              <p
                className="text-[11px] font-semibold uppercase tracking-[0.18em]"
                style={{ color: colors.sub }}
              >
                {isAr ? "الوصول إلى الميزة" : "Feature access"}
              </p>
              <h2
                id="upgrade-required-title"
                className="text-lg font-semibold tracking-tight sm:text-xl"
                style={{ color: colors.text }}
              >
                {isAr ? `يرجى الترقية إلى خطة ${planLabel}` : `Please upgrade to ${planLabel}`}
              </h2>
              <p id="upgrade-required-description" className="text-sm leading-6" style={{ color: colors.sub }}>
                {isAr
                  ? `تصفّح الصفحة بحرّية — تطبيق التغييرات يحتاج اشتراك ${planLabel} لـ${featureLabel}.`
                  : `Browse freely — applying changes to ${featureLabel} requires an active ${planLabel} plan.`}
              </p>
            </div>

            <div className="flex shrink-0 flex-row gap-2.5">
              <button
                type="button"
                onClick={goToMembership}
                className="h-11 flex-1 whitespace-nowrap rounded-2xl px-5 text-sm font-semibold transition-none sm:flex-none"
                style={{
                  background: isDark ? "#f5f5f5" : "#171717",
                  color: isDark ? "#171717" : "#ffffff",
                }}
              >
                {isAr ? "الترقية الآن" : "Upgrade now"}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="h-11 whitespace-nowrap rounded-2xl border px-4 text-sm font-medium transition-none"
                style={{
                  borderColor: colors.border,
                  color: colors.text,
                  background: isDark ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.22)",
                }}
              >
                {isAr ? "لاحقًا" : "Not now"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
