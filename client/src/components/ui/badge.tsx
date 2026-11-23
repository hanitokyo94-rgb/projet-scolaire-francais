import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/**
 * iOS Badge — tinted pill fills with iOS system label colors
 */
const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold leading-none transition-colors duration-200 [&_svg]:size-3 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-[rgba(249,115,22,0.18)] text-[#FB923C]",
        secondary: "bg-[rgba(120,120,128,0.24)] text-white/90",
        destructive: "bg-[rgba(255,69,58,0.18)] text-[#FF6961]",
        success: "bg-[rgba(48,209,88,0.18)] text-[#30D158]",
        warning: "bg-[rgba(255,159,10,0.18)] text-[#FF9F0A]",
        outline: "border border-white/15 bg-transparent text-white/80",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
