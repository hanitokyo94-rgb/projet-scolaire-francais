import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Send, X, Sparkles, Mic, Paperclip } from "lucide-react";

interface AIInputProps {
  onSubmit?: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function AIInput({ 
  onSubmit, 
  placeholder = "Ask AI anything...",
  className = "" 
}: AIInputProps) {
  const [value, setValue] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = () => {
    if (value.trim() && onSubmit) {
      onSubmit(value.trim());
      setValue("");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFocus = () => {
    setIsFocused(true);
    setIsExpanded(true);
  };

  const handleBlur = () => {
    setIsFocused(false);
    if (!value) {
      setIsExpanded(false);
    }
  };

  return (
    <div className={`relative ${className}`}>
      {/* Expanded Input */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="absolute bottom-full left-0 right-0 mb-2 bg-card rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.15)] border border-card-border/30 overflow-hidden"
          >
            <div className="flex items-end gap-2 p-3">
              <div className="flex-1 min-w-0">
                <textarea
                  ref={inputRef}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  onFocus={handleFocus}
                  onBlur={handleBlur}
                  onKeyDown={handleKeyDown}
                  placeholder={placeholder}
                  rows={1}
                  className="w-full bg-transparent text-sm text-foreground placeholder-muted-foreground resize-none outline-none min-h-[24px] max-h-[120px]"
                  style={{ lineHeight: "1.5" }}
                />
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  className="p-2 rounded-xl hover:bg-muted/50 transition-colors text-muted-foreground hover:text-foreground"
                  title="Attach file"
                >
                  <Paperclip className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  className="p-2 rounded-xl hover:bg-muted/50 transition-colors text-muted-foreground hover:text-foreground"
                  title="Voice input"
                >
                  <Mic className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={!value.trim()}
                  className="p-2 rounded-xl bg-gradient-to-r from-[#E8380D] to-[#c0300a] text-white disabled:opacity-40 disabled:cursor-not-allowed hover:shadow-[0_4px_12px_rgba(232,56,13,0.3)] transition-all"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="px-3 pb-2 flex items-center gap-2 text-[10px] text-muted-foreground">
              <Sparkles className="w-3 h-3 text-orange-500" />
              <span>Press Enter to send, Shift+Enter for new line</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Collapsed Input Bar */}
      <motion.div
        layout
        className={`flex items-center gap-2 px-4 py-3 rounded-2xl border transition-all duration-200 ${
          isFocused 
            ? "bg-card border-orange-500/30 shadow-[0_0_0_3px_rgba(232,56,13,0.1)]" 
            : "bg-card/80 border-card-border/30 hover:border-card-border/50 hover:bg-card"
        }`}
        onClick={() => {
          setIsExpanded(true);
          setTimeout(() => inputRef.current?.focus(), 100);
        }}
      >
        <Sparkles className="w-4 h-4 text-orange-500 shrink-0" />
        <span className="flex-1 text-sm text-muted-foreground truncate">
          {placeholder}
        </span>
        {isExpanded && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsExpanded(false);
              setValue("");
            }}
            className="p-1 rounded-lg hover:bg-muted/50 transition-colors text-muted-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </motion.div>
    </div>
  );
}
