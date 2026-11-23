import { motion, AnimatePresence } from "framer-motion";
import { Check, Loader2 } from "lucide-react";
import { RotateCcw } from "@/components/ui/glass-icons";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { resolveSectionIcon } from "./section-icon";
interface SaveBarProps {
  dirty: boolean;
  onSave: () => void;
  onReset?: () => void;
  saving?: boolean;
}
// Floating iOS-style save affordance — all-icon, zero text, no pill chrome:
// [discard icon]  (section glass icon)  [save check icon]. The section icon
// in the middle tells you WHICH section has unsaved changes. In dark mode
// the blur lens leans a touch toward white so the trio stays readable.
export function SaveBar({
  dirty,
  onSave,
  onReset,
  saving = false,
}: SaveBarProps) {
  const { isDark } = useAppTheme();
  const { t, lang } = useTranslation();
  const SectionIcon = resolveSectionIcon(
    window.location.pathname,
    window.location.search,
  );
  return (
    <AnimatePresence>
      {" "}
      {dirty && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          className="fixed bottom-6 left-0 right-0 flex justify-center z-50 pointer-events-none px-4"
          dir={lang === "ar" ? "rtl" : "ltr"}
        >
          {" "}
          <div
            className="pointer-events-auto flex items-center gap-1.5 rounded-full px-2 py-1.5"
            style={{
              background: isDark ? "rgba(255,255,255,0.08)" : "transparent",
              border: isDark
                ? "1px solid rgba(255,255,255,0.14)"
                : "1px solid transparent",
              backdropFilter: "blur(12px) saturate(1.4)",
              WebkitBackdropFilter: "blur(12px) saturate(1.4)",
            }}
          >
            {" "}
            {onReset && (
              <button
                type="button"
                onClick={onReset}
                disabled={saving}
                aria-label={t("reset")}
                title={t("reset")}
                className="flex h-9 w-9 items-center justify-center rounded-full active:opacity-50 disabled:opacity-30"
                style={{ color: isDark ? "#EBEBF0" : "#3A3A3C" }}
              >
                {" "}
                <RotateCcw className="h-[18px] w-[18px]" />{" "}
              </button>
            )}{" "}
            {SectionIcon && (
              <div
                aria-hidden="true"
                className="flex h-8 w-8 items-center justify-center opacity-90"
              >
                <SectionIcon active={false} />
              </div>
            )}{" "}
            <button
              type="button"
              onClick={onSave}
              disabled={saving}
              aria-label={t("save")}
              title={t("save")}
              className="flex h-9 w-9 items-center justify-center rounded-full active:opacity-50 disabled:opacity-50"
              style={{ color: "hsl(var(--foreground))" }}
            >
              {" "}
              {saving ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Check className="h-5 w-5" strokeWidth={3} />
              )}{" "}
            </button>{" "}
          </div>{" "}
        </motion.div>
      )}{" "}
    </AnimatePresence>
  );
}
