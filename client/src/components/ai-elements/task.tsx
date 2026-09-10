"use client";

import React, { createContext, useContext, useState } from "react";
import * as CollapsiblePrimitive from "@radix-ui/react-collapsible";
import { ChevronDown, Check, Loader2, X, FileCode2, ListChecks, LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/* ─── Context ────────────────────────────────────────── */
interface TaskContextValue {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}

const TaskContext = createContext<TaskContextValue>({
  isOpen: false,
  setIsOpen: () => {},
});

export const useTask = () => useContext(TaskContext);

/* ─── Root ────────────────────────────────────────────── */
export interface TaskProps
  extends React.ComponentPropsWithoutRef<typeof CollapsiblePrimitive.Root> {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  children?: React.ReactNode;
}

export function Task({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  className,
  children,
  ...props
}: TaskProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;

  const handleOpenChange = (newOpen: boolean) => {
    if (!isControlled) setUncontrolledOpen(newOpen);
    onOpenChange?.(newOpen);
  };

  return (
    <TaskContext.Provider value={{ isOpen, setIsOpen: handleOpenChange }}>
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
    </TaskContext.Provider>
  );
}

/* ─── Trigger ─────────────────────────────────────────── */
export interface TaskTriggerProps
  extends React.ComponentPropsWithoutRef<typeof CollapsiblePrimitive.CollapsibleTrigger> {
  title?: string;
  /** While active the trigger shows a spinner; when settled a static list icon. */
  active?: boolean;
  className?: string;
}

export function TaskTrigger({
  title = "Working",
  active = false,
  className,
  children,
  ...props
}: TaskTriggerProps) {
  const { isOpen } = useTask();

  return (
    <CollapsiblePrimitive.CollapsibleTrigger
      className={cn(
        "flex w-full items-center gap-2.5 px-3.5 py-2.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-all select-none hover:bg-white/[0.02]",
        className
      )}
      {...props}
    >
      {active ? (
        <Loader2 className="w-4 h-4 text-primary shrink-0 animate-spin" />
      ) : (
        <ListChecks className="w-4 h-4 text-emerald-400 shrink-0" />
      )}
      <span className="flex-1 text-left truncate">{children ?? title}</span>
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
export interface TaskContentProps
  extends React.ComponentPropsWithoutRef<typeof CollapsiblePrimitive.CollapsibleContent> {
  className?: string;
  children?: React.ReactNode;
}

export function TaskContent({
  className,
  children,
  ...props
}: TaskContentProps) {
  return (
    <CollapsiblePrimitive.CollapsibleContent
      className={cn(
        "px-3.5 pb-3.5 pt-0.5 space-y-1 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-top-2 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-2 text-popover-foreground outline-none",
        className
      )}
      {...props}
    >
      {children}
    </CollapsiblePrimitive.CollapsibleContent>
  );
}

/* ─── Item ────────────────────────────────────────────── */
export type TaskItemStatus = "completed" | "pending" | "error";

export interface TaskItemProps extends React.HTMLAttributes<HTMLDivElement> {
  status?: TaskItemStatus;
  children?: React.ReactNode;
  className?: string;
}

export function TaskItem({
  status = "completed",
  children,
  className,
  ...props
}: TaskItemProps) {
  return (
    <div
      className={cn(
        "flex items-start gap-2.5 text-xs text-muted-foreground py-1 animate-in fade-in-0 slide-in-from-top-1 duration-200",
        className
      )}
      {...props}
    >
      <span className="mt-0.5 shrink-0 w-3.5 h-3.5 flex items-center justify-center">
        {status === "completed" ? (
          <Check className="w-3.5 h-3.5 text-emerald-400" />
        ) : status === "error" ? (
          <X className="w-3.5 h-3.5 text-red-400" />
        ) : (
          <Loader2 className="w-3 h-3 animate-spin text-primary" />
        )}
      </span>
      <span className="min-w-0 flex-1 break-words leading-relaxed">{children}</span>
    </div>
  );
}

/* ─── File badge ──────────────────────────────────────── */
export interface TaskItemFileProps extends React.HTMLAttributes<HTMLSpanElement> {
  children?: React.ReactNode;
  className?: string;
}

export function TaskItemFile({
  children,
  className,
  ...props
}: TaskItemFileProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border border-border/50 bg-muted/60 px-1.5 py-0.5 text-[11px] text-foreground/80 font-mono",
        className
      )}
      {...props}
    >
      <FileCode2 className="w-3 h-3 text-muted-foreground" />
      {children}
    </span>
  );
}
