import { Plus } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { Trophy } from "@/components/ui/glass-icons";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { BRAND_ORANGE } from "@/lib/brand";
import { useTranslation } from "@/hooks/use-translation";
import { useAppTheme } from "@/lib/use-app-theme";
import { GoldenDroxBadge } from "@/components/dashboard";
import { useGuildPlan } from "@/hooks/useGuildPlan";
import { useGate, useFreeLimit } from "@/hooks/use-premium-gates";

// Free plan may add up to 2 reward roles; PRO/MAX unlimited.

export function RewardsTab({
  settings,
  filteredRoles,
  cardStyle,
  selectStyle,
  inputStyle,
  addRewardRole,
  updateRewardRole,
  removeRewardRole,
}: any) {
  const { lang, t } = useTranslation();
  const { colors } = useAppTheme();
  const { hasProAccess, loading: planLoading } = useGuildPlan();
  const FREE_REWARD_ROLES = useFreeLimit("level.rewardRoles", 2, "level");
  const atRewardLimit = !planLoading && !hasProAccess && settings.rewardRoles.length >= FREE_REWARD_ROLES;
  return (
    <>
      {" "}
      <div
        className={`flex items-center justify-between ${lang === "ar" ? "flex-row-reverse" : ""}`}
      >
        {" "}
        <p className="text-sm font-medium">
          {settings.rewardRoles.length} {t("reward_roles_added")}
        </p>{" "}
        <div className={`flex items-center gap-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
          {atRewardLimit && (
            <GoldenDroxBadge
              feature={lang === "ar" ? `أكثر من ${FREE_REWARD_ROLES} أدوار مكافأة — بريميوم فقط` : `More than ${FREE_REWARD_ROLES} reward roles — Premium only`}
            />
          )}
          <button
            onClick={addRewardRole}
            disabled={atRewardLimit}
            className="flex items-center gap-2 px-4 py-2 rounded-[10px] text-xs font-medium text-brand-foreground transition-all hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ background: BRAND_ORANGE }}
          >
            {" "}
            <Plus className="w-3.5 h-3.5" /> {t("add_role")}{" "}
          </button>
        </div>{" "}
      </div>{" "}
      {settings.rewardRoles.length === 0 && (
        <div
          className="p-8 rounded-2xl text-center space-y-2"
          style={cardStyle}
        >
          {" "}
          <Trophy
            className="w-8 h-8 mx-auto"
            style={{ color: colors.sub }}
          />{" "}
          <p className="text-sm" style={{ color: colors.sub }}>
            {t("no_reward_roles_yet")}
          </p>{" "}
        </div>
      )}{" "}
      {settings.rewardRoles.map((rr: any) => (
        <div
          key={rr.id}
          className="p-5 rounded-2xl space-y-4"
          style={cardStyle}
        >
          {" "}
          <div
            className={`flex items-center justify-between ${lang === "ar" ? "flex-row-reverse" : ""}`}
          >
            {" "}
            <span className="text-sm font-medium">{t("reward_role")}</span>{" "}
            <button
              onClick={() => removeRewardRole(rr.id)}
              className="p-1.5 rounded-[10px] transition-all hover:opacity-70"
              style={{ color: colors.sub }}
            >
              {" "}
              <Trash2 className="w-4 h-4" />{" "}
            </button>{" "}
          </div>{" "}
          <div className="space-y-1">
            {" "}
            <label
              className="text-[10px] uppercase tracking-widest"
              style={{ color: colors.sub }}
            >
              {t("select_role_1")}
            </label>{" "}
            <Select
              value={rr.roleId}
              onValueChange={(v) => updateRewardRole(rr.id, "roleId", v)}
            >
              {" "}
              <SelectTrigger
                className="h-10 rounded-xl text-sm"
                style={selectStyle}
              >
                {" "}
                <SelectValue placeholder={t("select_role")} />{" "}
              </SelectTrigger>{" "}
              <SelectContent
                style={{
                  background: colors.card,
                  borderColor: colors.border,
                  color: colors.text,
                }}
              >
                {" "}
                {filteredRoles.map((r: any) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}{" "}
              </SelectContent>{" "}
            </Select>{" "}
          </div>{" "}
          <div className="grid grid-cols-2 gap-3">
            {" "}
            <div className="space-y-1">
              {" "}
              <label
                className="text-[10px] uppercase tracking-widest"
                style={{ color: colors.sub }}
              >
                {t("text_level")}
              </label>{" "}
              <input
                type="number"
                min={0}
                value={rr.textLevel}
                onChange={(e) =>
                  updateRewardRole(rr.id, "textLevel", +e.target.value)
                }
                className="w-full h-10 rounded-xl px-3 text-sm outline-none text-center"
                style={inputStyle}
              />{" "}
            </div>{" "}
            <div className="space-y-1">
              {" "}
              <label
                className="text-[10px] uppercase tracking-widest"
                style={{ color: colors.sub }}
              >
                {t("voice_level")}
              </label>{" "}
              <input
                type="number"
                min={0}
                value={rr.voiceLevel}
                onChange={(e) =>
                  updateRewardRole(rr.id, "voiceLevel", +e.target.value)
                }
                className="w-full h-10 rounded-xl px-3 text-sm outline-none text-center"
                style={inputStyle}
              />{" "}
            </div>{" "}
          </div>{" "}
          <div className="space-y-2">
            {" "}
            {[
              { key: "removeHigher", label: t("remove_higher_roles_when") },
              { key: "dmMessage", label: t("send_dm_when_claiming") },
              { key: "showInTop", label: t("show_in_leaderboard") },
            ].map((opt) => (
              <div
                key={opt.key}
                className={`flex items-center justify-between py-1 ${lang === "ar" ? "flex-row-reverse" : ""}`}
              >
                {" "}
                <span className="text-xs" style={{ color: colors.sub }}>
                  {opt.label}
                </span>{" "}
                <Switch
                  checked={!!rr[opt.key]}
                  onCheckedChange={(v) => updateRewardRole(rr.id, opt.key, v)}
                  className="data-[state=checked]:bg-orange-500 scale-90"
                />{" "}
              </div>
            ))}{" "}
          </div>{" "}
        </div>
      ))}{" "}
    </>
  );
}
