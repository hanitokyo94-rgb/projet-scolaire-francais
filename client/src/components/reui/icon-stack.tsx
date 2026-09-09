// icon-stack.tsx — reui "IconStack" isometric illustration (registry item
// @reui/icon-stack, as requested via `shadcn add @reui/c-icon-stack-1/3`).
// Adapted for Tailwind v3: the v4-only `**:data-[slot=...]:fill-background`
// descendant rule and dynamic skew utilities are replaced with an explicit
// `fill` prop + inline transforms, so the artwork renders identically.
//
// Usage:
//   <IconStack className="h-[88px] w-[78px]">
//     <Ticket className="h-5 w-5" />   // any glyph — glass or lucide
//   </IconStack>
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

type IconStackProps = React.ComponentProps<"div"> & {
  /**
   * Fill painted on every isometric plate. Should match the surface the
   * stack sits on so the top plate occludes the lower ones. Defaults to the
   * page background token; pass the toast/banner color when mounted on glass.
   */
  fill?: string;
};

function IconStackLayer({
  active = false,
  opacity,
  x = 0,
  y = 0,
  fill,
}: {
  active?: boolean;
  opacity: string;
  x?: number;
  y?: number;
  fill: string;
}) {
  return (
    <g opacity={opacity} transform={`translate(${x} ${y})`}>
      <path
        data-slot="icon-stack-layer"
        d="M42.2538 2.046C41.4408 1.6325 40.3965 1.6677 39.2612 2.2424L7.9616 18.1934C5.3895 19.5039 3.301 23.1064 3.301 26.2322V64.3226C3.301 66.0677 3.9458 67.2943 4.962 67.8199L1.8363 66.229C0.8201 65.7104 0.1753 64.4771 0.1753 62.732V24.6412C0.1753 21.5085 2.2638 17.913 4.8359 16.6024L36.1355 0.6515C37.2778 0.0698 38.322 0.0416 39.128 0.4551L42.2538 2.046Z"
        fill={fill}
        stroke="currentColor"
        strokeOpacity={active ? "0.5" : "0.35"}
        strokeWidth="0.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        data-slot="icon-stack-layer"
        d="M42.2545 2.0456C43.2707 2.5643 43.9155 3.7979 43.9155 5.543V43.6337C43.9155 46.7665 41.827 50.3616 39.2549 51.6722L7.9554 67.6235C6.813 68.2052 5.7687 68.2331 4.9628 67.8196C3.9465 67.301 3.3018 66.0673 3.3018 64.3222V26.2318C3.3018 23.0991 5.3903 19.5036 7.9624 18.193L39.2619 2.2421C40.4043 1.6604 41.4486 1.6321 42.2545 2.0456Z"
        fill={fill}
        stroke="currentColor"
        strokeOpacity={active ? "0.5" : "0.35"}
        strokeWidth="0.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

function IconStack({ className, children, style, fill = "hsl(var(--background))", ...props }: IconStackProps) {
  return (
    <div
      data-slot="icon-stack"
      className={cn(
        "relative h-20 w-[72px] shrink-0 text-foreground",
        className,
      )}
      style={
        {
          "--icon-stack-content-x": "71%",
          "--icon-stack-content-y": "58%",
          ...style,
        } as CSSProperties
      }
      {...props}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 72 81"
        fill="none"
        className="h-full w-full overflow-visible"
      >
        <ellipse
          cx="36"
          cy="76"
          rx="30"
          ry="7"
          fill="currentColor"
          fillOpacity="0.08"
          className="blur-[4px]"
        />

        <IconStackLayer opacity="0.4" fill={fill} />
        <IconStackLayer opacity="0.6" x={13.65} y={6.04} fill={fill} />
        <IconStackLayer opacity="0.8" x={27.32} y={12.08} active fill={fill} />
      </svg>

      {children ? (
        <div
          data-slot="icon-stack-content"
          className="pointer-events-none absolute flex items-center justify-center"
          style={{
            top: "var(--icon-stack-content-y)",
            left: "var(--icon-stack-content-x)",
            // reui isometric mount: the glyph lies flat on the top plate.
            transform:
              "translate(-50%, -50%) scaleX(0.9) skewY(-26deg)",
          }}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

export { IconStack, type IconStackProps };
