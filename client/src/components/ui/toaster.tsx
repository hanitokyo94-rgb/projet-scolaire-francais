import { useToast } from "@/hooks/use-toast"
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast"
import { useAppTheme } from "@/lib/use-app-theme"
import { resolveSectionIcon } from "@/components/dashboard/section-icon"

type ToastVariant = "default" | "success" | "warning" | "destructive"

// iOS system palette per status; the chip carries the tint so the section
// glass glyph stays untouched on top of it.
function statusTint(variant: ToastVariant, isDark: boolean) {
  const base =
    variant === "destructive"
      ? isDark
        ? "#FF453A"
        : "#FF3B30"
      : variant === "warning"
        ? isDark
          ? "#FF9F0A"
          : "#FF9500"
        : variant === "success"
          ? isDark
            ? "#30D158"
            : "#34C759"
          : null; // default → brand accent (resolved below)
  if (!base) return null;
  return {
    chipBg: `${base}26`, // 15% alpha fill
    chipBorder: `${base}59`, // 35% alpha hairline
  };
}

export function Toaster() {
  const { toasts } = useToast()
  const { colors, isDark } = useAppTheme()
  const isAr = (localStorage.getItem("ui-lang") || "en") === "ar"

  // iOS "regular" glass material for the banner body.
  const card = isDark
    ? {
        background: "rgba(28,28,32,0.66)",
        border: "1px solid rgba(255,255,255,0.12)",
        boxShadow:
          "0 16px 48px rgba(0,0,0,0.42), 0 2px 8px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.06)",
        color: "#F5F5F7",
        backdropFilter: "blur(28px) saturate(1.7)",
        WebkitBackdropFilter: "blur(28px) saturate(1.7)",
      }
    : {
        background: "rgba(255,255,255,0.74)",
        border: "1px solid rgba(0,0,0,0.07)",
        boxShadow:
          "0 16px 48px rgba(23,23,23,0.14), 0 2px 8px rgba(23,23,23,0.06), inset 0 1px 0 rgba(255,255,255,0.65)",
        color: "#1C1C1E",
        backdropFilter: "blur(28px) saturate(1.7)",
        WebkitBackdropFilter: "blur(28px) saturate(1.7)",
      };

  const brandChip = {
    chipBg: "hsl(var(--brand) / 0.15)",
    chipBorder: "hsl(var(--brand) / 0.32)",
  };

  return (
    <ToastProvider swipeDirection="up" duration={4200}>
      {toasts.map(function ({
        id,
        title,
        description,
        action,
        sectionPath,
        variant,
        ...props
      }) {
        const tint =
          statusTint((variant as ToastVariant) || "default", isDark) ||
          brandChip;
        const SectionIcon = sectionPath
          ? resolveSectionIcon(sectionPath.pathname, sectionPath.search)
          : null;
        return (
          <Toast
            key={id}
            variant={variant}
            dir={isAr ? "rtl" : "ltr"}
            style={card}
            {...props}
          >
            {SectionIcon && (
              <div
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[13px]"
                style={{ background: tint.chipBg, border: `1px solid ${tint.chipBorder}` }}
              >
                <SectionIcon active={false} />
              </div>
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-0.5" style={{ color: colors.text }}>
              {title && <ToastTitle>{title}</ToastTitle>}
              {description && <ToastDescription>{description}</ToastDescription>}
            </div>
            {action}
            <ToastClose style={{ color: colors.text }} />
          </Toast>
        );
      })}
      <ToastViewport />
    </ToastProvider>
  )
}
