import { Trophy, Award, Plus, Trash2 } from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { SectionCard } from "@/components/dashboard";
import { CustomSelect } from "@/components/ui/custom-select";
import { FieldLabel } from "../primitives";
import type { StepProps } from "./types";

export function PointsStep({ config, setConfig, roles, readOnly }: StepProps) {
  const { isDark, colors } = useAppTheme();
  const { isAr, _ } = useTranslation();
  const ps = config.pointsSystem || { enabled: false, claimPoints: 1, rewards: [] };
  const inputClass = `h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`;

  const setPs = (patch: Partial<typeof ps>) => setConfig((c) => ({ ...c, pointsSystem: { ...c.pointsSystem, ...patch } }));

  return (
    <SectionCard>
      <div className="flex items-center justify-between">
        <Switch checked={ps.enabled || false} disabled={readOnly} onCheckedChange={(v) => setPs({ enabled: v })} />
        <div className={`flex items-center gap-3 ${isAr ? "" : "flex-row-reverse"}`}>
          <div className={isAr ? "text-right" : "text-left"}>
            <h3 className="font-medium text-sm">{_("نظام النقاط", "Points System")}</h3>
            <p className="text-xs" style={{ color: colors.sub }}>{_("احسب نقاط فريق الدعم تلقائياً", "Track support staff points automatically")}</p>
          </div>
          <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)" }}>
            <Trophy className="w-4 h-4" style={{ color: colors.sub }} />
          </div>
        </div>
      </div>

      {ps.enabled && (
        <>
          <div className="space-y-2 mt-4" style={{ borderTop: `1px solid ${colors.border}`, paddingTop: 12 }}>
            <FieldLabel>{_("نقاط لكل استلام", "Points per claim")}</FieldLabel>
            <Input type="number" min={1} max={100} value={ps.claimPoints || 1} disabled={readOnly} onChange={(e) => setPs({ claimPoints: parseInt(e.target.value) || 1 })} className={`${inputClass} h-11`} />
            <p className="text-[10px]" style={{ color: colors.sub }}>{_("عند إلغاء الاستلام تُخصم نفس النقاط", "Points are deducted when unclaiming")}</p>
          </div>

          <div className="space-y-3 mt-3" style={{ borderTop: `1px solid ${colors.border}`, paddingTop: 12 }}>
            <div className="flex items-center justify-between">
              {!readOnly && (
                <button type="button" onClick={() => setPs({ rewards: [...(ps.rewards || []), { points: 10, roleId: "" }] })} className="flex items-center gap-1.5 h-8 rounded-xl px-3 text-xs font-semibold" style={{ background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.06)", color: colors.text }}>
                  <Plus className="w-3 h-3" />
                  {_("إضافة مكافأة", "Add Reward")}
                </button>
              )}
              <div className={`flex items-center gap-2 ${isAr ? "" : "flex-row-reverse"}`}>
                <div className={isAr ? "text-right" : "text-left"}>
                  <p className="font-medium text-sm">{_("مكافآت الترقية", "Rank Rewards")}</p>
                  <p className="text-[10px]" style={{ color: colors.sub }}>{_("رتبة تُعطى عند وصول لعدد نقاط", "Role given at point threshold")}</p>
                </div>
                <Award className="w-4 h-4" style={{ color: colors.sub }} />
              </div>
            </div>

            {(ps.rewards || []).length === 0 && (
              <p className="text-center text-xs py-4" style={{ color: colors.sub }}>{_("لا توجد مكافآت. اضغط إضافة.", "No rewards yet.")}</p>
            )}

            {(ps.rewards || []).map((reward, ri) => (
              <div key={ri} className="p-4 rounded-xl space-y-3" style={{ background: isDark ? "rgba(0,0,0,0.15)" : "rgba(0,0,0,0.03)", border: `1px solid ${colors.border}` }}>
                <div className="flex items-center justify-between">
                  {!readOnly && (
                    <button type="button" className="text-red-500/50 hover:text-red-500" onClick={() => setPs({ rewards: ps.rewards.filter((_r, idx) => idx !== ri) })}>
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                  <span className="text-[10px] font-bold" style={{ color: colors.sub }}>{isAr ? `مكافأة ${ri + 1}` : `Reward ${ri + 1}`}</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <FieldLabel>{_("عدد النقاط", "Points Threshold")}</FieldLabel>
                    <Input type="number" min={1} value={reward.points || 10} disabled={readOnly} onChange={(e) => setPs({ rewards: ps.rewards.map((r, idx) => idx === ri ? { ...r, points: parseInt(e.target.value) || 10 } : r) })} className={inputClass} />
                  </div>
                  <div className="space-y-1.5">
                    <FieldLabel>{_("الرتبة المعطاة", "Role to Give")}</FieldLabel>
                    <CustomSelect value={reward.roleId || ""} disabled={readOnly} onChange={(v) => setPs({ rewards: ps.rewards.map((r, idx) => idx === ri ? { ...r, roleId: v } : r) })} placeholder={_("اختر رتبة", "Select role")} options={roles.map((r) => ({ value: r.id, label: r.name }))} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </SectionCard>
  );
}
