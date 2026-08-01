import type { ReactNode } from "react";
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
} // Horizontal tab bar for large systems split into sections (AutoSystems,
// ServerLogs). The active tab is underlined in the brand color.
export function SubTabs({ tabs, active, onChange }: SubTabsProps) {
  const { colors } = useAppTheme();
  const { lang } = useTranslation();
  return (
    <div
      className="flex items-center gap-1 overflow-x-auto no-scrollbar border-b"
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
            className="relative flex items-center gap-2 px-4 py-2.5 text-[13px] font-semibold whitespace-nowrap transition-colors"
            style={{ color: isActive ? "hsl(var(--brand))" : colors.sub }}
          >
            {" "}
            {tab.icon} {tab.label}{" "}
            {isActive && (
              <span
                className="absolute bottom-0 left-2 right-2 h-[2px] rounded-full"
                style={{ background: "hsl(var(--brand))" }}
              />
            )}{" "}
          </button>
        );
      })}{" "}
    </div>
  );
}
