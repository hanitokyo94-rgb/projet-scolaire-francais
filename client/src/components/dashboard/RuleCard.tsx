import { type ReactNode } from "react";
import { Trash2 } from "@/components/ui/glass-icons";
import { Pencil } from "@/components/ui/glass-icons";
import { Switch } from "@/components/ui/switch";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { SectionCard } from "@/components/ui/section-card"; // The three near-identical rule cards in AutoSystems (line / reaction / reply).
// A colored badge, a title, a subtitle line, an enable toggle, and edit/delete.
export interface RuleBadge {
  label: string;
  color: string; // any CSS color; rendered as a tinted pill
}
interface RuleCardProps {
  title: string;
  subtitle?: ReactNode;
  badge?: RuleBadge;
  enabled: boolean;
  onToggle: (next: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
  readOnly?: boolean;
}
export function RuleCard({
  title,
  subtitle,
  badge,
  enabled,
  onToggle,
  onEdit,
  onDelete,
  readOnly,
}: RuleCardProps) {
  const { colors } = useAppTheme();
  const { t } = useTranslation();
  return (
    <SectionCard className="flex flex-col justify-between gap-4 h-full">
      {" "}
      <div className="space-y-2">
        {" "}
        <div className="flex items-center justify-between gap-2">
          {" "}
          {badge ? (
            <span
              className="px-2 py-0.5 rounded text-[10px] font-bold"
              style={{ background: `${badge.color}20`, color: badge.color }}
            >
              {" "}
              {badge.label}{" "}
            </span>
          ) : (
            <span />
          )}{" "}
          <Switch
            checked={enabled}
            onCheckedChange={onToggle}
            disabled={readOnly}
          />{" "}
        </div>{" "}
        <h4
          className="font-bold text-xs truncate"
          style={{ color: colors.text }}
        >
          {" "}
          {title}{" "}
        </h4>{" "}
        {subtitle && (
          <div className="text-[11px]" style={{ color: colors.sub }}>
            {" "}
            {subtitle}{" "}
          </div>
        )}{" "}
      </div>{" "}
      {!readOnly && (
        <div
          className="flex justify-end gap-2 pt-2"
          style={{ borderTop: `1px solid ${colors.border}` }}
        >
          {" "}
          <button
            onClick={onEdit}
            className="h-8 px-3 rounded-[10px] text-xs font-semibold flex items-center gap-1.5 transition-colors"
            style={{
              background: "hsl(var(--foreground) / 0.1)",
              color: "hsl(var(--foreground))",
            }}
          >
            {" "}
            <Pencil className="w-3.5 h-3.5" /> {t("edit")}{" "}
          </button>{" "}
          <button
            onClick={onDelete}
            className="h-8 px-3 rounded-[10px] text-xs font-semibold text-red-400 transition-colors"
            style={{ background: "rgba(239,68,68,0.12)" }}
          >
            {" "}
            <Trash2 className="w-3.5 h-3.5" />{" "}
          </button>{" "}
        </div>
      )}{" "}
    </SectionCard>
  );
}
