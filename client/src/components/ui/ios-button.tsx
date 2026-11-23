import { forwardRef } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import "./ios-button.css";

export type IOSButtonVariant = "primary" | "secondary" | "danger";

export interface IOSButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary = برتقالي #F97316 · secondary = رمادي شفاف · danger = أحمر #FF453A */
  variant?: IOSButtonVariant;
  /** عرض كامل */
  block?: boolean;
}

/**
 * زر بأسلوب iOS (Apple Human Interface) — Dark Mode
 * 44px · radius 14px · زجاجي blur(20px) saturate(180%) · ضغط scale(0.96)
 */
export const IOSButton = forwardRef<HTMLButtonElement, IOSButtonProps>(
  (
    { variant = "secondary", block = false, className = "", type = "button", children, ...rest },
    ref
  ) => {
    const classes = ["ios-btn", `ios-btn--${variant}`, block ? "ios-btn--block" : "", className]
      .filter(Boolean)
      .join(" ");

    return (
      <button ref={ref} type={type} className={classes} {...rest}>
        {children}
      </button>
    );
  }
);
IOSButton.displayName = "IOSButton";

/** صف أزرار iOS — فراغ 10px وعرض متساوٍ لكل زر */
export function IOSButtonRow({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`ios-btn-row ${className}`.trim()}>{children}</div>;
}
