import { X } from "lucide-react";
import { CustomSelect } from "@/components/ui/custom-select";
import { useTranslation } from "@/hooks/use-translation";
import type { Entity } from "../../types";

type PillVariant = "default" | "green" | "red" | "muted";

const PILL_CLASSES: Record<PillVariant, string> = {
  // Brand via CSS variable — never a hardcoded hex.
  default:
    "bg-[hsl(var(--foreground)/0.1)] border-[hsl(var(--foreground)/0.25)] text-[hsl(var(--foreground))]",
  green: "bg-emerald-500/10 border-emerald-500/25 text-emerald-400",
  red: "bg-red-500/10 border-red-500/25 text-red-400",
  muted: "bg-secondary border-card-border text-muted-foreground",
};

export function RolePill({
  id,
  name,
  onRemove,
  variant = "default",
  readOnly,
}: {
  id: string;
  name?: string;
  onRemove: () => void;
  variant?: PillVariant;
  readOnly?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border text-xs font-semibold ${PILL_CLASSES[variant]}`}
    >
      @{name ?? id}
      {!readOnly && (
        <button
          type="button"
          onClick={onRemove}
          className="opacity-50 hover:opacity-100 transition-opacity ms-0.5 leading-none"
        >
          <X className="w-2.5 h-2.5" strokeWidth={2.5} />
        </button>
      )}
    </span>
  );
}

export function MultiRolePicker({
  label,
  desc,
  roles,
  selected,
  onChange,
  variant = "default",
  readOnly,
}: {
  label: string;
  desc?: string;
  roles: Entity[];
  selected: string[];
  onChange: (ids: string[]) => void;
  variant?: PillVariant;
  readOnly?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <div className="space-y-2">
      <div>
        <label className="text-[11px] font-semibold text-foreground block">{label}</label>
        {desc && <p className="text-[10px] text-muted-foreground mt-0.5">{desc}</p>}
      </div>
      {!readOnly && (
        <CustomSelect
          value=""
          onChange={(val) => {
            if (val && !selected.includes(val)) onChange([...selected, val]);
          }}
          placeholder={t("add_role")}
          options={roles
            .filter((r) => !selected.includes(r.id))
            .map((r) => ({ value: r.id, label: r.name }))}
        />
      )}
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selected.map((rId) => {
            const r = (roles ?? []).find((x) => x.id === rId);
            return (
              <RolePill
                key={rId}
                id={rId}
                name={r?.name}
                variant={variant}
                onRemove={() => onChange(selected.filter((id) => id !== rId))}
                readOnly={readOnly}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
