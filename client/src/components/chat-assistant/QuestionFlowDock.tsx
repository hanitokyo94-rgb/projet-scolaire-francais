"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ChevronRight, ChevronLeft } from "lucide-react";
import { PenLine } from "@/components/ui/glass-icons";
import type { QuestionFlowStepDefinition } from "../tool-ui/question-flow/schema";

export interface QuestionFlowDockProps {
  id?: string;
  title?: string;
  description?: string;
  options?: Array<{
    id: string;
    label: string;
    description?: string;
  }>;
  steps?: QuestionFlowStepDefinition[];
  onSelect: (answer: string, allAnswers?: Record<string, string>) => void;
  onDismiss: () => void;
}

export function QuestionFlowDock({
  title: initialTitle,
  description: initialDescription,
  options: initialOptions,
  steps,
  onSelect,
  onDismiss,
}: QuestionFlowDockProps) {
  // Support both single question or multi-step question flow
  const normalizedSteps: QuestionFlowStepDefinition[] = steps && steps.length > 0
    ? steps
    : [
        {
          id: "step-1",
          title: initialTitle || "Please choose an option",
          description: initialDescription,
          options: (initialOptions || []).map((o) => ({
            id: o.id,
            label: o.label,
            description: o.description,
          })),
        },
      ];

  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [customText, setCustomText] = useState("");
  const [isEditingCustom, setIsEditingCustom] = useState(false);
  const customInputRef = useRef<HTMLInputElement>(null);

  const currentStep = normalizedSteps[currentStepIdx] || normalizedSteps[0];
  const options = currentStep?.options || [];
  const isLastStep = currentStepIdx === normalizedSteps.length - 1;

  const isArabic =
    typeof window !== "undefined" && localStorage.getItem("ui-lang") === "ar";

  // Reset selected index on step change
  useEffect(() => {
    setSelectedIndex(0);
    setCustomText("");
    setIsEditingCustom(false);
  }, [currentStepIdx]);

  const handlePickOption = useCallback(
    (label: string) => {
      const stepId = currentStep.id;
      const nextAnswers = { ...answers, [stepId]: label };
      setAnswers(nextAnswers);

      if (isLastStep) {
        onSelect(label, nextAnswers);
      } else {
        setCurrentStepIdx((idx) => idx + 1);
      }
    },
    [currentStep.id, answers, isLastStep, onSelect]
  );

  // Keyboard navigation: 1-9 to pick option, ArrowUp/Down, Enter
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditingCustom) return;

      if (e.key === "Escape") {
        e.preventDefault();
        onDismiss();
        return;
      }

      const num = parseInt(e.key, 10);
      if (!isNaN(num) && num >= 1 && num <= options.length) {
        e.preventDefault();
        handlePickOption(options[num - 1].label);
        return;
      }

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % options.length);
        return;
      }

      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + options.length) % options.length);
        return;
      }

      if (e.key === "Enter" && options[selectedIndex]) {
        e.preventDefault();
        handlePickOption(options[selectedIndex].label);
        return;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [options, selectedIndex, handlePickOption, isEditingCustom, onDismiss]);

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (customText.trim()) {
      handlePickOption(customText.trim());
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="mx-3 mb-2 rounded-2xl border border-card-border/50 bg-card shadow-2xl overflow-hidden text-foreground z-20"
      dir={isArabic ? "rtl" : "ltr"}
    >
      {/* ── Header ── */}
      <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
        <div className="min-w-0 pr-2">
          <h3 className="text-sm font-semibold text-foreground tracking-wide truncate">
            {currentStep.title}
          </h3>
          {currentStep.description && (
            <p className="text-xs text-muted-foreground mt-0.5 truncate">
              {currentStep.description}
            </p>
          )}
        </div>
        <button
          onClick={onDismiss}
          className="p-1 rounded-[10px] text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors shrink-0"
          title={isArabic ? "إغلاق" : "Close"}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* ── Multi-step Progress dots ── */}
      {normalizedSteps.length > 1 && (
        <div className="flex items-center gap-1 px-4 pb-2">
          {normalizedSteps.map((_, i) => (
            <div
              key={i}
              className={`h-1 rounded-full transition-all duration-300 ${
                i === currentStepIdx
                  ? "w-6 bg-primary"
                  : i < currentStepIdx
                  ? "w-2 bg-primary/50"
                  : "w-2 bg-muted"
              }`}
            />
          ))}
        </div>
      )}

      {/* ── Options List ── */}
      <div className="px-3 pb-2 space-y-1.5 max-h-60 overflow-y-auto">
        {options.map((opt, idx) => {
          const isSelected = selectedIndex === idx;
          return (
            <button
              key={opt.id || idx}
              onClick={() => handlePickOption(opt.label)}
              onMouseEnter={() => setSelectedIndex(idx)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-[10px] border text-left transition-all ${
                isSelected
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-card-border/40 bg-muted/20 hover:bg-muted/50 hover:border-card-border text-foreground"
              }`}
            >
              {/* Number Pill */}
              <span
                className={`w-5 h-5 rounded-md flex items-center justify-center text-xs font-medium font-mono shrink-0 transition-colors ${
                  isSelected
                    ? "bg-primary text-primary-foreground font-semibold"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {idx + 1}
              </span>

              {/* Label & Description */}
              <div className="flex-1 min-w-0">
                <div className="text-xs font-medium leading-relaxed truncate">
                  {opt.label}
                </div>
                {opt.description && (
                  <div className="text-[11px] text-muted-foreground leading-tight truncate">
                    {opt.description}
                  </div>
                )}
              </div>
            </button>
          );
        })}

        {/* ── Custom Write-in / Something else ── */}
        <div className="pt-1">
          {isEditingCustom ? (
            <form onSubmit={handleCustomSubmit} className="flex items-center gap-2 px-1">
              <input
                ref={customInputRef}
                type="text"
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder={isArabic ? "اكتب إجابتك هنا..." : "Type your answer here..."}
                autoFocus
                className="flex-1 px-3 py-1.5 rounded-xl bg-muted/40 border border-primary text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!customText.trim()}
                className="px-3 py-1.5 rounded-[10px] bg-primary text-primary-foreground text-xs font-medium hover:opacity-80 disabled:opacity-40 transition-colors"
              >
                {isArabic ? "إرسال" : "Submit"}
              </button>
            </form>
          ) : (
            <div className="flex items-center justify-between px-2 py-1.5 text-xs text-muted-foreground">
              <button
                onClick={() => {
                  setIsEditingCustom(true);
                  setTimeout(() => customInputRef.current?.focus(), 50);
                }}
                className="flex items-center gap-2 hover:text-foreground transition-colors cursor-pointer"
              >
                <PenLine className="w-3.5 h-3.5" />
                <span>{isArabic ? "شيء آخر..." : "Something else"}</span>
              </button>

              <button
                onClick={onDismiss}
                className="px-2.5 py-1 rounded-[10px] bg-muted/40 hover:bg-muted/70 hover:text-foreground transition-colors text-[11px]"
              >
                {isArabic ? "تخطي" : "Skip"}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Footer Navigation Hints ── */}
      <div className="px-4 py-2 bg-muted/30 border-t border-card-border/30 flex items-center justify-between text-[11px] text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <span>↑ ↓ {isArabic ? "للتنقل" : "to navigate"}</span>
          <span>·</span>
          <span>Enter {isArabic ? "للاختيار" : "to select"}</span>
          <span>·</span>
          <span>{isArabic ? "أو اكتب بالأسفل" : "or type below"}</span>
        </div>

        {currentStepIdx > 0 && (
          <button
            onClick={() => setCurrentStepIdx((idx) => idx - 1)}
            className="hover:text-white flex items-center gap-1 transition-colors"
          >
            {isArabic ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
            <span>{isArabic ? "السابق" : "Back"}</span>
          </button>
        )}
      </div>
    </motion.div>
  );
}

export default QuestionFlowDock;
