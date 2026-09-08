"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { Brain, HelpCircle } from "@/components/ui/glass-icons";
import type { StepEvent } from "./chat-types";
import { STEP_ICONS } from "./chat-utils";
import {
  ChainOfThought as BaseChainOfThought,
  ChainOfThoughtHeader,
  ChainOfThoughtContent,
  ChainOfThoughtStep,
  ChainOfThoughtSearchResults,
  ChainOfThoughtSearchResult,
  ChainOfThoughtImage,
  type StepStatus,
} from "@/components/ai-elements/chain-of-thought";

// Re-export all underlying ai-elements components
export {
  ChainOfThoughtHeader,
  ChainOfThoughtContent,
  ChainOfThoughtStep,
  ChainOfThoughtSearchResults,
  ChainOfThoughtSearchResult,
  ChainOfThoughtImage,
};

export interface ChainOfThoughtProps {
  steps?: StepEvent[];
  isThinking?: boolean;
  thinkingLabel?: string;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: React.ReactNode;
  className?: string;
}

/**
 * Universal ChainOfThought component:
 * - Can be used composably with <ChainOfThoughtHeader />, <ChainOfThoughtStep />, etc.
 * - Or as a drop-in panel by passing `steps={msg.steps}` and `isThinking={...}`.
 */
export function ChainOfThought({
  steps,
  isThinking = false,
  thinkingLabel,
  defaultOpen,
  open: controlledOpen,
  onOpenChange,
  children,
  className,
}: ChainOfThoughtProps) {
  // If children are passed, use composable mode
  if (children) {
    return (
      <BaseChainOfThought
        open={controlledOpen}
        defaultOpen={defaultOpen}
        onOpenChange={onOpenChange}
        className={className}
      >
        {children}
      </BaseChainOfThought>
    );
  }

  // Otherwise, render structured steps mode for chat
  const stepList = steps || [];
  const hasRunning = stepList.some((s) => s.status === "running");
  const [internalOpen, setInternalOpen] = useState(defaultOpen ?? (hasRunning || isThinking));

  useEffect(() => {
    if (hasRunning || isThinking) {
      setInternalOpen(true);
    }
  }, [hasRunning, isThinking]);

  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : internalOpen;

  const handleOpenChange = (nextOpen: boolean) => {
    if (!isControlled) setInternalOpen(nextOpen);
    onOpenChange?.(nextOpen);
  };

  const doneCount = stepList.filter((s) => s.status === "done").length;
  const total = stepList.length;

  const isArabic =
    typeof window !== "undefined" && localStorage.getItem("ui-lang") === "ar";

  const defaultThinkingText = isArabic ? "جاري التفكير والتنفيذ..." : "Thinking...";
  const currentThinkingLabel = thinkingLabel || defaultThinkingText;

  const headerTitle = isArabic
    ? `سلسلة التفكير (${doneCount}/${total})`
    : `Chain of Thought (${doneCount}/${total})`;

  return (
    <BaseChainOfThought
      open={isOpen}
      onOpenChange={handleOpenChange}
      className={className || "mb-3 border-card-border/60 bg-card/50"}
    >
      <ChainOfThoughtHeader
        icon={Brain}
        className="text-[11px] py-2 px-3 hover:bg-white/[0.04]"
      >
        <div className="flex items-center justify-between w-full pr-2">
          <span className="font-medium text-muted-foreground">
            {isThinking && stepList.length === 0 ? currentThinkingLabel : headerTitle}
          </span>
          {total > 0 && (
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-primary/10 text-primary font-mono ml-2">
              {doneCount}/{total}
            </span>
          )}
        </div>
      </ChainOfThoughtHeader>

      <ChainOfThoughtContent className="px-3 pb-3 pt-1 space-y-2">
        {/* Thinking row if active and no steps yet */}
        {isThinking && stepList.length === 0 && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground italic py-1">
            <ThinkingDots />
            <span>{currentThinkingLabel}</span>
          </div>
        )}

        {/* Render each step */}
        {stepList.map((step, idx) => {
          const Icon = STEP_ICONS[step.fn] || HelpCircle;
          let status: StepStatus = "complete";
          if (step.status === "running") status = "active";
          else if (step.status === "pending") status = "pending";

          return (
            <ChainOfThoughtStep
              key={`${step.fn}-${idx}`}
              icon={Icon}
              label={step.label}
              description={step.status === "error" ? step.error : undefined}
              status={status}
              isLast={idx === stepList.length - 1 && !isThinking}
            />
          );
        })}

        {/* Trailing thinking pulse if still running after some steps */}
        {isThinking && stepList.length > 0 && (
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground italic pt-1 pl-1">
            <Loader2 className="w-3 h-3 animate-spin text-primary shrink-0" />
            <span>{currentThinkingLabel}</span>
          </div>
        )}
      </ChainOfThoughtContent>
    </BaseChainOfThought>
  );
}

/* ─── Animated Thinking Dots ───────────────────────── */
export function ThinkingDots() {
  return (
    <span className="inline-flex items-center gap-[3px]">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="w-[4px] h-[4px] rounded-full bg-primary"
          animate={{ opacity: [0.2, 0.9, 0.2], scale: [0.8, 1.15, 0.8] }}
          transition={{
            duration: 1.1,
            repeat: Infinity,
            delay: i * 0.2,
            ease: "easeInOut",
          }}
        />
      ))}
    </span>
  );
}

export default ChainOfThought;
