import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/**
 * DROX Button System v4 — Flat / Clean / Neutral.
 *
 * Design contract (matches the approved dark dashboard):
 * - flat solid fills — no grain, no gloss, no gradient, no glow
 * - radius 10px · font 600 · height 40/36/44px
 * - neutral grays for secondary actions, brand orange for the one
 *   primary action, quiet 1px hairlines for outlines
 * - press = tiny scale dip (0.97), no opacity flash
 *
 * All fills read from theme tokens (`--brand`, `--btn-*`), so light and
 * dark themes both stay correct without per-variant overrides.
 */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] text-[13px] font-semibold leading-none tracking-[-0.01em] transition-[background-color,color,box-shadow,transform,border-color] duration-150 ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-40 select-none [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        /* Primary — flat brand orange, dark label for contrast */
        default:
          "bg-brand text-brand-foreground shadow-[0_1px_2px_rgba(0,0,0,0.16)] hover:brightness-110 active:brightness-95",
        /* Danger — flat solid red */
        destructive:
          "bg-destructive text-destructive-foreground hover:brightness-110 active:brightness-95",
        /* Success — flat solid green */
        success:
          "bg-emerald-600 text-white hover:bg-emerald-500 active:bg-emerald-700",
        /* Warning — flat solid amber */
        warning:
          "bg-amber-500 text-amber-950 hover:bg-amber-400 active:bg-amber-600",
        /* Secondary — solid neutral fill (theme token) */
        secondary:
          "bg-[hsl(var(--btn-secondary-bg))] text-[hsl(var(--btn-secondary-fg))] hover:bg-[hsl(var(--btn-secondary-bg-hover))]",
        /* Outline — 1px hairline, transparent fill */
        outline:
          "border border-border bg-transparent text-foreground hover:bg-[hsl(var(--btn-secondary-bg))] hover:border-[hsl(var(--btn-secondary-border))]",
        /* Ghost — text-only until hovered */
        ghost:
          "bg-transparent text-muted-foreground hover:bg-[hsl(var(--btn-secondary-bg))] hover:text-foreground",
        /* Link */
        link:
          "bg-transparent text-brand underline-offset-4 hover:underline focus-visible:ring-0",
      },
      size: {
        default: "h-10 px-4",
        sm: "h-9 px-3 text-[12.5px]",
        lg: "h-11 px-6 text-sm",
        icon: "h-10 w-10 p-0",
        "icon-sm": "h-8 w-8 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
