import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/**
 * Texture Button — iOS Button System v2 + fabric grain.
 *
 * Drop-in replacement for `Button` (@/components/ui/button): same props,
 * same variants/sizes (plus legacy aliases muted/red/green), same asChild
 * behavior — but every filled surface carries a woven dot-grain texture,
 * a polished top hairline and a spring press, so buttons feel physical
 * instead of flat.
 *
 * Color tuning: the palette mirrors the iOS dark-mode system used across
 * the dashboard (#F97316 primary, tinted fills 16%, iOS label colors).
 * The grain is pure CSS (radial-gradient dots) — no images, no JS.
 */
const textureButtonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[12px] text-[14px] font-semibold leading-none tracking-[-0.1px] transition-[background-color,color,box-shadow,transform,opacity,background-image] duration-200 ease-out active:scale-[0.96] active:opacity-75 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40 select-none [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        /* Primary — DROX orange solid + grain + glossy hairline (black label for contrast) */
        default:
          "bg-[#F97316] text-[#221000] bg-[radial-gradient(rgba(255,255,255,0.28)_1px,transparent_1.15px)] bg-[length:5px_5px] shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_1px_2px_rgba(0,0,0,0.25)] hover:bg-[#FB8B3C] hover:bg-[radial-gradient(rgba(255,255,255,0.36)_1px,transparent_1.15px)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_2px_8px_rgba(249,115,22,0.4)] focus-visible:ring-4 focus-visible:ring-[#F97316]/40",
        /* Danger — tinted red fill, iOS red label */
        destructive:
          "bg-[rgba(255,69,58,0.16)] text-[#FF453A] bg-[radial-gradient(rgba(255,255,255,0.17)_1px,transparent_1.15px)] bg-[length:5px_5px] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] hover:bg-[rgba(255,69,58,0.26)] hover:bg-[radial-gradient(rgba(255,255,255,0.25)_1px,transparent_1.15px)] focus-visible:ring-4 focus-visible:ring-[#FF453A]/35",
        /* Success — tinted green fill, iOS green label */
        success:
          "bg-[rgba(48,209,88,0.16)] text-[#30D158] bg-[radial-gradient(rgba(255,255,255,0.17)_1px,transparent_1.15px)] bg-[length:5px_5px] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] hover:bg-[rgba(48,209,88,0.26)] hover:bg-[radial-gradient(rgba(255,255,255,0.25)_1px,transparent_1.15px)] focus-visible:ring-4 focus-visible:ring-[#30D158]/35",
        /* Warning — tinted orange fill, iOS orange label */
        warning:
          "bg-[rgba(255,159,10,0.16)] text-[#FF9F0A] bg-[radial-gradient(rgba(255,255,255,0.17)_1px,transparent_1.15px)] bg-[length:5px_5px] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] hover:bg-[rgba(255,159,10,0.26)] hover:bg-[radial-gradient(rgba(255,255,255,0.25)_1px,transparent_1.15px)] focus-visible:ring-4 focus-visible:ring-[#FF9F0A]/35",
        /* Secondary — translucent gray fill, white label (alias: muted) */
        secondary:
          "bg-[rgba(120,120,128,0.24)] text-white bg-[radial-gradient(rgba(255,255,255,0.17)_1px,transparent_1.15px)] bg-[length:5px_5px] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] hover:bg-[rgba(120,120,128,0.34)] hover:bg-[radial-gradient(rgba(255,255,255,0.25)_1px,transparent_1.15px)] focus-visible:ring-4 focus-visible:ring-[rgba(120,120,128,0.4)]",
        /* Outline — hairline + subtle fill; grain appears on hover */
        outline:
          "border border-white/10 bg-white/[0.05] text-white hover:bg-white/[0.09] hover:bg-[radial-gradient(rgba(255,255,255,0.20)_1px,transparent_1.15px)] hover:bg-[length:5px_5px] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] focus-visible:ring-4 focus-visible:ring-[#F97316]/35",
        /* Ghost — iOS "plain" button: blue label, fill + grain on hover */
        ghost:
          "bg-transparent text-[#FB923C] hover:bg-[rgba(120,120,128,0.22)] hover:bg-[radial-gradient(rgba(255,255,255,0.20)_1px,transparent_1.15px)] hover:bg-[length:5px_5px] focus-visible:ring-4 focus-visible:ring-[#F97316]/35",
        /* Link */
        link:
          "bg-transparent text-[#FB923C] underline-offset-4 hover:underline focus-visible:ring-4 focus-visible:ring-[#F97316]/35",
        /* Legacy aliases used by older pages — same look, keeps old props valid */
        muted:
          "bg-[rgba(120,120,128,0.24)] text-white bg-[radial-gradient(rgba(255,255,255,0.17)_1px,transparent_1.15px)] bg-[length:5px_5px] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] hover:bg-[rgba(120,120,128,0.34)] hover:bg-[radial-gradient(rgba(255,255,255,0.25)_1px,transparent_1.15px)] focus-visible:ring-4 focus-visible:ring-[rgba(120,120,128,0.4)]",
        red:
          "bg-[rgba(255,69,58,0.16)] text-[#FF453A] bg-[radial-gradient(rgba(255,255,255,0.17)_1px,transparent_1.15px)] bg-[length:5px_5px] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] hover:bg-[rgba(255,69,58,0.26)] hover:bg-[radial-gradient(rgba(255,255,255,0.25)_1px,transparent_1.15px)] focus-visible:ring-4 focus-visible:ring-[#FF453A]/35",
        green:
          "bg-[rgba(48,209,88,0.16)] text-[#30D158] bg-[radial-gradient(rgba(255,255,255,0.17)_1px,transparent_1.15px)] bg-[length:5px_5px] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] hover:bg-[rgba(48,209,88,0.26)] hover:bg-[radial-gradient(rgba(255,255,255,0.25)_1px,transparent_1.15px)] focus-visible:ring-4 focus-visible:ring-[#30D158]/35",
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

export interface TextureButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof textureButtonVariants> {
  asChild?: boolean
}

const TextureButton = React.forwardRef<HTMLButtonElement, TextureButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(textureButtonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
TextureButton.displayName = "TextureButton"

/* Drop-in compatibility alias — lets existing `ButtonProps` imports keep working */
export type ButtonProps = TextureButtonProps

export { TextureButton, textureButtonVariants }
