import { useEffect } from "react";
import { useLocation } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";

export type UpgradePlan = "PRO" | "MAX";

/**
 * Fired while ANY "Please upgrade" frame is mounted so the shell can lock
 * the sidebar for as long as the frame is visible (open: true on mount,
 * open: false on unmount — covers gate overlay + inline page usages).
 */
export const UPGRADE_FRAME_VISIBILITY_EVENT = "drox-upgrade-frame-visibility";

interface UpgradeRequiredModalProps {
  plan?: UpgradePlan;
  feature?: string;
  onClose: () => void;
}

/**
 * Blocking "Please upgrade" frame.
 *
 * Renders centered over the screen as a FIXED overlay with a fully
 * transparent wrapper — NO scrim background and NO backdrop blur covering
 * the dashboard. Only the frame itself floats above the page (it keeps its
 * own internal glass background); the gated page renders NO settings
 * content underneath, so nothing is accessible without the plan.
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

  // Sidebar lock: announce open on mount / closed on unmount.
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent(UPGRADE_FRAME_VISIBILITY_EVENT, { detail: { open: true } }),
    );
    return () => {
      window.dispatchEvent(
        new CustomEvent(UPGRADE_FRAME_VISIBILITY_EVENT, { detail: { open: false } }),
      );
    };
  }, []);

  const goToMembership = () => {
    onClose();
    navigate("/membership");
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center p-0 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upgrade-required-title"
        aria-describedby="upgrade-required-description"
        className="relative w-full max-w-[430px] overflow-hidden rounded-t-[28px] sm:rounded-[28px] border"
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
            background: isDark ? "rgba(12, 15, 22, 0.48)" : "#ffffff",
            border: `1px solid ${isDark ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.12)"}`,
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
                className="h-12 flex-1 rounded-[10px] px-5 text-sm font-bold transition-none"
                style={
                  isDark
                    ? {
                        background: "#F5F5F5",
                        color: "#111113",
                        border: "1px solid rgba(255,255,255,0.70)",
                        boxShadow:
                          "inset 0 1.5px 0 rgba(255,255,255,0.95), 0 12px 28px rgba(0,0,0,0.42)",
                      }
                    : {
                        background: "#171717",
                        color: "#FFFFFF",
                        border: "1px solid rgba(0,0,0,0.12)",
                        boxShadow:
                          "inset 0 1.5px 0 rgba(255,255,255,0.14), 0 12px 28px rgba(23,23,23,0.24)",
                      }
                }
              >
                {isAr ? "الترقية الآن" : "Upgrade now"}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="h-12 rounded-[10px] border px-5 text-sm font-semibold transition-none sm:min-w-[112px]"
                style={
                  isDark
                    ? {
                        background: "rgba(255,255,255,0.10)",
                        borderColor: "rgba(255,255,255,0.28)",
                        color: "#F3F4F6",
                      }
                    : {
                        background: "rgba(17,24,39,0.04)",
                        borderColor: "rgba(17,24,39,0.18)",
                        color: "#111827",
                      }
                }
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
