import * as React from "react"
import * as SwitchPrimitives from "@radix-ui/react-switch"

import { cn } from "@/lib/utils"

/**
 * Switch — monochrome neutral (dark-mode iOS proportions, zero color).
 * - track 51×31px · knob 27px · spring cubic-bezier(0.32,0.72,0,1)
 * - ON: near-white track + near-black knob (flips in light theme)
 * - OFF: neutral gray · dir=ltr (physical slide, RTL-safe)
 * Matches the flat neutral control language of the dashboard — no green,
 * no orange, no glow.
 */
const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitives.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitives.Root
    dir="ltr"
    className={cn(
      "peer inline-flex h-[31px] w-[51px] shrink-0 cursor-pointer items-center rounded-full border-0 p-0 transition-colors duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-40 data-[state=checked]:bg-[hsl(var(--foreground))] data-[state=unchecked]:bg-[rgba(120,120,128,0.32)]",
      className
    )}
    {...props}
    ref={ref}
  >
    <SwitchPrimitives.Thumb
      className={cn(
        "pointer-events-none block h-[27px] w-[27px] translate-x-[2px] rounded-full bg-[hsl(var(--background))] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] data-[state=checked]:translate-x-[22px]"
      )}
    />
  </SwitchPrimitives.Root>
))
Switch.displayName = SwitchPrimitives.Root.displayName

export { Switch }
