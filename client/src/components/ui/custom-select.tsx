import { useState, useRef, useEffect, useMemo, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Search, Check } from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation"; // Unified portal combobox. Replaces the 6 near-identical CustomSelect copies
// (AutoSystems, ServerLogs, Applications, scheduler, tempvoice, Welcome).
// Theme + language are read internally via hooks — callers only pass data.
export interface SelectOption {
  value: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
  isDanger?: boolean;
}
interface CustomSelectProps {
  value: string;
  onChange: (val: string) => void;
  options: SelectOption[];
  disabled?: boolean;
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyLabel?: string;
}
const PANEL_HEIGHT = 320;
export function CustomSelect({
  value,
  onChange,
  options,
  disabled,
  placeholder,
  searchable = true,
  searchPlaceholder,
  emptyLabel,
}: CustomSelectProps) {
  const { isDark, colors } = useAppTheme();
  const { isAr, t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const selected = options.find((o) => o.value === value);
  const filtered = useMemo(() => {
    if (!query.trim()) return options;
    const q = query.trim().toLowerCase();
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);
  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < PANEL_HEIGHT && rect.top > PANEL_HEIGHT;
    setCoords({
      top: openUpward ? rect.top - PANEL_HEIGHT - 8 : rect.bottom + 8,
      left: rect.left,
      width: rect.width,
    });
  };
  useEffect(() => {
    if (!open) return;
    updatePosition();
    const handle = () => updatePosition();
    window.addEventListener("scroll", handle, true);
    window.addEventListener("resize", handle);
    return () => {
      window.removeEventListener("scroll", handle, true);
      window.removeEventListener("resize", handle);
    };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (
        triggerRef.current?.contains(e.target as Node) ||
        panelRef.current?.contains(e.target as Node)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);
  useEffect(() => {
    if (open && searchable) {
      requestAnimationFrame(() => searchRef.current?.focus());
    }
    if (!open) setQuery("");
  }, [open, searchable]);
  const surfaceHoverBg = isDark ? "rgba(0,0,0,0.2)" : "#f5f5f5";
  const surfaceBg = isDark ? "#1c1c1c" : "#ffffff";
  const optionHoverBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)";
  const brand = "hsl(var(--brand))";
  return (
    <>
      {" "}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={`group w-full flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold outline-none transition-all ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
        style={{
          background: surfaceHoverBg,
          color: colors.text,
          borderColor: open ? brand : colors.border,
          boxShadow: open ? "0 0 0 2px hsl(var(--brand) / 0.15)" : "none",
        }}
        onMouseEnter={(e) => {
          if (!disabled && !open)
            e.currentTarget.style.borderColor = "hsl(var(--brand) / 0.5)";
        }}
        onMouseLeave={(e) => {
          if (!open) e.currentTarget.style.borderColor = colors.border;
        }}
      >
        {" "}
        <span className="flex items-center gap-2 min-w-0 truncate">
          {" "}
          {selected?.icon}{" "}
          <span
            className="truncate"
            style={{
              color: selected
                ? selected.isDanger
                  ? "#f87171"
                  : colors.text
                : colors.sub,
              fontWeight: selected ? 600 : 400,
            }}
          >
            {" "}
            {selected ? selected.label : (placeholder ?? "")}{" "}
          </span>{" "}
        </span>{" "}
        <ChevronDown
          className="w-4 h-4 flex-shrink-0 transition-transform duration-200"
          style={{
            color: open ? brand : colors.sub,
            transform: open ? "rotate(180deg)" : "none",
          }}
        />{" "}
      </button>{" "}
      {open &&
        createPortal(
          <AnimatePresence>
            {" "}
            <motion.div
              ref={panelRef}
              dir={isAr ? "rtl" : "ltr"}
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.14 }}
              style={{
                position: "fixed",
                top: coords.top,
                left: coords.left,
                width: coords.width,
                zIndex: 9999,
                background: surfaceBg,
                border: `1px solid ${colors.border}`,
              }}
              className="rounded-2xl shadow-2xl shadow-black/30 overflow-hidden flex flex-col"
            >
              {" "}
              {searchable && (
                <div
                  className="p-2 flex-shrink-0"
                  style={{ borderBottom: `1px solid ${colors.border}` }}
                >
                  {" "}
                  <div className="relative">
                    {" "}
                    <Search
                      className="w-4 h-4 absolute top-1/2 -translate-y-1/2"
                      style={{
                        color: colors.sub,
                        left: isAr ? undefined : "0.75rem",
                        right: isAr ? "0.75rem" : undefined,
                      }}
                    />{" "}
                    <input
                      ref={searchRef}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={searchPlaceholder ?? t("search")}
                      className="w-full rounded-lg py-2 text-sm outline-none"
                      style={{
                        background: surfaceHoverBg,
                        border: `1px solid ${colors.border}`,
                        color: colors.text,
                        textAlign: isAr ? "right" : "left",
                        paddingRight: isAr ? "2.25rem" : "0.75rem",
                        paddingLeft: isAr ? "0.75rem" : "2.25rem",
                      }}
                    />{" "}
                  </div>{" "}
                </div>
              )}{" "}
              <div className="overflow-y-auto py-1.5 px-1.5 max-h-[260px]">
                {" "}
                {filtered.length === 0 ? (
                  <div
                    className="px-3 py-6 text-center text-xs"
                    style={{ color: colors.sub }}
                  >
                    {" "}
                    {emptyLabel ?? t("no_results_found")}{" "}
                  </div>
                ) : (
                  filtered.map((opt) => {
                    const isSelected = opt.value === value;
                    return (
                      <button
                        key={opt.value || "__none__"}
                        type="button"
                        disabled={opt.disabled}
                        onClick={() => {
                          if (opt.disabled) return;
                          onChange(opt.value);
                          setOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors mb-0.5"
                        style={{
                          background: isSelected ? brand : "transparent",
                          color: isSelected
                            ? "#fff"
                            : opt.isDanger
                              ? "#f87171"
                              : colors.text,
                          opacity: opt.disabled ? 0.4 : 1,
                          cursor: opt.disabled ? "not-allowed" : "pointer",
                          textAlign: isAr ? "right" : "left",
                        }}
                        onMouseEnter={(e) => {
                          if (!isSelected && !opt.disabled)
                            e.currentTarget.style.background = optionHoverBg;
                        }}
                        onMouseLeave={(e) => {
                          if (!isSelected)
                            e.currentTarget.style.background = "transparent";
                        }}
                      >
                        {" "}
                        <span className="flex items-center gap-2 min-w-0 flex-1 truncate">
                          {" "}
                          {opt.icon}{" "}
                          <span className="truncate">{opt.label}</span>{" "}
                        </span>{" "}
                        {isSelected && (
                          <Check className="w-4 h-4 flex-shrink-0" />
                        )}{" "}
                      </button>
                    );
                  })
                )}{" "}
              </div>{" "}
            </motion.div>{" "}
          </AnimatePresence>,
          document.body,
        )}{" "}
    </>
  );
}
