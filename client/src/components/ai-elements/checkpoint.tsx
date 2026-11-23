"use client";

import * as React from "react";
import { BookmarkIcon } from "@/components/ui/glass-icons";
import { cn } from "@/lib/utils";
import { TextureButton as Button } from "@/components/ui/texture-button";

/* ─── Checkpoint ────────────────────────────────────────
   Marks a point in the conversation where guild settings were
   snapshotted. Renders a subtle separator with a restore trigger,
   VSCode-Copilot-checkpoint style. */

export interface CheckpointProps extends React.HTMLAttributes<HTMLDivElement> {}

export const Checkpoint = ({ className, children, ...props }: CheckpointProps) => (
  <div
    className={cn("flex w-full items-center gap-2 text-muted-foreground py-1.5", className)}
    {...props}
  >
    {children}
    <div className="h-px w-full bg-border/70" />
  </div>
);

export interface CheckpointIconProps extends React.HTMLAttributes<HTMLDivElement> {}

export const CheckpointIcon = ({ children, className, ...props }: CheckpointIconProps) => (
  <div
    className={cn(
      "shrink-0 rounded-full border border-border/70 bg-card/70 p-1.5 [&_svg]:size-3 [&_svg]:text-muted-foreground",
      className
    )}
    {...props}
  >
    {children ?? <BookmarkIcon />}
  </div>
);

export interface CheckpointTriggerProps
  extends React.ComponentPropsWithoutRef<typeof Button> {
  tooltip?: string;
}

export const CheckpointTrigger = ({
  children,
  className,
  tooltip,
  variant = "ghost",
  size = "sm",
  ...props
}: CheckpointTriggerProps) => (
  <Button
    variant={variant}
    size={size}
    title={tooltip}
    aria-label={tooltip}
    className={cn(
      "h-auto gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors",
      className
    )}
    {...props}
  >
    {children}
  </Button>
);
