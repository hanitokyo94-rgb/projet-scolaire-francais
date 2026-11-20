import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/**
 * iOS Button System v2 — Apple HIG · Dark Mode · Medium
 * - height 40px · radius 12px · font 600/14px
 * - Solid: blue #0A84FF · Tinted fills 16% with iOS label colors
 * - pressed: scale(0.96) + opacity .75 · spring cubic-bezier(0.32,0.72,0,1)
 */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[12px] text-[14px] font-semibold leading-none tracking-[-0.1px] transition-[background-color,color,box-shadow,transform,opacity,border-color] duration-200 ease-out active:scale-[0.96] active:opacity-75 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40 select-none [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        /* Primary — iOS blue solid, white label */
        default:
          "bg-[#0A84FF] text-white shadow-[0_1px_2px_rgba(0,0,0,0.2)] hover:bg-[#2E94FF] focus-visible:ring-4 focus-visible:ring-[#0A84FF]/40",
        /* Danger — tinted red fill, iOS red label */
        destructive:
          "bg-[rgba(255,69,58,0.16)] text-[#FF453A] hover:bg-[rgba(255,69,58,0.26)] focus-visible:ring-4 focus-visible:ring-[#FF453A]/35",
        /* Success — tinted green fill, iOS green label */
        success:
          "bg-[rgba(48,209,88,0.16)] text-[#30D158] hover:bg-[rgba(48,209,88,0.26)] focus-visible:ring-4 focus-visible:ring-[#30D158]/35",
        /* Warning — tinted orange fill, iOS orange label */
        warning:
          "bg-[rgba(255,159,10,0.16)] text-[#FF9F0A] hover:bg-[rgba(255,159,10,0.26)] focus-visible:ring-4 focus-visible:ring-[#FF9F0A]/35",
        /* Secondary — translucent gray fill, white label */
        secondary:
          "bg-[rgba(120,120,128,0.24)] text-white hover:bg-[rgba(120,120,128,0.34)] focus-visible:ring-4 focus-visible:ring-[rgba(120,120,128,0.4)]",
        /* Outline — hairline + subtle fill */
        outline:
          "border border-white/10 bg-white/[0.05] text-white hover:bg-white/[0.09] focus-visible:ring-4 focus-visible:ring-[#0A84FF]/35",
        /* Ghost — iOS "plain" button: blue label, fills on hover */
        ghost:
          "bg-transparent text-[#0A84FF] hover:bg-[rgba(120,120,128,0.22)] focus-visible:ring-4 focus-visible:ring-[#0A84FF]/35",
        /* Link */
        link:
          "text-[#0A84FF] underline-offset-4 hover:underline focus-visible:ring-4 focus-visible:ring-[#0A84FF]/35",
      },
      size: {
        default: "h-10 px-4",
        sm: "h-9 rounded-[10px] px-3 text-[13px]",
        lg: "h-11 rounded-[13px] px-6 text-[15px]",
        icon: "h-10 w-10 p-0",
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
