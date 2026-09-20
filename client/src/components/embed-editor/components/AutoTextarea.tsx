import React, { useRef, useEffect } from "react";
export function AutoTextarea({
  value,
  onChange,
  onFocusTarget,
  placeholder,
  className,
  rows = 1,
}: {
  value: string;
  onChange: (v: string) => void;
  onFocusTarget: (el: HTMLTextAreaElement, set: (v: string) => void) => void;
  placeholder?: string;
  className?: string;
  rows?: number;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (ref.current) {
      ref.current.style.height = "0px";
      ref.current.style.height = ref.current.scrollHeight + "px";
    }
  }, [value]);
  return (
    <textarea
      ref={ref}
      value={value}
      rows={rows}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      onFocus={() => ref.current && onFocusTarget(ref.current, onChange)}
      className={`w-full resize-none overflow-hidden bg-transparent outline-none placeholder:text-muted-foreground/50 ${className || ""}`}
    />
  );
}
