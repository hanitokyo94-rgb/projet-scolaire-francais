import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/**
 * Texture Button v5 — the SAME monochrome system as `Button`.
 *
 * Primary is the inverted monochrome fill (near-black on light / near-white
 * on dark) exactly like the reference sheet — no orange on primary actions.
 * The export keeps its name (and the legacy `muted` / `red` / `green`
 * variant aliases) so the 34 files that import it keep compiling.
 */
const textureButtonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] text-[13px] font-semibold leading-none tracking-[-0.01em] transition-[background-color,color,box-shadow,transform,border-color,opacity] duration-150 ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-40 select-none [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        /* Primary — monochrome inverted: near-black on light, near-white on dark */
        default:
          "bg-[hsl(var(--foreground))] text-[hsl(var(--background))] hover:opacity-90 active:opacity-100",
        /* Accent — the one colored CTA when explicitly wanted (indigo, per reference) */
        accent:
          "bg-[#5B4FE9] text-white hover:bg-[#4C41E0] shadow-[0_1px_2px_rgba(0,0,0,0.2)]",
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
        /* Link — neutral, underlines on hover */
        link:
          "bg-transparent text-foreground underline-offset-4 hover:underline focus-visible:ring-0",
        /* Legacy aliases used by older pages — mapped to the new look */
        muted:
          "bg-[hsl(var(--btn-secondary-bg))] text-[hsl(var(--btn-secondary-fg))] hover:bg-[hsl(var(--btn-secondary-bg-hover))]",
        red: "bg-destructive text-destructive-foreground hover:brightness-110 active:brightness-95",
        green:
          "bg-emerald-600 text-white hover:bg-emerald-500 active:bg-emerald-700",
      },
      size: {
        default: "h-10 px-4",
        sm: "h-9 px-3 text-[12.5px]",
        lg: "h-11 px-6 text-sm shadow-[0_1px_2px_rgba(0,0,0,0.16)]",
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
