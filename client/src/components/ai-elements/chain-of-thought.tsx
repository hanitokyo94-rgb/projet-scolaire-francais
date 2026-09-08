"use client";

import React, { createContext, useContext, useState } from "react";
import * as CollapsiblePrimitive from "@radix-ui/react-collapsible";
import { ChevronDown, Check, Loader2, CircleDot, LucideIcon } from "lucide-react";
import { Brain } from "@/components/ui/glass-icons";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

/* ─── Context ────────────────────────────────────────── */
interface ChainOfThoughtContextValue {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}

const ChainOfThoughtContext = createContext<ChainOfThoughtContextValue>({
  isOpen: false,
  setIsOpen: () => {},
});

export const useChainOfThought = () => useContext(ChainOfThoughtContext);

/* ─── Root Component ──────────────────────────────────── */
export interface ChainOfThoughtProps
  extends React.ComponentPropsWithoutRef<typeof CollapsiblePrimitive.Root> {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  children?: React.ReactNode;
}

export function ChainOfThought({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  className,
  children,
  ...props
}: ChainOfThoughtProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;

  const handleOpenChange = (newOpen: boolean) => {
    if (!isControlled) {
      setUncontrolledOpen(newOpen);
    }
    onOpenChange?.(newOpen);
  };

  return (
    <ChainOfThoughtContext.Provider value={{ isOpen, setIsOpen: handleOpenChange }}>
      <CollapsiblePrimitive.Root
        open={isOpen}
        onOpenChange={handleOpenChange}
        className={cn(
          "w-full rounded-xl border border-border/60 bg-card/60 backdrop-blur-sm transition-colors overflow-hidden",
          className
        )}
        {...props}
      >
        {children}
      </CollapsiblePrimitive.Root>
    </ChainOfThoughtContext.Provider>
  );
}

/* ─── Header ──────────────────────────────────────────── */
export interface ChainOfThoughtHeaderProps
  extends React.ComponentPropsWithoutRef<typeof CollapsiblePrimitive.CollapsibleTrigger> {
  icon?: LucideIcon;
  children?: React.ReactNode;
  className?: string;
}

export function ChainOfThoughtHeader({
  icon: Icon = Brain,
  children = "Chain of Thought",
  className,
  ...props
}: ChainOfThoughtHeaderProps) {
  const { isOpen } = useChainOfThought();

  return (
    <CollapsiblePrimitive.CollapsibleTrigger
      className={cn(
        "flex w-full items-center gap-2.5 px-3.5 py-2.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-all select-none hover:bg-white/[0.02]",
        className
      )}
      {...props}
    >
      <Icon className="w-4 h-4 text-primary shrink-0 transition-transform duration-200" />
      <span className="flex-1 text-left truncate">{children}</span>
      <ChevronDown
        className={cn(
          "w-3.5 h-3.5 shrink-0 text-muted-foreground/70 transition-transform duration-200",
          isOpen && "rotate-180"
        )}
      />
    </CollapsiblePrimitive.CollapsibleTrigger>
  );
}

/* ─── Content ─────────────────────────────────────────── */
export interface ChainOfThoughtContentProps
  extends React.ComponentPropsWithoutRef<typeof CollapsiblePrimitive.CollapsibleContent> {
  className?: string;
  children?: React.ReactNode;
}

export function ChainOfThoughtContent({
  className,
  children,
  ...props
}: ChainOfThoughtContentProps) {
  return (
    <CollapsiblePrimitive.CollapsibleContent
      className={cn(
        "px-3.5 pb-3.5 pt-1 space-y-3 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-top-2 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-2 text-popover-foreground outline-none",
        className
      )}
      {...props}
    >
      {children}
    </CollapsiblePrimitive.CollapsibleContent>
  );
}

/* ─── Step ────────────────────────────────────────────── */
export type StepStatus = "complete" | "active" | "pending";

export interface ChainOfThoughtStepProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: LucideIcon;
  label?: string;
  description?: string;
  status?: StepStatus;
  isLast?: boolean;
  children?: React.ReactNode;
  className?: string;
}

export function ChainOfThoughtStep({
  icon: Icon = CircleDot,
  label,
  description,
  status = "complete",
  isLast = false,
  children,
  className,
  ...props
}: ChainOfThoughtStepProps) {
  return (
    <div
      className={cn(
        "relative flex gap-3 text-xs text-muted-foreground animate-in fade-in-0 slide-in-from-top-1 duration-200",
        className
      )}
      {...props}
    >
      {/* Icon & Connecting Line Container */}
      <div className="relative flex flex-col items-center shrink-0 mt-0.5">
        <div className="w-4 h-4 flex items-center justify-center">
          {status === "active" ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-primary shrink-0" />
          ) : status === "complete" ? (
            <Icon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          ) : (
            <Icon className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
          )}
        </div>
        {!isLast && (
          <div className="w-px flex-1 bg-border/60 my-1 min-h-[14px]" />
        )}
      </div>

      {/* Step Content */}
      <div className="flex-1 min-w-0 pb-1 space-y-1">
        {label && (
          <div
            className={cn(
              "leading-relaxed break-words font-medium",
              status === "active" && "text-foreground font-semibold",
              status === "complete" && "text-foreground/90",
              status === "pending" && "text-muted-foreground/70"
            )}
          >
            {label}
          </div>
        )}
        {description && (
          <p className="text-[11px] leading-relaxed text-muted-foreground/80 break-words">
            {description}
          </p>
        )}
        {children}
      </div>
    </div>
  );
}

/* ─── Search Results Container ────────────────────────── */
export interface ChainOfThoughtSearchResultsProps
  extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
  children?: React.ReactNode;
}

export function ChainOfThoughtSearchResults({
  className,
  children,
  ...props
}: ChainOfThoughtSearchResultsProps) {
  return (
    <div
      className={cn("flex flex-wrap items-center gap-1.5 pt-1", className)}
      {...props}
    >
      {children}
    </div>
  );
}

/* ─── Single Search Result Badge ──────────────────────── */
export interface ChainOfThoughtSearchResultProps
  extends React.ComponentPropsWithoutRef<typeof Badge> {
  className?: string;
  children?: React.ReactNode;
}

export function ChainOfThoughtSearchResult({
  className,
  children,
  ...props
}: ChainOfThoughtSearchResultProps) {
  return (
    <Badge
      variant="secondary"
      className={cn(
        "inline-flex items-center rounded-full border border-border/50 bg-secondary/80 hover:bg-secondary px-2.5 py-0.5 font-normal text-[11px] text-secondary-foreground transition-colors max-w-full truncate",
        className
      )}
      {...props}
    >
      {children}
    </Badge>
  );
}

/* ─── Image Container ─────────────────────────────────── */
export interface ChainOfThoughtImageProps
  extends React.HTMLAttributes<HTMLDivElement> {
  caption?: string;
  className?: string;
  children?: React.ReactNode;
}

export function ChainOfThoughtImage({
  caption,
  className,
  children,
  ...props
}: ChainOfThoughtImageProps) {
  return (
    <div className={cn("mt-2 space-y-1.5", className)} {...props}>
      <div className="relative flex max-h-[22rem] items-center justify-center overflow-hidden rounded-lg bg-muted/40 border border-border/50 p-2">
        {children}
      </div>
      {caption && (
        <p className="text-[11px] text-muted-foreground italic px-1">
          {caption}
        </p>
      )}
    </div>
  );
}
