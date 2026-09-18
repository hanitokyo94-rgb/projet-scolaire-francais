"use client";

import React, { createContext, useContext, useState, useEffect, useRef } from "react";
import * as CollapsiblePrimitive from "@radix-ui/react-collapsible";
import { ChevronDown, LucideIcon } from "lucide-react";
import { Brain } from "@/components/ui/glass-icons";
import { cn } from "@/lib/utils";

/* ─── Context ────────────────────────────────────────── */
interface ReasoningContextValue {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}

const ReasoningContext = createContext<ReasoningContextValue>({
  isOpen: false,
  setIsOpen: () => {},
});

export const useReasoning = () => useContext(ReasoningContext);

/* ─── Root ────────────────────────────────────────────── */
export interface ReasoningProps
  extends React.ComponentPropsWithoutRef<typeof CollapsiblePrimitive.Root> {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  isStreaming?: boolean;
  /** Seconds this reasoning step took (rendered in the trigger when idle). */
  duration?: number;
  className?: string;
  children?: React.ReactNode;
}

export function Reasoning({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  isStreaming = false,
  duration,
  className,
  children,
  ...props
}: ReasoningProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;
  // Auto-open while streaming (uncontrolled only) — mirrors the AI Elements
  // behaviour where the panel reveals itself as the model thinks.
  const hasAutoOpened = useRef(false);
  useEffect(() => {
    if (isStreaming && !isControlled && !hasAutoOpened.current) {
      hasAutoOpened.current = true;
      setUncontrolledOpen(true);
    }
    if (!isStreaming) hasAutoOpened.current = false;
  }, [isStreaming, isControlled]);

  const handleOpenChange = (newOpen: boolean) => {
    if (!isControlled) setUncontrolledOpen(newOpen);
    onOpenChange?.(newOpen);
  };

  return (
    <ReasoningContext.Provider value={{ isOpen, setIsOpen: handleOpenChange }}>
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
    </ReasoningContext.Provider>
  );
}

/* ─── Trigger ─────────────────────────────────────────── */
export interface ReasoningTriggerProps
  extends React.ComponentPropsWithoutRef<typeof CollapsiblePrimitive.CollapsibleTrigger> {
  title?: string;
  thinkingTitle?: string;
  icon?: LucideIcon;
  /** Seconds this reasoning step took (rendered next to the title when idle). */
  duration?: number;
  className?: string;
}

export function ReasoningTrigger({
  title = "Thinking",
  thinkingTitle = "Thinking...",
  icon: Icon = Brain,
  duration,
  className,
  ...props
}: ReasoningTriggerProps) {
  const { isOpen } = useReasoning();

  return (
    <CollapsiblePrimitive.CollapsibleTrigger
      className={cn(
        "flex w-full items-center gap-2.5 px-3.5 py-2.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-all select-none hover:bg-white/[0.02]",
        className
      )}
      {...props}
    >
      <Icon className="w-4 h-4 text-primary shrink-0" />
      <span className="flex-1 text-left truncate">
        {title}
        {typeof duration === "number" && !isOpen ? (
          <span className="text-muted-foreground/60 ms-1.5 tabular-nums">
            {duration}s
          </span>
        ) : null}
      </span>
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
export interface ReasoningContentProps
  extends React.ComponentPropsWithoutRef<typeof CollapsiblePrimitive.CollapsibleContent> {
  className?: string;
  children?: React.ReactNode;
}

export function ReasoningContent({
  className,
  children,
  ...props
}: ReasoningContentProps) {
  return (
    <CollapsiblePrimitive.CollapsibleContent
      className={cn(
        "px-3.5 pb-3.5 pt-0.5 text-[11px] leading-relaxed text-muted-foreground data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-top-2 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-2 text-popover-foreground outline-none",
        className
      )}
      {...props}
    >
      {children}
    </CollapsiblePrimitive.CollapsibleContent>
  );
}
