import { motion } from "framer-motion";
import { useAppTheme, AppColors } from "@/lib/use-app-theme";

export function ModalShell({
  children,
  onClose,
  colors,
  size = "md",
}: {
  children: React.ReactNode;
  onClose: () => void;
  colors?: AppColors;
  size?: "md" | "lg" | "xl";
}) {
  const { isDark, colors: themeColors } = useAppTheme();
  const c = colors || themeColors;

  const sizeClass =
    size === "xl" ? "max-w-3xl" : size === "lg" ? "max-w-xl" : "max-w-md";

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center p-0 sm:p-4 backdrop-blur-sm"
      style={{ background: "rgba(0,0,0,0.72)" }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 8 }}
        transition={{ duration: 0.18, ease: "easeOut" }}
        className={`w-full ${sizeClass} rounded-t-[24px] sm:rounded-2xl shadow-2xl overflow-hidden max-h-[88vh] flex flex-col`}
        style={{
          background: isDark ? "#1e1f22" : "#ffffff",
          border: isDark ? "1px solid rgba(255,255,255,0.08)" : `1px solid ${c.border}`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}
