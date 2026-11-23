import * as React from "react"
import * as SwitchPrimitives from "@radix-ui/react-switch"

import { cn } from "@/lib/utils"

/**
 * iOS Switch — Apple HIG · Dark Mode
 * - track 51×31px · knob 27px white with soft shadow
 * - ON: iOS green #30D158 · OFF: gray rgba(120,120,128,.32)
 * - spring: cubic-bezier(0.32,0.72,0,1) · dir=ltr (physical slide, RTL-safe)
 */
const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitives.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitives.Root
    dir="ltr"
    className={cn(
      "peer inline-flex h-[31px] w-[51px] shrink-0 cursor-pointer items-center rounded-full border-0 p-0 transition-colors duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#F97316]/35 disabled:cursor-not-allowed disabled:opacity-40 data-[state=checked]:bg-[#30D158] data-[state=unchecked]:bg-[rgba(120,120,128,0.32)]",
      className
    )}
    {...props}
    ref={ref}
  >
    <SwitchPrimitives.Thumb
      className={cn(
        "pointer-events-none block h-[27px] w-[27px] translate-x-[2px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,0.15),0_1px_1px_rgba(0,0,0,0.16)] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] data-[state=checked]:translate-x-[22px]"
      )}
    />
  </SwitchPrimitives.Root>
))
Switch.displayName = SwitchPrimitives.Root.displayName

export { Switch }
