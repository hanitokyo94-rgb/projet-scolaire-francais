import { motion, AnimatePresence } from "framer-motion";
import { Loader2 } from "lucide-react";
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
// Floating iOS-style save affordance — no pill background, no border, no
// labels: [discard icon]  (section glass icon)  Save (text). The section icon
// in the middle tells you WHICH section has unsaved changes.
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
              background: "transparent",
              backdropFilter: "blur(10px) saturate(1.25)",
              WebkitBackdropFilter: "blur(10px) saturate(1.25)",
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
              className="rounded-full px-2.5 py-2 text-[15px] font-semibold active:opacity-50 disabled:opacity-50"
              style={{ color: "hsl(var(--brand))" }}
            >
              {" "}
              {saving ? (
                <span className="flex items-center gap-1.5">
                  {" "}
                  <Loader2 className="h-4 w-4 animate-spin" />{" "}
                  {t("saving")}{" "}
                </span>
              ) : (
                t("save")
              )}{" "}
            </button>{" "}
          </div>{" "}
        </motion.div>
      )}{" "}
    </AnimatePresence>
  );
}
