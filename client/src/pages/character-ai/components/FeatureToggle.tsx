import { ORANGE } from "../constants";
import type { AppColors } from "@/lib/use-app-theme";
export default function FeatureToggle({
  icon: Icon,
  label,
  desc,
  enabled,
  onChange,
  colors,
}: {
  icon: any;
  label: string;
  desc: string;
  enabled: boolean;
  onChange: (v: boolean) => void;
  colors: AppColors;
}) {
  return (
    <div className="flex items-center gap-3 py-1">
      {" "}
      <span
        className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
        style={{ background: enabled ? ORANGE + "18" : "rgba(0,0,0,0.06)" }}
      >
        {" "}
        <Icon
          className="w-4 h-4"
          style={{ color: enabled ? ORANGE : colors.sub }}
        />{" "}
      </span>{" "}
      <div className="flex-1">
        {" "}
        <p className="text-sm font-medium" style={{ color: colors.text }}>
          {label}
        </p>{" "}
        <p className="text-xs" style={{ color: colors.sub }}>
          {desc}
        </p>{" "}
      </div>{" "}
      <button
        type="button"
        onClick={() => onChange(!enabled)}
        className="relative w-10 h-5.5 rounded-full transition-all flex-shrink-0"
        style={{
          width: 40,
          height: 22,
          background: enabled ? ORANGE : colors.border,
          transition: "background 0.2s",
        }}
      >
        {" "}
        <span
          className="absolute top-0.5 rounded-full transition-all"
          style={{
            width: 18,
            height: 18,
            background: "white",
            boxShadow: "0 1px 4px rgba(0,0,0,0.2)",
            left: enabled ? 20 : 2,
            transition: "left 0.2s",
          }}
        />{" "}
      </button>{" "}
    </div>
  );
}
