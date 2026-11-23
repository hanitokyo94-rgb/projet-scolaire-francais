/**
 * DateTimePicker / TimePicker / DatePicker
 * Minimal, rounded-2xl, dark/light aware, RTL-ready.
 *
 * Built on Radix Popover (portal-based) so it ALWAYS opens —
 * inside pages, inside dialogs/modals, inside sheets — because the
 * content is portaled to <body> above everything (z-index 100).
 */
import * as React from "react";
import { Calendar as CalendarIcon, Clock, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Check } from "lucide-react";
import { format, parse, isValid as isDateValid } from "date-fns";
import { ar, enUS, fr } from "date-fns/locale";
import type { Locale } from "date-fns";

import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/use-translation";

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

function useLocale(): { dfLocale: Locale; isRTL: boolean } {
  const { lang } = useTranslation();
  return React.useMemo(() => {
    const dfLocale = (lang === "ar" ? ar : lang === "fr" ? fr : enUS) as Locale;
    return { dfLocale, isRTL: lang === "ar" };
  }, [lang]);
}

/** Trigger button that visually matches app inputs (h-10, rounded-2xl). */
const triggerCls =
  "w-full h-10 rounded-2xl px-3.5 text-sm outline-none border bg-secondary text-foreground " +
  "hover:bg-secondary/80 transition-colors flex items-center gap-2 text-start " +
  "disabled:opacity-50 disabled:pointer-events-none";

