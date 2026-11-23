import type { ReactNode } from "react";
import { Plus } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { Layout } from "@/components/ui/glass-icons";
import { useTranslation } from "@/hooks/use-translation";
import { Switch } from "@/components/ui/switch";
import { TextureButton as Button } from "@/components/ui/texture-button";
import { SectionCard, SettingRow, GoldenDroxBadge } from "@/components/dashboard";
import { useGuildPlan } from "@/hooks/useGuildPlan";
import { useGate, useFreeLimit } from "@/hooks/use-premium-gates";

interface RuleBase { id: string; enabled: boolean; channels: string[] }

interface RuleListProps<T extends RuleBase> {
  systemTitle: string;
  systemDescription: string;
  enabled: boolean;
  onToggleSystem: (v: boolean) => void;
  rulesTitle: string;
  rules: T[];
  channelName: (id: string) => string;
  renderBadge: (rule: T) => ReactNode;
  renderTitle: (rule: T) => ReactNode;
  /** Optional second scope row — e.g. who the rule responds to (roles). */
  renderTargets?: (rule: T) => ReactNode;
  onToggleRule: (id: string, v: boolean) => void;
  onEdit: (rule: T) => void;
  onDelete: (id: string) => void;
  onNew: () => void;
  readOnly: boolean;
}


export function RuleList<T extends RuleBase>({
  systemTitle, systemDescription, enabled, onToggleSystem,
  rulesTitle, rules, channelName, renderBadge, renderTitle, renderTargets,
  onToggleRule, onEdit, onDelete, onNew, readOnly,
}: RuleListProps<T>) {
  const { _ } = useTranslation();
  const { hasProAccess, loading: planLoading } = useGuildPlan();
  const FREE_RULE_LIMIT = useFreeLimit("autosystems.rules", 2, "autosystems");
  const atRuleLimit = !planLoading && !hasProAccess && rules.length >= FREE_RULE_LIMIT;

  return (
    <div className="space-y-6">
      <SectionCard>
        <SettingRow label={systemTitle} hint={systemDescription}>
          <Switch checked={enabled} onCheckedChange={onToggleSystem} disabled={readOnly} />
        </SettingRow>
      </SectionCard>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-sm text-foreground">{rulesTitle}</h3>
          {!readOnly && (
            <div className="flex items-center gap-2">
              {atRuleLimit && (
                <GoldenDroxBadge
                  feature={_(
                    `أكثر من ${FREE_RULE_LIMIT} قواعد — ${systemTitle}`,
                    `More than ${FREE_RULE_LIMIT} rules — ${rulesTitle}`
                  )}
                />
              )}
              <Button
                onClick={onNew}
                disabled={atRuleLimit}
                className="h-9 gap-1.5 rounded-[10px] px-4 bg-[hsl(var(--foreground))] text-[hsl(var(--background))] font-semibold cursor-pointer hover:opacity-90 active:scale-[0.97] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Plus className="w-4 h-4" />
                {_("إضافة قاعدة جديدة", "New Rule")}
              </Button>
            </div>
          )}
        </div>

        {rules.length === 0 ? (
          <div className="p-10 rounded-2xl border border-dashed border-white/10 text-center" style={{ background: "hsl(var(--card))" }}>
            <Layout className="w-10 h-10 mx-auto text-muted-foreground opacity-50" />
            <p className="text-xs text-muted-foreground mt-3">{_("لا توجد أي قواعد مضافة حالياً.", "No rules configured yet.")}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {rules.map((rule) => (
              <div key={rule.id} className="p-5 rounded-2xl flex flex-col justify-between space-y-4 relative border border-white/5" style={{ background: "hsl(var(--card))" }}>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    {renderBadge(rule)}
                    <Switch checked={rule.enabled} onCheckedChange={(v) => onToggleRule(rule.id, v)} disabled={readOnly} />
                  </div>
                  <h4 className="font-bold text-xs truncate text-foreground">{renderTitle(rule)}</h4>
                  <div className="text-[11px] text-muted-foreground">
                    {_("القنوات المستهدفة:", "Target Channels:")}{" "}
                    <span className="font-semibold text-foreground/80">
                      {rule.channels.length === 0 ? _("جميع القنوات", "All channels") : rule.channels.map(channelName).join(", ")}
                    </span>
                  </div>
                  {renderTargets && <div>{renderTargets(rule)}</div>}
                </div>
                {!readOnly && (
                  <div className="flex justify-end gap-2 pt-2 border-t border-white/5">
                    <Button onClick={() => onEdit(rule)} className="h-8 px-3 rounded-[10px] bg-white/5 hover:bg-white/10 text-foreground text-xs font-semibold cursor-pointer">{_("تعديل", "Edit")}</Button>
                    <Button onClick={() => onDelete(rule.id)} className="h-8 px-3 rounded-[10px] bg-red-600/15 hover:bg-red-600/30 text-red-400 text-xs font-semibold cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
