import { motion } from "framer-motion";
import { AppColors } from "@/lib/use-app-theme";
export function ModalShell({
  children,
  onClose,
  colors,
  size = "md",
}: {
  children: React.ReactNode;
  onClose: () => void;
  colors: AppColors;
  size?: "md" | "lg" | "xl";
}) {
  const sizeClass =
    size === "xl" ? "max-w-4xl" : size === "lg" ? "max-w-2xl" : "max-w-md";
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 backdrop-blur-sm"
      style={{ background: "rgba(0,0,0,0.6)" }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {" "}
      <motion.div
        initial={{ scale: 0.96, y: 10 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.96, opacity: 0 }}
        className={`w-full ${sizeClass} rounded-3xl overflow-hidden max-h-[90vh] flex flex-col`}
        style={{
          background: colors.card,
          border: `1px solid ${colors.border}`,
        }}
      >
        {" "}
        {children}{" "}
      </motion.div>{" "}
    </motion.div>
  );
}
