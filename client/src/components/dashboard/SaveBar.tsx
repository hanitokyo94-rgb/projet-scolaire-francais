import { motion, AnimatePresence } from "framer-motion";
import { Loader2 } from "lucide-react";
import { RotateCcw } from "@/components/ui/glass-icons";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
interface SaveBarProps {
  dirty: boolean;
  onSave: () => void;
  onReset?: () => void;
  saving?: boolean;
} // Fixed bottom pill that surfaces only when there are unsaved changes.
// Consumes `dirty` from useDirtyState. Replaces the six duplicated SaveBar pills.
export function SaveBar({
  dirty,
  onSave,
  onReset,
  saving = false,
}: SaveBarProps) {
  const { isDark } = useAppTheme();
  const { t, lang } = useTranslation();
  return (
    <AnimatePresence>
      {" "}
      {dirty && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          className="fixed bottom-6 left-0 right-0 flex justify-center z-50 pointer-events-none px-4"
          dir={lang === "ar" ? "rtl" : "ltr"}
        >
          {" "}
          <div
            className="pointer-events-auto flex items-center gap-4 px-5 py-2.5 rounded-2xl shadow-2xl"
            style={{
              background: isDark
                ? "rgba(28,28,32,0.95)"
                : "rgba(255,255,255,0.95)",
              backdropFilter: "blur(16px)",
              border: "1px solid hsl(var(--brand) / 0.3)",
            }}
          >
            {" "}
            <span
              className="text-xs"
              style={{ color: isDark ? "#8E8E93" : "#8E8E93" }}
            >
              {" "}
              {t("unsaved_changes")}{" "}
            </span>{" "}
            {onReset && (
              <button
                onClick={onReset}
                disabled={saving}
                className="flex items-center gap-1.5 text-xs font-medium opacity-60 hover:opacity-100 transition-all disabled:opacity-30"
                style={{ color: isDark ? "#EBEBF0" : "#3A3A3C" }}
              >
                {" "}
                <RotateCcw className="w-3.5 h-3.5" /> {t("reset")}{" "}
              </button>
            )}{" "}
            <button
              onClick={onSave}
              disabled={saving}
              className="bg-brand hover:opacity-90 disabled:opacity-50 rounded-full px-5 py-2 text-sm font-semibold text-white shadow-lg transition-all active:scale-95"
              style={{ boxShadow: "0 8px 24px hsl(var(--brand) / 0.25)" }}
            >
              {" "}
              {saving ? (
                <span className="flex items-center gap-2">
                  {" "}
                  <Loader2 className="w-4 h-4 animate-spin" />{" "}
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
