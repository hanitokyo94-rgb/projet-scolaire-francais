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
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-required-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="relative w-full max-w-[430px] overflow-hidden rounded-[28px] border p-1"
        style={{
          borderColor: colors.border,
          background: isDark ? "#24262b" : "#f4f4f5",
          boxShadow: isDark
            ? "0 24px 80px rgba(0,0,0,0.46)"
            : "0 24px 80px rgba(30,34,40,0.18)",
        }}
        dir={isAr ? "rtl" : "ltr"}
      >
        <div
          className="relative overflow-hidden rounded-[23px] px-6 py-7 sm:px-8 sm:py-9"
          style={{
            background: isDark ? "#303238" : "#fafafa",
            color: colors.text,
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-80"
            style={{
              background: isDark
                ? "radial-gradient(circle at 8% 8%, rgba(109,150,255,0.28), transparent 34%), radial-gradient(circle at 90% 12%, rgba(247,180,116,0.19), transparent 30%), radial-gradient(circle at 58% 110%, rgba(86,209,188,0.18), transparent 42%)"
                : "radial-gradient(circle at 8% 8%, rgba(109,150,255,0.22), transparent 34%), radial-gradient(circle at 90% 12%, rgba(247,180,116,0.23), transparent 30%), radial-gradient(circle at 58% 110%, rgba(86,209,188,0.18), transparent 42%)",
              filter: "blur(24px)",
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
              <p className="text-sm leading-6" style={{ color: colors.sub }}>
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
                  background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)",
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
