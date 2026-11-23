import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Info, ChevronDown, X, Plus } from "lucide-react";
import { HexColorPicker } from "react-colorful";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { Switch } from "@/components/ui/switch";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { EmojiPickerContent } from "@/components/ui/emoji-picker-content";
import { computePosition } from "@/components/ui/emoji-picker";
import { EmojiBadge } from "@/components/ui/discord-emoji";

/* Shared field kit for the Suggestions Settings page.
   Every control follows the same visual grammar: rounded-xl surfaces,
   theme-aware borders, faded placeholder text, and a small Discord-blurple accent. */

/* FieldLabel — bold field name with a tiny (i) bubble that reveals a hint
   on hover / touch, per the page spec. */
export function FieldLabel({ label, hint }: { label: string; hint?: string }) {
  const { colors } = useAppTheme();
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  return (
    <div className={`flex items-center gap-1.5 ${isAr ? "flex-row-reverse" : ""}`}>
      <span className="font-semibold text-sm" style={{ color: colors.text }}>
        {label}
      </span>
      {hint && (
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label={hint}
              className="w-[15px] h-[15px] rounded-full border flex items-center justify-center shrink-0 transition-colors hover:bg-white/10 cursor-help"
              style={{ borderColor: colors.border }}
            >
              <Info size={9} style={{ color: colors.sub }} />
            </button>
          </TooltipTrigger>
          <TooltipContent side={isAr ? "left" : "right"} className="max-w-56 text-xs font-medium">
            {hint}
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}

/* FieldShell — a single grid cell: label + hint on top, control below. */
export function FieldShell({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <FieldLabel label={label} hint={hint} />
      {children}
    </div>
  );
}

/* Segmented — rectangle split into options; the active one gets a raised
   card-colored background (the "Tabs" pattern from the spec). */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  disabled,
  fullWidth = false,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; icon?: ReactNode }[];
  disabled?: boolean;
  fullWidth?: boolean;
}) {
  const { colors, isDark } = useAppTheme();
  return (
    <div
      className={`inline-flex rounded-xl p-1 gap-1 ${fullWidth ? "w-full" : ""}`}
      style={{
        background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.045)",
        border: `1px solid ${colors.border}`,
      }}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            disabled={disabled}
            onClick={() => onChange(o.value)}
            className={`flex items-center justify-center gap-1.5 px-3.5 h-8 rounded-[10px] text-xs font-semibold transition-all disabled:opacity-50 ${fullWidth ? "flex-1" : ""}`}
            style={
              active
                ? {
                    background: colors.card,
                    color: colors.text,
                    border: `1px solid ${colors.border}`,
                    boxShadow: "0 1px 4px rgba(0,0,0,0.18)",
                  }
                : { color: colors.sub, border: "1px solid transparent" }
            }
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* NumberField — rounded numeric input matching the dropdown surface. */
export function NumberField({
  value,
  onChange,
  min = 0,
  max = 999999,
  suffix,
  disabled,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  suffix?: string;
  disabled?: boolean;
}) {
  const { colors, isDark } = useAppTheme();
  return (
    <div className="relative">
      <input
        type="number"
        value={Number.isFinite(value) ? value : ""}
        min={min}
        max={max}
        disabled={disabled}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (!Number.isNaN(v)) onChange(Math.max(min, Math.min(max, v)));
        }}
        className="h-10 w-full rounded-xl pl-3 pr-12 text-sm font-semibold outline-none transition-colors focus:border-[#5865F2]/60 disabled:cursor-not-allowed disabled:opacity-50 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        style={{
          background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff",
          border: `1px solid ${colors.border}`,
          color: colors.text,
        }}
      />
      {suffix && (
        <span
          className="absolute top-1/2 -translate-y-1/2 right-3 text-[11px] font-medium pointer-events-none"
          style={{ color: colors.sub }}
        >
          {suffix}
        </span>
      )}
    </div>
  );
}

/* ColorField — dropdown-styled trigger (color square + hex + chevron) that
   opens a portal-anchored color picker; clamped to the viewport on both
   axes so it never overflows the screen. */
