import { ChevronRight } from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";

export interface Crumb {
  label: string;
  /** Omit on the final (current) crumb. */
  onClick?: () => void;
}

/**
 * Compact breadcrumb strip. Hand-rolled rather than using `ui/breadcrumb.tsx`
 * (7 shadcn subcomponents on the wrong token set, zero consumers) — this needs
 * to be one RTL-aware line.
 */
export function Breadcrumb({ items }: { items: Crumb[] }) {
  const { colors } = useAppTheme();
  const { lang } = useTranslation();
  const isAr = lang === "ar";

  return (
    <nav className="flex items-center gap-1 flex-wrap text-[12px]" dir={isAr ? "rtl" : "ltr"}>
      {items.map((item, i) => {
        const last = i === items.length - 1;
        return (
          <span key={`${item.label}-${i}`} className="flex items-center gap-1">
            {i > 0 && (
              <ChevronRight
                className={`w-3.5 h-3.5 shrink-0 ${isAr ? "rotate-180" : ""}`}
                style={{ color: colors.sub }}
              />
            )}
            {item.onClick && !last ? (
              <button
                type="button"
                onClick={item.onClick}
                className="font-medium transition-colors hover:text-foreground"
                style={{ color: colors.sub }}
              >
                {item.label}
              </button>
            ) : (
              <span
                className={last ? "font-semibold text-foreground" : "font-medium"}
                style={last ? undefined : { color: colors.sub }}
              >
                {item.label}
              </span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
