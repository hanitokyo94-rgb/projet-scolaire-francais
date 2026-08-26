import { useLocation } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";

export type UpgradePlan = "PRO" | "MAX";

interface UpgradeRequiredModalProps {
  plan?: UpgradePlan;
  feature?: string;
  onClose: () => void;
}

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
        className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
        aria-labelledby="upgrade-required-title"
        aria-describedby="upgrade-required-description"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
        style={{
          background: isDark
            ? "radial-gradient(circle at 50% 44%, rgba(112, 130, 255, 0.10), transparent 38%), rgba(7, 9, 14, 0.22)"
            : "radial-gradient(circle at 50% 44%, rgba(88, 101, 242, 0.08), transparent 38%), rgba(255, 255, 255, 0.18)",
          backdropFilter: "blur(7px) saturate(0.86)",
          WebkitBackdropFilter: "blur(7px) saturate(0.86)",
        }}
      >
      <div
        className="relative w-full max-w-[430px] overflow-hidden rounded-[28px] border"
        style={{
          borderColor: isDark ? "rgba(255,255,255,0.42)" : "rgba(20,24,32,0.24)",
          backgroundImage: "url('/upgrade-glass-background.webp')",
          backgroundPosition: "center",
          backgroundSize: "cover",
          boxShadow: isDark
            ? "0 24px 80px rgba(0,0,0,0.46)"
            : "0 24px 80px rgba(30,34,40,0.18)",
          backdropFilter: "blur(18px) saturate(1.12)",
          WebkitBackdropFilter: "blur(18px) saturate(1.12)",
        }}
        dir={isAr ? "rtl" : "ltr"}
      >
        <div
          className="relative overflow-hidden rounded-[27px] px-6 py-7 sm:px-8 sm:py-9"
          style={{
            background: isDark ? "rgba(12, 15, 22, 0.48)" : "rgba(255, 255, 255, 0.30)",
            border: `1px solid ${isDark ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.62)"}`,
            color: colors.text,
            backdropFilter: "blur(14px) saturate(1.08)",
            WebkitBackdropFilter: "blur(14px) saturate(1.08)",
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
          <div className="relative space-y-6">
            <div className="space-y-2">
              <p
                className="text-[11px] font-semibold uppercase tracking-[0.18em]"
                style={{ color: colors.sub }}
              >
                {isAr ? "الوصول إلى الميزة" : "Feature access"}
              </p>
              <h2
                id="upgrade-required-title"
                className="text-2xl font-semibold tracking-tight sm:text-[28px]"
                style={{ color: colors.text }}
              >
                {isAr ? `يرجى الترقية إلى خطة ${planLabel}` : `Please upgrade to ${planLabel}`}
              </h2>
              <p id="upgrade-required-description" className="text-sm leading-6" style={{ color: colors.sub }}>
                {isAr
                  ? `تحتاج ${featureLabel} إلى اشتراك ${planLabel} لفتحها ومتابعة الاستخدام.`
                  : `${featureLabel} requires an active ${planLabel} plan to continue.`}
              </p>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-row-reverse">
              <button
                type="button"
                onClick={goToMembership}
                className="h-12 flex-1 rounded-2xl px-5 text-sm font-semibold transition-none"
                style={{
                  background: isDark ? "#f5f5f5" : "#171717",
                  color: isDark ? "#171717" : "#ffffff",
                }}
              >
                Upgrade now
              </button>
              <button
                type="button"
                onClick={onClose}
                className="h-12 rounded-2xl border px-5 text-sm font-medium transition-none sm:min-w-[112px]"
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