export function ColorField({
  color,
  onChange,
  disabled,
}: {
  color: string;
  onChange: (c: string) => void;
  disabled?: boolean;
}) {
  const { colors, isDark } = useAppTheme();
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  const [open, setOpen] = useState(false);
  const [hexDraft, setHexDraft] = useState(color);
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });

  useEffect(() => setHexDraft(color), [color]);

  useEffect(() => {
    if (!open) return;
    const POP_W = 248;
    const POP_H = 330;
    const rect = btnRef.current?.getBoundingClientRect();
    if (rect) {
      let left = isAr ? rect.left : rect.right - POP_W;
      left = Math.max(8, Math.min(left, window.innerWidth - POP_W - 8));
      const below = window.innerHeight - rect.bottom;
      const top = below < POP_H + 12 ? Math.max(8, rect.top - POP_H - 8) : rect.bottom + 8;
      setPos({ top, left });
    }
    const close = (e: MouseEvent) => {
      if (btnRef.current?.contains(e.target as Node) || popRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open, isAr]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className="h-10 min-w-[136px] rounded-[10px] px-3 flex items-center gap-2.5 transition-colors hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        style={{
          background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff",
          border: `1px solid ${colors.border}`,
        }}
      >
        <span
          className="w-5 h-5 rounded-md shrink-0"
          style={{
            background: color,
            border: "1px solid rgba(0,0,0,0.18)",
            boxShadow: "inset 0 1px 2px rgba(255,255,255,0.35)",
          }}
        />
        <span dir="ltr" className="text-xs font-bold uppercase flex-1 text-left" style={{ color: colors.text }}>
          {color}
        </span>
        <ChevronDown
          size={14}
          className={`transition-transform shrink-0 ${open ? "rotate-180" : ""}`}
          style={{ color: colors.sub }}
        />
      </button>
      {open &&
        createPortal(
          <div
            ref={popRef}
            className="fixed z-[700] p-3 w-[248px] rounded-2xl shadow-2xl space-y-2.5"
            style={{
              top: pos.top,
              left: pos.left,
              background: isDark ? "#1B1C1F" : "#ffffff",
              border: `1px solid ${colors.border}`,
            }}
          >
            <HexColorPicker
              color={color}
              onChange={onChange}
              className="w-full !h-44 shrink-0"
            />
            <div className="flex items-center gap-2">
              <span
                className="w-7 h-7 rounded-lg shrink-0"
                style={{ background: color, border: `1px solid ${colors.border}` }}
              />
              <input
                dir="ltr"
                value={hexDraft}
                onChange={(e) => {
                  const v = e.target.value;
                  setHexDraft(v);
                  if (/^#[0-9A-Fa-f]{6}$/.test(v)) onChange(v.toLowerCase());
                }}
                maxLength={7}
                className="flex-1 h-8 rounded-lg px-2 text-xs font-bold uppercase text-center outline-none"
                style={{
                  background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
                  border: `1px solid ${colors.border}`,
                  color: colors.text,
                }}
              />
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

/* EmojiChips — reaction chips (emoji + delete) with a dashed add button
   opening a small emoji palette. */
export function EmojiChips({
  emojis,
  onChange,
  disabled,
  guildId,
}: {
  emojis?: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  guildId?: string;
}) {
  const { colors, isDark } = useAppTheme();
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  const [open, setOpen] = useState(false);
  const emojiList = emojis ?? [];
  const addBtnRef = useRef<HTMLButtonElement>(null);
  // When the click-catcher behind the palette closes it on pointerdown, the
  // subsequent `click` would land on the (now uncovered) Add button and
  // instantly reopen the picker. Remember the close and swallow that click.
  const reopenGuardUntil = useRef(0);
  // Clamped viewport position for the floating palette — the old
  // `absolute top-11` anchor rendered the 430px picker off-screen whenever
  // the Add button sat near the bottom/side of the window.
  const [pos, setPos] = useState<{ top: number; left: number; width: number; height: number } | null>(null);

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    const update = () => {
      if (addBtnRef.current) {
        setPos(computePosition(addBtnRef.current.getBoundingClientRect(), isAr ? "left" : "right"));
      }
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, isAr]);

  // NOTE: no document-level mousedown/pointerdown closer here. The palette
  // is portaled to <body>, so it is never "inside" this component's DOM —
  // such a listener closed the picker on EVERY click, including category
  // taps and emoji picks inside it. Outside clicks are handled by the
  // click-catcher rendered behind the portaled palette.

  return (
    <div className="flex flex-wrap items-center gap-2">
      {emojiList.map((e, i) => (
        <span
          key={`${e}-${i}`}
          className="h-9 pl-2.5 pr-1.5 rounded-xl flex items-center gap-1.5"
          style={{
            background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
            border: `1px solid ${colors.border}`,
          }}
        >
          <EmojiBadge value={e} size={18} />
          <button
            type="button"
            disabled={disabled}
            aria-label={isAr ? "حذف" : "Remove"}
            onClick={() => onChange(emojiList.filter((_, j) => j !== i))}
            className="w-5 h-5 rounded-[10px] flex items-center justify-center transition-colors hover:bg-red-500/15 disabled:opacity-40"
          >
            <X size={11} className="text-red-400" />
          </button>
        </span>
      ))}
      <button
        ref={addBtnRef}
        type="button"
        disabled={disabled}
        onClick={() => {
          if (Date.now() < reopenGuardUntil.current) return;
          setOpen((v) => !v);
        }}
        className="h-9 px-3.5 rounded-[10px] flex items-center gap-1.5 text-xs font-semibold transition-colors disabled:opacity-40"
        style={{ border: `1.5px dashed ${colors.border}`, color: colors.sub }}
      >
        <Plus size={13} />
        {isAr ? "إضافة" : "Add"}
      </button>
      {open &&
        createPortal(
          <>
            {/* Click-catcher behind the palette — closes on any outside tap.
                Clicks inside the portaled palette never reach it, so picking
                emojis or switching categories keeps the palette open. */}
            <div
              className="fixed inset-0 z-[60]"
              onPointerDown={() => {
                reopenGuardUntil.current = Date.now() + 400;
                setOpen(false);
              }}
              aria-hidden="true"
            />
            <div
              className="fixed z-[61] shadow-2xl [&>div]:!w-full [&>div]:!max-w-none"
              style={{
                top: pos?.top ?? -9999,
                left: pos?.left ?? -9999,
                width: pos?.width,
                visibility: pos ? "visible" : "hidden",
              }}
            >
              <EmojiPickerContent
                guildId={guildId}
                isAr={isAr}
                height={pos?.height}
                onSelect={(e) => {
                  if (!emojiList.includes(e)) onChange([...emojiList, e]);
                  setOpen(false);
                }}
              />
            </div>
          </>,
          document.body,
        )}
    </div>
  );
}

/* StringChips — editable list of words/users: chips with delete plus an
   input row ending in a dashed add button (Enter also adds). */
export function StringChips({
  items,
  onChange,
  placeholder,
  disabled,
}: {
  items?: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const { colors, isDark } = useAppTheme();
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  const [draft, setDraft] = useState("");
  const list = items ?? [];

  const add = () => {
    const v = draft.trim();
    if (!v || list.some((x) => x.toLowerCase() === v.toLowerCase())) return;
    onChange([...list, v]);
    setDraft("");
  };

  return (
    <div className="space-y-2.5">
      {list.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {list.map((w) => (
            <span
              key={w}
              className="h-8 pl-3 pr-1.5 rounded-lg flex items-center gap-1.5 text-xs font-semibold"
              style={{
                background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
                border: `1px solid ${colors.border}`,
                color: colors.text,
              }}
            >
              {w}
              <button
                type="button"
                disabled={disabled}
                aria-label={isAr ? "حذف" : "Remove"}
                onClick={() => onChange(list.filter((x) => x !== w))}
                className="w-5 h-5 rounded-[10px] flex items-center justify-center transition-colors hover:bg-red-500/15 disabled:opacity-40"
              >
                <X size={11} className="text-red-400" />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
          disabled={disabled}
          className="flex-1 h-10 rounded-xl px-3 text-sm outline-none transition-colors focus:border-[#5865F2]/60 disabled:cursor-not-allowed disabled:opacity-50"
          style={{
            background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff",
            border: `1px solid ${colors.border}`,
            color: colors.text,
          }}
        />
        <button
          type="button"
          onClick={add}
          disabled={disabled}
          className="h-10 px-4 rounded-[10px] flex items-center gap-1.5 text-xs font-semibold transition-colors disabled:opacity-40"
          style={{ border: `1.5px dashed ${colors.border}`, color: colors.sub }}
        >
          <Plus size={13} />
          {isAr ? "إضافة" : "Add"}
        </button>
      </div>
    </div>
  );
}

/* ToggleRow — label + hint on one side, pill switch on the other, with the
   thin divider style used inside the long Features card. */
export function ToggleRow({
  label,
  hint,
  checked,
  onChange,
  disabled,
  last = false,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  last?: boolean;
}) {
  return (
    <div
      className={last ? "" : "pb-3 mb-3 border-b border-dashed"}
      style={{ borderColor: "rgba(128,128,128,0.18)" }}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <FieldLabel label={label} hint={hint} />
        </div>
        <Switch
          checked={checked}
          disabled={disabled}
          onCheckedChange={onChange}
          className="data-[state=checked]:bg-[#5865F2] shrink-0"
        />
      </div>
    </div>
  );
}
