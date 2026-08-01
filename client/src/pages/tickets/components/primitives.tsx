import { useState, type ReactNode } from "react";
import { ChevronDown, X } from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { Switch } from "@/components/ui/switch";
import { BUTTON_STYLES } from "../constants"; // A collapsible sub-panel (replaces the hand-rolled accordion cards). Optional
// header switch mirrors the original "toggle + expand" pattern.
export function Collapsible({
  icon,
  title,
  hint,
  defaultOpen = false,
  toggle,
  children,
}: {
  icon: ReactNode;
  title: string;
  hint?: string;
  defaultOpen?: boolean;
  toggle?: {
    checked: boolean;
    onChange: (v: boolean) => void;
    disabled?: boolean;
  };
  children: ReactNode;
}) {
  const { isDark, colors } = useAppTheme();
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{ background: colors.card, border: `1px solid ${colors.border}` }}
    >
      {" "}
      <div
        className={`p-5 flex items-center justify-between cursor-pointer ${isAr ? "flex-row-reverse" : ""}`}
        onClick={() => setOpen(!open)}
      >
        {" "}
        <div
          className={`flex items-center gap-3 ${isAr ? "flex-row-reverse" : ""}`}
        >
          {" "}
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              background: isDark
                ? "rgba(255,255,255,0.06)"
                : "rgba(0,0,0,0.05)",
              color: colors.sub,
            }}
          >
            {" "}
            {icon}{" "}
          </div>{" "}
          <div className={isAr ? "text-right" : "text-left"}>
            {" "}
            <p className="text-sm font-medium" style={{ color: colors.text }}>
              {title}
            </p>{" "}
            {hint && (
              <p className="text-[10px]" style={{ color: colors.sub }}>
                {hint}
              </p>
            )}{" "}
          </div>{" "}
        </div>{" "}
        <div className="flex items-center gap-2">
          {" "}
          {toggle && (
            <Switch
              checked={toggle.checked}
              disabled={toggle.disabled}
              onCheckedChange={toggle.onChange}
              onClick={(e) => e.stopPropagation()}
            />
          )}{" "}
          <ChevronDown
            className="w-4 h-4 transition-transform"
            style={{
              color: colors.sub,
              transform: open ? "rotate(180deg)" : "rotate(0deg)",
            }}
          />{" "}
        </div>{" "}
      </div>{" "}
      {open && (
        <div
          className="px-5 pb-5 space-y-4"
          style={{ borderTop: `1px solid ${colors.border}` }}
        >
          {" "}
          <div className="h-2" /> {children}{" "}
        </div>
      )}{" "}
    </div>
  );
} // Add-a-role dropdown + removable chips. Replaces the repeated claim/mention
// role blocks.
export function RoleChipSelect({
  roles,
  selectedIds,
  onChange,
  addPlaceholder,
  emptyHint,
  disabled,
}: {
  roles: { id: string; name: string }[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  addPlaceholder: string;
  emptyHint?: string;
  disabled?: boolean;
}) {
  const { isDark, colors } = useAppTheme();
  const options: SelectOption[] = roles
    .filter((r) => !selectedIds.includes(r.id))
    .map((r) => ({ value: r.id, label: r.name }));
  return (
    <div className="space-y-3">
      {" "}
      <CustomSelect
        value=""
        onChange={(v) => {
          if (v && !selectedIds.includes(v)) onChange([...selectedIds, v]);
        }}
        options={options}
        placeholder={addPlaceholder}
        disabled={disabled}
      />{" "}
      {selectedIds.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {" "}
          {selectedIds.map((id) => {
            const role = roles.find((r) => r.id === id);
            return (
              <div
                key={id}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium"
                style={{
                  background: isDark
                    ? "rgba(255,255,255,0.08)"
                    : "rgba(0,0,0,0.06)",
                  color: colors.text,
                }}
              >
                {" "}
                {role?.name || id}{" "}
                {!disabled && (
                  <button
                    type="button"
                    onClick={() =>
                      onChange(selectedIds.filter((x) => x !== id))
                    }
                    className="text-red-400 hover:text-red-500 ml-1"
                  >
                    {" "}
                    <X className="w-3 h-3" />{" "}
                  </button>
                )}{" "}
              </div>
            );
          })}{" "}
        </div>
      ) : (
        emptyHint && (
          <p className="text-xs" style={{ color: colors.sub }}>
            {emptyHint}
          </p>
        )
      )}{" "}
    </div>
  );
} // The 4-swatch Discord button-style picker (Primary/Secondary/Success/Danger).
export function ButtonStylePicker({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  const { isDark, colors } = useAppTheme();
  return (
    <div className="grid grid-cols-4 gap-2">
      {" "}
      {BUTTON_STYLES.map((s) => {
        const active = (value || "Primary") === s.id;
        return (
          <button
            key={s.id}
            type="button"
            disabled={disabled}
            onClick={() => onChange(s.id)}
            className="h-9 rounded-xl text-[10px] font-bold transition-all"
            style={
              active
                ? {
                    border: `2px solid ${s.hex}`,
                    background: s.hex + "22",
                    color: colors.text,
                  }
                : {
                    border: `1px solid ${colors.border}`,
                    background: isDark ? "rgba(0,0,0,0.2)" : "transparent",
                    color: colors.sub,
                  }
            }
          >
            {" "}
            <span className="flex items-center justify-center gap-1.5">
              {" "}
              <span
                className="w-2 h-2 rounded-full"
                style={{ background: s.hex }}
              />{" "}
              {s.id}{" "}
            </span>{" "}
          </button>
        );
      })}{" "}
    </div>
  );
} // Renders a Discord custom-emoji image or a native emoji glyph.
export function EmojiGlyph({
  emoji,
  size = 20,
}: {
  emoji: string;
  size?: number;
}) {
  if (emoji && emoji.includes(":")) {
    const id = emoji.split(":")[2]?.replace(">", "");
    const ext = emoji.startsWith("<a:") ? "gif" : "png";
    return (
      <img
        src={`https://cdn.discordapp.com/emojis/${id}.${ext}?size=32`}
        className="object-contain"
        style={{ width: size, height: size }}
        alt="emoji"
      />
    );
  }
  return <span style={{ fontSize: size * 0.9 }}>{emoji || "🎫"}</span>;
}
export function FieldLabel({ children }: { children: ReactNode }) {
  const { colors } = useAppTheme();
  return (
    <label className="text-[10px] block" style={{ color: colors.sub }}>
      {children}
    </label>
  );
}
