import { ChevronDown, X } from "lucide-react";
import { useRef, useState, useEffect } from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { roleColor, type Role } from "../constants";
function RoleTag({ role, onRemove }: { role: Role; onRemove?: () => void }) {
  const color = roleColor(role.color);
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold"
      style={{
        background: `${color}20`,
        color,
        border: `1px solid ${color}40`,
      }}
    >
      {" "}
      {role.name}{" "}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="opacity-60 hover:opacity-100 transition-opacity"
        >
          {" "}
          <X className="w-3 h-3" />{" "}
        </button>
      )}{" "}
    </span>
  );
}
export function RolePicker({
  allRoles,
  selectedIds,
  onChange,
  placeholder,
  disabled,
}: {
  allRoles: Role[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const { isDark, colors } = useAppTheme();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const filtered = allRoles.filter(
    (r) =>
      !selectedIds.includes(r.id) &&
      r.name.toLowerCase().includes(search.toLowerCase()) &&
      r.name !== "@everyone",
  );
  const selected = allRoles.filter((r) => selectedIds.includes(r.id));
  const toggle = (id: string) => {
    if (selectedIds.includes(id)) onChange(selectedIds.filter((x) => x !== id));
    else onChange([...selectedIds, id]);
  };
  return (
    <div ref={ref} className="relative">
      {" "}
      <div
        className="min-h-[42px] rounded-xl px-3 py-2 flex flex-wrap gap-1.5 items-center transition-all"
        style={{
          background: isDark ? "rgba(0,0,0,0.2)" : "#f5f5f5",
          border: `1px solid ${open ? colors.text + "50" : colors.border}`,
          cursor: disabled ? "default" : "pointer",
          opacity: disabled ? 0.6 : 1,
        }}
        onClick={() => !disabled && setOpen((o) => !o)}
      >
        {" "}
        {selected.length === 0 && (
          <span className="text-xs" style={{ color: colors.sub }}>
            {placeholder || t("select_a_role")}
          </span>
        )}{" "}
        {selected.map((role) => (
          <RoleTag
            key={role.id}
            role={role}
            onRemove={
              disabled
                ? undefined
                : (e?: any) => {
                    e?.stopPropagation?.();
                    toggle(role.id);
                  }
            }
          />
        ))}{" "}
        {!disabled && (
          <ChevronDown
            className="w-3.5 h-3.5 ml-auto shrink-0 transition-transform"
            style={{
              color: colors.sub,
              transform: open ? "rotate(180deg)" : "rotate(0deg)",
            }}
          />
        )}{" "}
      </div>{" "}
      {open && !disabled && (
        <div
          className="absolute z-50 mt-1.5 left-0 right-0 rounded-2xl overflow-hidden shadow-2xl"
          style={{
            background: colors.card,
            border: `1px solid ${colors.border}`,
          }}
        >
          {" "}
          <div className="p-2">
            {" "}
            <input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("search_for_a_role")}
              className="w-full h-8 rounded-lg px-3 text-xs outline-none"
              style={{
                background: isDark ? "rgba(0,0,0,0.3)" : "#f0f0f0",
                color: colors.text,
              }}
            />{" "}
          </div>{" "}
          <div className="max-h-48 overflow-y-auto pb-2">
            {" "}
            {filtered.length === 0 ? (
              <p
                className="text-xs text-center py-4"
                style={{ color: colors.sub }}
              >
                {t("no_roles_found")}
              </p>
            ) : (
              filtered.map((role) => (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => {
                    toggle(role.id);
                    setSearch("");
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-left transition-all text-xs font-medium"
                  style={{ color: colors.text }}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.background = isDark
                      ? "rgba(255,255,255,0.05)"
                      : "rgba(0,0,0,0.04)")
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.background = "transparent")
                  }
                >
                  {" "}
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ background: roleColor(role.color) }}
                  />{" "}
                  {role.name}{" "}
                </button>
              ))
            )}{" "}
          </div>{" "}
        </div>
      )}{" "}
    </div>
  );
}
