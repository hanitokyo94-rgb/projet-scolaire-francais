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
import { IconStack } from "@/components/reui/icon-stack"

type ToastVariant = "default" | "success" | "warning" | "destructive"

// iOS system palette per status; it tints BOTH the 3D icon stack (stroke +
// shadow via currentColor) and, softly, the status dot so the banner reads
// at a glance.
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
    color: base,
    chipBg: `${base}26`, // 15% alpha fill
    chipBorder: `${base}59`, // 35% alpha hairline
  };
}

export function Toaster() {
  const { toasts } = useToast()
  const { colors, isDark } = useAppTheme()
  const isAr = (localStorage.getItem("ui-lang") || "en") === "ar"

  // iOS "regular" glass material for the banner body. Dark leans a touch
  // toward white so the glass plate stays visible on near-black pages.
  const card = isDark
    ? {
        background: "rgba(58,58,66,0.72)",
        border: "1px solid rgba(255,255,255,0.16)",
        boxShadow:
          "0 16px 48px rgba(0,0,0,0.42), 0 2px 8px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.12)",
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
    color: "hsl(var(--foreground))",
    chipBg: "hsl(var(--foreground) / 0.15)",
    chipBorder: "hsl(var(--foreground) / 0.32)",
  };

  // Solid color of the banner body — feeds the isometric plates so the top
  // layer occludes the lower ones exactly like on the page background.
  const stackFill = isDark ? "rgba(58,58,66,1)" : "rgba(255,255,255,1)";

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
              <IconStack
                aria-hidden="true"
                className="h-11 w-10"
                fill={stackFill}
                style={{ color: tint.color }}
              >
                <SectionIcon active={false} />
              </IconStack>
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
