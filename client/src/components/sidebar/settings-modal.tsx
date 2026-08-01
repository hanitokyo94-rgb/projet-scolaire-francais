import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import SettingsPage from "@/pages/Settings";
interface SettingsModalProps {
  showSettings: boolean;
  setShowSettings: (v: boolean) => void;
}
export function SettingsModal({
  showSettings,
  setShowSettings,
}: SettingsModalProps) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {" "}
      {showSettings && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[70] flex items-end justify-center"
          style={{ background: "rgba(0,0,0,0.5)" }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowSettings(false);
          }}
        >
          {" "}
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
            className="w-full sm:max-w-[420px] h-[70vh] shadow-2xl flex flex-col"
            style={{
              background: "hsl(var(--card))",
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              boxShadow: "0 -8px 40px rgba(0,0,0,0.1)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {" "}
            <div className="flex justify-center pt-3 pb-1 shrink-0">
              {" "}
              <div
                className="w-9 h-1 rounded-full"
                style={{ background: "hsl(var(--card-border))" }}
              />{" "}
            </div>{" "}
            <div className="flex-1 min-h-0">
              {" "}
              <SettingsPage onClose={() => setShowSettings(false)} />{" "}
            </div>{" "}
          </motion.div>{" "}
        </motion.div>
      )}{" "}
    </AnimatePresence>,
    document.body,
  );
}
