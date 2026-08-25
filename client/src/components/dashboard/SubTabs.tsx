import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
export interface SubTab {
  key: string;
  label: string;
  icon?: ReactNode;
}
interface SubTabsProps {
  tabs: SubTab[];
  active: string;
  onChange: (key: string) => void;
} // Horizontal tab bar shared by Dashboard sections. The active item uses a
// transparent rounded frame that moves between choices.
export function SubTabs({ tabs, active, onChange }: SubTabsProps) {
  const { colors } = useAppTheme();
  const { lang } = useTranslation();
  return (
    <div
      className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-1"
      style={{ borderColor: colors.border }}
      dir={lang === "ar" ? "rtl" : "ltr"}
    >
      {" "}
      {tabs.map((tab) => {
        const isActive = tab.key === active;
        return (
          <button
            key={tab.key}
            onClick={() => onChange(tab.key)}
            className="relative flex items-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-semibold whitespace-nowrap transition-none"
            style={{ color: isActive ? colors.text : colors.sub }}
          >
            {isActive && (
              <motion.span
                layoutId="dashboard-subtab-pill"
                transition={{ type: "tween", duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 rounded-xl border bg-transparent"
                style={{ borderColor: colors.border }}
              />
            )}
            <span className="relative z-10 flex items-center gap-2">
              {tab.icon} {tab.label}
            </span>
          </button>
        );
      })}{" "}
    </div>
  );
}
