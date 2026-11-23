import type { ReactNode } from "react";
import { useEffect, useRef } from "react";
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
  const activeTabRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    activeTabRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);

  return (
    <div
      className="flex min-w-0 items-center gap-1 overflow-x-auto pb-1"
      style={{ borderColor: colors.border, direction: "ltr" }}
      dir="ltr"
    >
      {" "}
      {tabs.map((tab) => {
        const isActive = tab.key === active;
        return (
          <button
            ref={isActive ? activeTabRef : undefined}
            key={tab.key}
            onClick={() => onChange(tab.key)}
            dir={lang === "ar" ? "rtl" : "ltr"}
            className="relative flex shrink-0 items-center gap-2 rounded-[10px] px-4 py-2.5 text-[13px] font-semibold whitespace-nowrap transition-none"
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
              {tab.icon && <span className="shrink-0 flex items-center">{tab.icon}</span>}
              <span>{tab.label}</span>
            </span>
          </button>
        );
      })}{" "}
    </div>
  );
}
