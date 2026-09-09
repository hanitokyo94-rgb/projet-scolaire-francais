import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CornerDownLeft } from "lucide-react"; // keyboard affordance
import { Search } from "@/components/ui/glass-icons";
import { NAV } from "../constants";

interface PaletteProps {
  open: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
  isAr: boolean;
  isDark: boolean;
}

interface FlatItem {
  id: string;
  title: string;
  category: string;
  icon: any;
}

/* Mintlify-style ⌘K search palette: grouped, keyboard-driven, monochrome. */
export function SearchPalette({ open, onClose, onSelect, isAr, isDark }: PaletteProps) {
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const flat: FlatItem[] = useMemo(
    () =>
      NAV.flatMap((c) =>
        c.sections.map((s) => ({
          id: s.id,
          title: s.title,
          category: c.label,
          icon: s.icon,
        })),
      ),
    [],
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return flat;
    return flat.filter(
      (f) => f.title.toLowerCase().includes(q) || f.category.toLowerCase().includes(q),
    );
  }, [query, flat]);

  const grouped = useMemo(() => {
    const map = new Map<string, FlatItem[]>();
    for (const r of results) {
      const arr = map.get(r.category) || [];
      arr.push(r);
      map.set(r.category, arr);
    }
    return [...map.entries()];
  }, [results]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setCursor(0);
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  useEffect(() => setCursor(0), [query]);

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${cursor}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [cursor]);

  const pick = (id: string) => {
    onSelect(id);
    onClose();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => Math.min(c + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = results[cursor];
      if (item) pick(item.id);
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  let runningIdx = -1;
  const surfaceStyle: React.CSSProperties = isDark
    ? { background: "rgba(19,19,21,0.97)", borderColor: "rgba(255,255,255,0.1)" }
    : { background: "rgba(255,255,255,0.98)", borderColor: "#E4E4E7" };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[100] flex items-start justify-center px-4"
          style={{ background: "rgba(0,0,0,0.44)", backdropFilter: "blur(3px)" }}
          onMouseDown={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.985 }}
            transition={{ duration: 0.18, ease: [0.32, 0.72, 0, 1] }}
            dir={isAr ? "rtl" : "ltr"}
            className="w-full max-w-[580px] mt-[11vh] rounded-2xl border shadow-2xl overflow-hidden"
            style={surfaceStyle}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {/* input row */}
            <div
              className="flex items-center gap-3 px-4 h-[52px]"
              style={{ borderBottom: "1px solid var(--docs-border)" }}
            >
              <Search className="w-4 h-4 flex-shrink-0" style={{ color: "var(--docs-sub)" }} />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder={isAr ? "ابحث في المستندات..." : "Search docs..."}
                className="flex-1 bg-transparent outline-none text-sm"
                style={{ color: "var(--docs-text)" }}
              />
              <kbd
                className="text-[10px] px-1.5 py-0.5 rounded-md border font-sans"
                style={{ color: "var(--docs-sub)", borderColor: "var(--docs-border)" }}
              >
                ESC
              </kbd>
            </div>
            {/* results */}
            <div ref={listRef} className="max-h-[340px] overflow-y-auto py-2">
              {results.length === 0 && (
                <p className="text-sm text-center py-10" style={{ color: "var(--docs-sub)" }}>
                  {isAr ? "لا توجد نتائج" : "No results found"}
                </p>
              )}
              {grouped.map(([category, items]) => (
                <div key={category} className="mb-1">
                  <p
                    className="text-[10px] font-bold uppercase tracking-widest px-4 py-1.5"
                    style={{ color: "var(--docs-sub)", opacity: 0.75 }}
                  >
                    {category}
                  </p>
                  {items.map((item) => {
                    runningIdx += 1;
                    const idx = runningIdx;
                    const active = idx === cursor;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        data-idx={idx}
                        onMouseEnter={() => setCursor(idx)}
                        onClick={() => pick(item.id)}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors"
                        style={{
                          background: active ? "var(--docs-hover)" : "transparent",
                          color: active ? "var(--docs-text)" : "var(--docs-sub)",
                          fontWeight: active ? 600 : 400,
                        }}
                      >
                        <Icon
                          className="w-4 h-4 flex-shrink-0"
                          style={{ color: active ? "var(--docs-accent)" : "var(--docs-sub)" }}
                        />
                        <span className="flex-1 text-start truncate">{item.title}</span>
                        {active && (
                          <CornerDownLeft
                            className="w-3.5 h-3.5 flex-shrink-0"
                            style={{ color: "var(--docs-sub)" }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
            {/* footer hints */}
            <div
              className="flex items-center gap-4 px-4 py-2 text-[11px]"
              style={{ borderTop: "1px solid var(--docs-border)", color: "var(--docs-sub)" }}
            >
              <span className="flex items-center gap-1.5">
                <kbd className="px-1 py-0.5 rounded border" style={{ borderColor: "var(--docs-border)" }}>↑↓</kbd>
                {isAr ? "تنقل" : "navigate"}
              </span>
              <span className="flex items-center gap-1.5">
                <kbd className="px-1 py-0.5 rounded border" style={{ borderColor: "var(--docs-border)" }}>↵</kbd>
                {isAr ? "فتح" : "open"}
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
