import React, { useState, useRef, useEffect } from "react";
import { AlignLeft } from "lucide-react";

interface Placeholder {
  value: string;
  descAr: string;
  descEn: string;
}

const DEFAULT_PLACEHOLDERS: Placeholder[] = [
  { value: "{user}", descAr: "منشن العضو", descEn: "Mentions user" },
  { value: "{username}", descAr: "اسم العضو", descEn: "Username" },
  { value: "{server}", descAr: "اسم السيرفر", descEn: "Server name" },
  { value: "{guild}", descAr: "اسم السيرفر (بديل)", descEn: "Server name (alias)" },
  { value: "{channel}", descAr: "القناة الحالية", descEn: "Current channel" },
  { value: "{date}", descAr: "التاريخ الحالي", descEn: "Current date" },
  { value: "{time}", descAr: "الوقت الحالي", descEn: "Current time" },
  { value: "{id}", descAr: "ID العضو", descEn: "User ID" },
];

interface SmartTextareaProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange"> {
  value: string;
  onChange: (value: string) => void;
  isAr?: boolean;
  label?: string;
  placeholders?: Placeholder[];
}

export function SmartTextarea({
  value,
  onChange,
  isAr = false,
  label,
  placeholder,
  rows = 3,
  className = "",
  placeholders = DEFAULT_PLACEHOLDERS,
  ...props
}: SmartTextareaProps) {
  const [showSuggest, setShowSuggest] = useState(false);
  const [suggestIndex, setSuggestIndex] = useState(0);
  const [suggestQuery, setSuggestQuery] = useState("");
  const [menuCoords, setMenuCoords] = useState({ top: 0, left: 0 });

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Autocomplete menu filtering
  const filteredSuggest = placeholders.filter((p) =>
    p.value.toLowerCase().includes(suggestQuery.toLowerCase())
  );

  // Handle key events for selection inside textarea
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (showSuggest && filteredSuggest.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSuggestIndex((prev) => (prev + 1) % filteredSuggest.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSuggestIndex((prev) => (prev - 1 + filteredSuggest.length) % filteredSuggest.length);
      } else if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        insertPlaceholder(filteredSuggest[suggestIndex].value);
      } else if (e.key === "Escape") {
        e.preventDefault();
        setShowSuggest(false);
      }
    }
  };

  // Detect input changes and check for autocomplete trigger "{"
  const handleInput = (e: React.FormEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    const val = el.value;
    const start = el.selectionStart;
    onChange(val);

    // Look backward from cursor to see if we typed "{"
    const textBeforeCursor = val.substring(0, start);
    const lastOpenBrace = textBeforeCursor.lastIndexOf("{");

    if (lastOpenBrace !== -1 && lastOpenBrace >= textBeforeCursor.lastIndexOf("}")) {
      const query = textBeforeCursor.substring(lastOpenBrace);
      setSuggestQuery(query);
      setSuggestIndex(0);
      setShowSuggest(true);

      // Estimate menu coordinates inside textarea
      const caretCoords = getCaretCoordinates(el, start);
      setMenuCoords({
        top: caretCoords.top + 24,
        left: Math.min(caretCoords.left, el.clientWidth - 180),
      });
    } else {
      setShowSuggest(false);
    }
  };

  // Helper to insert a placeholder at the current cursor selection
  const insertPlaceholder = (phValue: string) => {
    const el = textareaRef.current;
    if (!el) return;

    const val = el.value;
    const start = el.selectionStart;
    const end = el.selectionEnd;

    let newVal = "";
    let nextCursorPos = 0;

    if (showSuggest) {
      // Find the trigger "{" before cursor and replace it
      const textBeforeCursor = val.substring(0, start);
      const lastOpenBrace = textBeforeCursor.lastIndexOf("{");
      newVal = val.substring(0, lastOpenBrace) + phValue + val.substring(end);
      nextCursorPos = lastOpenBrace + phValue.length;
    } else {
      // Direct insertion at selection
      newVal = val.substring(0, start) + phValue + val.substring(end);
      nextCursorPos = start + phValue.length;
    }

    onChange(newVal);
    setShowSuggest(false);

    // Refocus and place cursor after placeholder
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextCursorPos, nextCursorPos);
      }
    }, 10);
  };

  // Close suggestion menu if clicked outside
  useEffect(() => {
    if (!showSuggest) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowSuggest(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [showSuggest]);

  // Caret coordinate estimator for placing autocomplete menu
  const getCaretCoordinates = (element: HTMLTextAreaElement, position: number) => {
    const { offsetLeft, offsetTop, scrollLeft, scrollTop } = element;
    // Basic approximate placement
    return {
      top: offsetTop - scrollTop + 20,
      left: offsetLeft - scrollLeft + 30 + (position * 4),
    };
  };

  return (
    <div className="space-y-2 relative w-full text-left" dir={isAr ? "rtl" : "ltr"}>
      {label && <label className="text-[11px] font-bold text-[var(--app-text)]">{label}</label>}

      {/* Draggable placeholders badges container */}
      <div className="flex flex-wrap gap-1.5 p-2 rounded-xl bg-[var(--app-bg)] border border-[var(--app-border)] items-center">
        <span className="text-[10px] text-[var(--app-muted)] mr-1 flex items-center gap-1">
          <AlignLeft className="w-3.5 h-3.5" />
          {isAr ? "اسحب وأفلت أو انقر للإدراج:" : "Drag & Drop or click to insert:"}
        </span>
        {placeholders.map((ph) => (
          <span
            key={ph.value}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData("text/plain", ph.value);
            }}
            onClick={() => insertPlaceholder(ph.value)}
            title={isAr ? ph.descAr : ph.descEn}
            className="px-2 py-0.5 rounded-lg bg-orange-500/10 border border-orange-500/20 text-orange-400 text-[10px] font-mono cursor-grab active:cursor-grabbing hover:bg-orange-500/20 transition-all select-none"
          >
            {ph.value}
          </span>
        ))}
      </div>

      {/* Main Textarea */}
      <div className="relative">
        <textarea
          ref={textareaRef}
          value={value}
          onInput={handleInput}
          onKeyDown={handleKeyDown}
          rows={rows}
          placeholder={placeholder}
          className={`w-full bg-[var(--app-bg)] border border-[var(--app-border)] rounded-xl px-3 py-2 text-[var(--app-text)] text-xs outline-none focus:border-orange-500/50 transition-all resize-none ${className}`}
          {...props}
        />

        {/* Floating Autocomplete Suggestion Dropdown */}
        {showSuggest && filteredSuggest.length > 0 && (
          <div
            ref={menuRef}
            className="absolute z-50 w-52 rounded-xl border border-white/10 bg-[#1e1f22] p-1.5 shadow-2xl space-y-0.5 overflow-hidden"
            style={{
              top: menuCoords.top,
              left: isAr ? "auto" : menuCoords.left,
              right: isAr ? menuCoords.left : "auto",
            }}
          >
            {filteredSuggest.map((item, idx) => (
              <button
                key={item.value}
                type="button"
                onClick={() => insertPlaceholder(item.value)}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left text-[11px] font-medium transition-colors cursor-pointer ${
                  idx === suggestIndex
                    ? "bg-orange-600 text-white"
                    : "text-[#dbdee1] hover:bg-white/[0.08]"
                }`}
                style={{ textAlign: isAr ? "right" : "left" }}
              >
                <span className="font-mono">{item.value}</span>
                <span className={`text-[9px] ${idx === suggestIndex ? "text-white/80" : "text-[#949ba4]"}`}>
                  {isAr ? item.descAr : item.descEn}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
