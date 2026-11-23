import { useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select"; // "chip list + adder" repeated ~9× in AutoSystems (channels, roles, keywords…).
// Two adder modes:
// - options given → pick from a CustomSelect dropdown (already-added filtered out)
// - options absent → free-text input, Enter to add
interface TagMultiSelectProps {
  value: string[];
  onChange: (next: string[]) => void;
  options?: SelectOption[];
  labelFor?: (val: string) => string;
  placeholder?: string;
  emptyLabel?: string;
  disabled?: boolean;
}
export function TagMultiSelect({
  value,
  onChange,
  options,
  labelFor,
  placeholder,
  emptyLabel,
  disabled,
}: TagMultiSelectProps) {
  const { colors } = useAppTheme();
  const { t } = useTranslation();
  const [draft, setDraft] = useState("");
  const add = (val: string) => {
    const v = val.trim();
    if (v && !value.includes(v)) onChange([...value, v]);
  };
  const remove = (val: string) => onChange(value.filter((v) => v !== val));
  const optionLabel = (val: string) =>
    labelFor?.(val) ?? options?.find((o) => o.value === val)?.label ?? val;
  const freeText = !options;
  return (
    <div className="space-y-2">
      {" "}
      <div
        className="flex flex-wrap gap-1.5 min-h-[40px] p-2.5 rounded-xl"
        style={{
          background: "hsl(var(--foreground) / 0.03)",
          border: `1px solid ${colors.border}`,
        }}
      >
        {" "}
        {value.length === 0 ? (
          <span
            className="text-[11px] self-center px-1"
            style={{ color: colors.sub }}
          >
            {" "}
            {emptyLabel ?? t("nothing_added_yet")}{" "}
          </span>
        ) : (
          value.map((val) => (
            <span
              key={val}
              className="flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium"
              style={{
                background: "hsl(var(--foreground) / 0.12)",
                color: "hsl(var(--foreground))",
              }}
            >
              {" "}
              {optionLabel(val)}{" "}
              {!disabled && (
                <button
                  type="button"
                  onClick={() => remove(val)}
                  className="hover:opacity-70 transition-opacity"
                  aria-label={t("remove")}
                >
                  {" "}
                  <X className="w-3 h-3" />{" "}
                </button>
              )}{" "}
            </span>
          ))
        )}{" "}
      </div>{" "}
      {!disabled &&
        (freeText ? (
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && draft.trim()) {
                e.preventDefault();
                add(draft);
                setDraft("");
              }
            }}
            placeholder={placeholder ?? t("type_and_press_enter")}
            className="w-full rounded-xl px-3.5 py-2.5 text-sm outline-none"
            style={{
              background: "hsl(var(--foreground) / 0.03)",
              border: `1px solid ${colors.border}`,
              color: colors.text,
            }}
          />
        ) : (
          <CustomSelect
            value=""
            onChange={add}
            placeholder={placeholder ?? t("add")}
            options={options.filter((o) => !value.includes(o.value))}
            emptyLabel={emptyLabel}
          />
        ))}{" "}
    </div>
  );
}