function StepperNumber({
  value,
  onChange,
  min,
  max,
  ariaValue,
  pad = 2,
}: {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  ariaValue: string;
  pad?: number;
}) {
  const wrap = (v: number) => {
    const n = ((v - min) % (max - min + 1) + (max - min + 1)) % (max - min + 1) + min;
    onChange(n);
  };
  return (
    <div className="flex flex-col items-center gap-0.5">
      <button
        type="button"
        aria-label={`+ ${ariaValue}`}
        onClick={() => wrap(value + 1)}
        className="p-0.5 rounded-[10px] text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
      >
        <ChevronUp size={14} />
      </button>
      <input
        type="text"
        inputMode="numeric"
        aria-label={ariaValue}
        value={String(value).padStart(pad, "0")}
        onChange={(e) => {
          const n = parseInt(e.target.value.replace(/\D/g, ""), 10);
          if (!isNaN(n)) onChange(Math.min(max, Math.max(min, n)));
        }}
        className="w-10 text-center text-sm font-semibold rounded-lg bg-muted/60 border border-border py-1 outline-none focus:border-[hsl(var(--foreground)/0.45)]"
      />
      <button
        type="button"
        aria-label={`- ${ariaValue}`}
        onClick={() => wrap(value - 1)}
        className="p-0.5 rounded-[10px] text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
      >
        <ChevronDown size={14} />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* TimePicker — value "HH:mm" (or "HH:mm:00" preserved)                */
/* ------------------------------------------------------------------ */

export function TimePicker({
  value,
  onChange,
  placeholder,
  disabled,
  className,
  testId,
}: {
  value?: string | null;
  onChange: (v: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  testId?: string;
}) {
  const { _ } = useTranslation();
  const { dfLocale, isRTL } = useLocale();
  const keepSeconds = /\d{2}:\d{2}:\d{2}/.test(value || "");

  const parsed = value
    ? parse(value, keepSeconds ? "HH:mm:ss" : "HH:mm", new Date())
    : null;

  const display = parsed && isDateValid(parsed)
    ? format(parsed, "HH:mm")
    : "";

  const apply = (h: number, m: number) => {
    const base = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    onChange(keepSeconds ? `${base}:00` : base);
  };

  const [h, m] = display ? display.split(":").map(Number) : [12, 0];

  const slots: string[] = [];
  for (let hh = 0; hh < 24; hh++) {
    for (let mm = 0; mm < 60; mm += 30) {
      slots.push(`${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`);
    }
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <div className={cn("relative w-full", className)}>
          <button
            type="button"
            disabled={disabled}
            aria-haspopup="dialog"
            aria-label={_("اختر الوقت", "Pick a time", "Choisir l'heure")}
            data-testid={testId}
            className={cn(triggerCls, !display && "text-muted-foreground")}
          >
            <Clock size={15} className="shrink-0 text-muted-foreground" />
            <span className="truncate flex-1" dir="ltr">
              {display || placeholder || _("--:--", "--:--", "--:--")}
            </span>
          </button>
        </div>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={6}
        className="w-auto min-w-[260px] z-[100] rounded-2xl p-3"
        dir={isRTL ? "rtl" : "ltr"}
      >
        {/* steppers */}
        <div className="flex items-center justify-center gap-3 pb-2.5 mb-2.5 border-b border-border">
          <StepperNumber value={h} min={0} max={23} ariaValue={_("ساعة", "Hour", "Heure")} onChange={(v) => apply(v, m)} />
          <span className="text-lg font-bold text-muted-foreground">:</span>
          <StepperNumber value={m} min={0} max={59} ariaValue={_("دقيقة", "Minute", "Minute")} onChange={(v) => apply(h, v)} />
        </div>
        {/* quick slots grid */}
        <div
          className="grid grid-cols-4 gap-1 max-h-44 overflow-y-auto"
          dir="ltr"
          role="listbox"
          aria-label={_("أوقات سريعة", "Quick times", "Heures rapides")}
        >
          {slots.map((s) => {
            const active = display === s;
            return (
              <button
                key={s}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  const [sh, sm] = s.split(":").map(Number);
                  apply(sh, sm);
                }}
                className={cn(
                  "h-8 rounded-[10px] text-xs font-medium transition-colors",
                  active
                    ? "bg-[hsl(var(--foreground))] text-[hsl(var(--background))]"
                    : "text-foreground hover:bg-muted"
                )}
              >
                {s}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/* ------------------------------------------------------------------ */
/* DateTimePicker — value "yyyy-MM-ddTHH:mm"                           */
/* ------------------------------------------------------------------ */

export function DateTimePicker({
  value,
  onChange,
  placeholder,
  disabled,
  className,
  withTime = true,
}: {
  value?: string | null;
  onChange: (v: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  withTime?: boolean;
}) {
  const { _ } = useTranslation();
  const { dfLocale, isRTL } = useLocale();
  const keepSeconds = /T\d{2}:\d{2}:\d{2}/.test(value || "");

  const parsed = React.useMemo(() => {
    if (!value) return null;
    const v = value.slice(0, 16);
    const p = parse(v, "yyyy-MM-dd'T'HH:mm", new Date());
    return isDateValid(p) ? p : null;
  }, [value]);

  const [open, setOpen] = React.useState(false);
  const [draftDate, setDraftDate] = React.useState<Date | undefined>(parsed || undefined);
  const [draftH, setDraftH] = React.useState(parsed ? parsed.getHours() : 12);
  const [draftM, setDraftM] = React.useState(parsed ? parsed.getMinutes() : 0);
  const [month, setMonth] = React.useState<Date>(parsed || new Date());

  // sync drafts from value each time the popover opens
  React.useEffect(() => {
    if (open) {
      const p = value ? parse(value.slice(0, 16), "yyyy-MM-dd'T'HH:mm", new Date()) : null;
      const valid = p && isDateValid(p) ? p : null;
      setDraftDate(valid || undefined);
      setDraftH(valid ? valid.getHours() : 12);
      setDraftM(valid ? valid.getMinutes() : 0);
      setMonth(valid || new Date());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const display = parsed
    ? withTime
      ? format(parsed, isRTL ? "d MMM yyyy · HH:mm" : "d MMM yyyy · HH:mm", { locale: dfLocale })
      : format(parsed, "d MMM yyyy", { locale: dfLocale })
    : "";

  const confirm = () => {
    const d = draftDate || new Date();
    const base = format(
      new Date(d.getFullYear(), d.getMonth(), d.getDate(), draftH, draftM),
      "yyyy-MM-dd'T'HH:mm"
    );
    onChange(keepSeconds ? `${base}:00` : base);
    setOpen(false);
  };

  const clear = () => {
    onChange("");
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <div className={cn("relative w-full", className)}>
          <button
            type="button"
            disabled={disabled}
            aria-haspopup="dialog"
            aria-label={_("اختر التاريخ والوقت", "Pick date and time", "Choisir date et heure")}
            className={cn(triggerCls, !display && "text-muted-foreground")}
          >
            <CalendarIcon size={15} className="shrink-0 text-muted-foreground" />
            <span className="truncate flex-1" dir={display && !isRTL ? "ltr" : undefined}>
              {display || placeholder || _("اختر تاريخاً...", "Pick a date...", "Choisir une date...")}
            </span>
          </button>
        </div>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={6}
        className="w-auto p-3 z-[100] rounded-2xl"
        dir={isRTL ? "rtl" : "ltr"}
        aria-label={_("تحديد التاريخ والوقت", "Set date and time", "Définir date et heure")}
      >
        {/* month nav */}
        <div className="flex items-center justify-between mb-1.5">
          <button
            type="button"
            aria-label={_("الشهر السابق", "Previous month", "Mois précédent")}
            onClick={() => setMonth((mm) => new Date(mm.getFullYear(), mm.getMonth() - 1, 1))}
            className="p-1.5 rounded-[10px] text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            {isRTL ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          </button>
          <span className="text-sm font-semibold capitalize">
            {format(month, "MMMM yyyy", { locale: dfLocale })}
          </span>
          <button
            type="button"
            aria-label={_("الشهر التالي", "Next month", "Mois suivant")}
            onClick={() => setMonth((mm) => new Date(mm.getFullYear(), mm.getMonth() + 1, 1))}
            className="p-1.5 rounded-[10px] text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            {isRTL ? <ChevronLeft size={15} /> : <ChevronRight size={15} />}
          </button>
        </div>

        {/* calendar with keyed transition */}
        <div key={format(month, "yyyy-MM")} className="animate-in fade-in slide-in-from-bottom-1 duration-200">
          <Calendar
            mode="single"
            selected={draftDate}
            month={month}
            onMonthChange={setMonth}
            onSelect={(d) => d && setDraftDate(d)}
            locale={dfLocale}
            dir={isRTL ? "rtl" : "ltr"}
            className="p-0 bg-transparent"
            classNames={{
              month: "flex flex-col gap-2",
            }}
          />
        </div>

        {/* time row + footer */}
        {withTime && (
          <div className="flex items-center justify-center gap-3 py-2.5 border-t border-border mt-1">
            <Clock size={15} className="text-muted-foreground" />
            <StepperNumber value={draftH} min={0} max={23} ariaValue={_("ساعة", "Hour", "Heure")} onChange={setDraftH} />
            <span className="text-lg font-bold text-muted-foreground">:</span>
            <StepperNumber value={draftM} min={0} max={59} ariaValue={_("دقيقة", "Minute", "Minute")} onChange={setDraftM} />
          </div>
        )}

        <div className="flex items-center gap-2 pt-2 border-t border-border mt-1">
          <button
            type="button"
            onClick={clear}
            className="h-9 px-3 rounded-[10px] text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            {_("مسح", "Clear", "Effacer")}
          </button>
          <button
            type="button"
            onClick={confirm}
            aria-label={_("تأكيد", "Confirm", "Confirmer")}
            className="h-9 flex-1 rounded-[10px] text-xs font-semibold bg-[hsl(var(--foreground))] text-[hsl(var(--background))] hover:opacity-90 transition-colors flex items-center justify-center gap-1.5"
          >
            <Check size={14} />
            {_("تأكيد", "Confirm", "Confirmer")}
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

