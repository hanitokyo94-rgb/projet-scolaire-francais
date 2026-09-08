import React, { useState, useRef } from "react";
import { Paperclip, Send, Sparkles } from "@/components/ui/glass-icons";

interface AIInputProps {
  onSubmit?: (value: string) => void;
  placeholder?: string;
  className?: string;
}

// Gemini-style simple AI Input
export function AIInput({ 
  onSubmit, 
  placeholder = "Ask AI anything...",
  className = "" 
}: AIInputProps) {
  const [value, setValue] = useState("");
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

  return (
    <div className={`relative ${className}`}>
      <div className="flex items-center gap-3 bg-[#1F1F1F] rounded-full px-4 py-2.5 border border-[#2E2E2E] focus-within:border-[#8AB4F8] focus-within:ring-1 focus-within:ring-[#8AB4F8]/30 transition-all">
        <Sparkles className="w-4 h-4 text-[#8AB4F8] shrink-0" />
        <textarea
          ref={inputRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          rows={1}
          className="flex-1 bg-transparent text-sm text-white placeholder-[#9AA0A6] resize-none outline-none min-h-[20px] max-h-[100px]"
          style={{ lineHeight: "1.4" }}
        />
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            className="p-1.5 rounded-full hover:bg-[#2E2E2E] transition-colors text-[#9AA0A6] hover:text-white"
            title="Attach file"
          >
            <Paperclip className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!value.trim()}
            className="p-1.5 rounded-full bg-[#8AB4F8] text-black disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#AECBFA] transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
      <p className="text-[10px] text-[#9AA0A6] mt-2 text-center">
        AI might make mistakes. Consider checking important information.
      </p>
    </div>
  );
}
