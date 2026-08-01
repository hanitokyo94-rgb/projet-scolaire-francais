import { CustomSelect } from "@/components/ui/custom-select";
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
  variant?: "default" | "green" | "red" | "muted";
  readOnly?: boolean;
}) {
  const cls = {
    default: "bg-[#006bff]/10 border-[#006bff]/25 text-[#006bff]",
    green: "bg-emerald-500/10 border-emerald-500/25 text-emerald-400",
    red: "bg-red-500/10 border-red-500/25 text-red-400",
    muted: "bg-secondary border-card-border text-muted-foreground",
  }[variant];
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border text-xs font-semibold ${cls}`}
    >
      {" "}
      @{name ?? id}{" "}
      {!readOnly && (
        <button
          type="button"
          onClick={onRemove}
          className="opacity-50 hover:opacity-100 transition-opacity ml-0.5 leading-none"
        >
          {" "}
          <svg
            width="8"
            height="8"
            viewBox="0 0 8 8"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          >
            {" "}
            <path d="M1 1l6 6M7 1l-6 6" />{" "}
          </svg>{" "}
        </button>
      )}{" "}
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
  isAr,
  readOnly,
}: {
  label: string;
  desc?: string;
  roles: { id: string; name: string }[];
  selected: string[];
  onChange: (ids: string[]) => void;
  variant?: "default" | "green" | "red" | "muted";
  isAr?: boolean;
  readOnly?: boolean;
}) {
  return (
    <div className="space-y-2">
      {" "}
      <div>
        {" "}
        <label className="text-[11px] font-semibold text-foreground block">
          {label}
        </label>{" "}
        {desc && (
          <p className="text-[10px] text-muted-foreground mt-0.5">{desc}</p>
        )}{" "}
      </div>{" "}
      {!readOnly && (
        <CustomSelect
          value=""
          onChange={(val) => {
            if (val && !selected.includes(val)) onChange([...selected, val]);
          }}
          placeholder={isAr ? "إضافة رتبة..." : "Add role..."}
          options={roles
            .filter((r) => !selected.includes(r.id))
            .map((r) => ({ value: r.id, label: r.name }))}
        />
      )}{" "}
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {" "}
          {selected.map((rId) => {
            const r = roles.find((x) => x.id === rId);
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
          })}{" "}
        </div>
      )}{" "}
    </div>
  );
}
