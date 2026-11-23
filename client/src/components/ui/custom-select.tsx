import { useState, useRef, useEffect, useLayoutEffect, useMemo, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { ChevronDown, Check } from "lucide-react";
import { Search } from "@/components/ui/glass-icons";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";

/**
 * Unified portal combobox. Replaces the 6 near-identical CustomSelect copies
 * (AutoSystems, ServerLogs, Applications, scheduler, tempvoice, Welcome).
 *
 * Behaviour rules (2026-09 polish pass):
 * - The panel ALWAYS opens right below the trigger with a small 6px gap —
 *   never flips above/over the whole screen. If the space below is short the
 *   list shrinks (max-height) instead of repositioning.
 * - Position is measured in useLayoutEffect BEFORE the first paint, so the
 *   panel never flashes at the viewport's top-left corner.
 * - Selected option uses a subtle brand tint + normal text colour (black in
 *   light mode / white in dark mode) instead of gray bg + white text.
 * - variant="ghost" renders a frameless trigger (no border, transparent bg)
 *   for inline toolbars like the embed-editor mode selector.
 */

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
  /** Optional — the component is hardened against undefined/null option lists. */
  options?: SelectOption[];
  disabled?: boolean;
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyLabel?: string;
  /** "default" = bordered input-like trigger, "ghost" = frameless trigger. */
  variant?: "default" | "ghost";
}

const GAP_BELOW = 6; // small gap under the trigger (في مكانه تحت السيليكت بمساحة قليلة)
const MIN_PANEL_H = 140;
const MAX_PANEL_H = 340;

export function CustomSelect({
  value,
  onChange,
  options,
  disabled,
  placeholder,
  searchable = true,
  searchPlaceholder,
  emptyLabel,
  variant = "default",
}: CustomSelectProps) {
  const { isDark, colors } = useAppTheme();
  const { isAr, t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 0, maxHeight: MAX_PANEL_H });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  // Hardened: callers may pass undefined/null while data loads (async channels/roles).
  const list = options ?? [];
  const selected = list.find((o) => o.value === value);
  const filtered = useMemo(() => {
    if (!query.trim()) return list;
    const q = query.trim().toLowerCase();
    return list.filter((o) => o.label.toLowerCase().includes(q));
  }, [list, query]);

  /* ---------------------------------------------------------------- */
  /* Positioning — always below the trigger, clamped inside viewport. */
  /* ---------------------------------------------------------------- */
  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = rect.width;
    const left = Math.max(8, Math.min(rect.left, vw - width - 8));
    const top = rect.bottom + GAP_BELOW;
    const maxHeight = Math.max(MIN_PANEL_H, Math.min(MAX_PANEL_H, vh - top - 12));
    setCoords({ top, left, width, maxHeight });
  };

  // Measure synchronously BEFORE paint → no 0,0 flash on the opening frame.
  useLayoutEffect(() => {
    if (open) updatePosition();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handle = () => updatePosition();
    window.addEventListener("scroll", handle, true);
    window.addEventListener("resize", handle);
    return () => {
      window.removeEventListener("scroll", handle, true);
      window.removeEventListener("resize", handle);
    };
  }, [open]);

  /* ---------------------------------------------------------------- */
  /* Dismiss on outside click / Escape.                               */
  /* ---------------------------------------------------------------- */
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

  /* ---------------------------------------------------------------- */
  /* Theme tokens.                                                    */
  /* ---------------------------------------------------------------- */
  const surfaceHoverBg = isDark ? "rgba(0,0,0,0.2)" : "rgba(0,0,0,0.05)";
  const surfaceBg = isDark ? "#1c1c1c" : "#ffffff";
  const optionHoverBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)";
  const selectedBg = "hsl(var(--foreground) / 0.1)"; // subtle tint — normal text stays fully readable
  const selectedFg = colors.text; // black in light mode / white in dark — per readability fix
  const brand = isDark ? "#d1d1d6" : "#5f6066";
  const isGhost = variant === "ghost";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={`group w-full flex items-center justify-between gap-2 rounded-[10px] px-3.5 py-2.5 text-sm font-semibold outline-none transition-none ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
        style={
          isGhost
            ? {
                background: "transparent",
                color: colors.text,
                border: "1px solid transparent",
                boxShadow: "none",
              }
            : {
                background: surfaceHoverBg,
                color: colors.text,
                borderColor: open ? brand : colors.border,
                boxShadow: "none",
              }
        }
        onMouseEnter={(e) => {
          if (disabled || open) return;
          if (isGhost) {
            e.currentTarget.style.background = surfaceHoverBg;
          } else {
            e.currentTarget.style.borderColor = brand;
          }
        }}
        onMouseLeave={(e) => {
          if (open) return;
          if (isGhost) {
            e.currentTarget.style.background = "transparent";
          } else {
            e.currentTarget.style.borderColor = colors.border;
          }
        }}
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          {selected?.icon}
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
            {selected ? selected.label : (placeholder ?? "")}
          </span>
        </span>
        <ChevronDown
          className="w-4 h-4 flex-shrink-0 transition-transform"
          style={{
            color: open ? brand : colors.sub,
            transform: open ? "rotate(180deg)" : "none",
          }}
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={panelRef}
            dir={isAr ? "rtl" : "ltr"}
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: coords.width,
              maxHeight: coords.maxHeight,
              zIndex: 9999,
              background: surfaceBg,
              border: `1px solid ${colors.border}`,
              boxShadow: "0 12px 32px rgba(0,0,0,0.16)",
            }}
            className="dashboard-custom-select rounded-2xl overflow-hidden flex flex-col"
          >
            {searchable && (
              <div
                className="p-2 flex-shrink-0"
                style={{ borderBottom: `1px solid ${colors.border}` }}
              >
                <div className="relative">
                  <Search
                    className="w-4 h-4 absolute top-1/2 -translate-y-1/2"
                    style={{
                      color: colors.sub,
                      left: isAr ? undefined : "0.75rem",
                      right: isAr ? "0.75rem" : undefined,
                    }}
                  />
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
                  />
                </div>
              </div>
            )}
            <div className="overflow-y-auto py-1.5 px-1.5 flex-1 min-h-0">
              {filtered.length === 0 ? (
                <div
                  className="px-3 py-6 text-center text-xs"
                  style={{ color: colors.sub }}
                >
                  {emptyLabel ?? t("no_results_found")}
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
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-sm font-medium transition-none mb-0.5"
                      style={{
                        background: isSelected ? selectedBg : "transparent",
                        color: isSelected
                          ? selectedFg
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
                      <span className="flex items-center gap-2 min-w-0 flex-1 truncate">
                        {opt.icon}
                        <span className="truncate">{opt.label}</span>
                      </span>
                      {isSelected && (
                        <Check className="w-4 h-4 flex-shrink-0" style={{ color: selectedFg }} />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
