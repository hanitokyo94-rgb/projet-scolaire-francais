import { Plus } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { Hash, Users } from "@/components/ui/glass-icons";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTranslation } from "@/hooks/use-translation";
import { useAppTheme } from "@/lib/use-app-theme";
import { ProLockedArea } from "@/components/dashboard";
import { useGuildPlan } from "@/hooks/useGuildPlan";
import { useGate, useFreeLimit } from "@/hooks/use-premium-gates";

export function MultipliersTab({
  settings,
  filteredRoles,
  textChannels,
  addRoleMultiplier,
  updateRoleMultiplier,
  removeRoleMultiplier,
  addChannelMultiplier,
  updateChannelMultiplier,
  removeChannelMultiplier,
  cardStyle,
  selectStyle,
  inputStyle,
}: any) {
  const { lang, t } = useTranslation();
  const { colors } = useAppTheme();
  const { hasProAccess, loading: planLoading } = useGuildPlan();
  const { locked: multipliersLocked } = useGate("level", "level.multipliers", !planLoading && !hasProAccess);
  return (
    <ProLockedArea
      locked={multipliersLocked}
      feature={lang === "ar" ? "مضاعفات الخبرة — بريميوم فقط" : "XP multipliers — Premium only"}
    >
    <>
      {" "}
      {/* Role Multipliers */}{" "}
      <div
        className={`flex items-center justify-between ${lang === "ar" ? "flex-row-reverse" : ""}`}
      >
        {" "}
        <div
          className={`flex items-center gap-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}
        >
          {" "}
          <Users className="w-4 h-4" style={{ color: "hsl(var(--foreground))" }} />{" "}
          <span className="font-medium text-sm">
            {t("role_multipliers")}
          </span>{" "}
        </div>{" "}
        <button
          onClick={addRoleMultiplier}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-xs font-medium text-[hsl(var(--background))]"
          style={{ background: "hsl(var(--foreground))" }}
        >
          {" "}
          <Plus className="w-3 h-3" /> {t("add_1")}{" "}
        </button>{" "}
      </div>{" "}
      {settings.roleMultipliers.map((rm: any) => (
        <div
          key={rm.id}
          className={`p-4 rounded-2xl flex items-center gap-3 ${lang === "ar" ? "flex-row-reverse" : ""}`}
          style={cardStyle}
        >
          {" "}
          <div className="flex-1">
            {" "}
            <Select
              value={rm.roleId}
              onValueChange={(v) => updateRoleMultiplier(rm.id, "roleId", v)}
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
          <div
            className={`flex items-center gap-1 ${lang === "ar" ? "flex-row-reverse" : ""}`}
          >
            {" "}
            <input
              type="number"
              min={0.1}
              max={10}
              step={0.1}
              value={rm.multiplier}
              onChange={(e) =>
                updateRoleMultiplier(rm.id, "multiplier", +e.target.value)
              }
              className="w-16 h-10 rounded-xl px-2 text-sm outline-none text-center"
              style={inputStyle}
            />{" "}
            <span className="text-xs" style={{ color: colors.sub }}>
              ×
            </span>{" "}
          </div>{" "}
          <button
            onClick={() => removeRoleMultiplier(rm.id)}
            className="p-1.5 rounded-[10px]"
            style={{ color: colors.sub }}
          >
            {" "}
            <Trash2 className="w-4 h-4" />{" "}
          </button>{" "}
        </div>
      ))}{" "}
      {settings.roleMultipliers.length === 0 && (
        <div className="p-6 rounded-2xl text-center" style={cardStyle}>
          {" "}
          <p className="text-xs" style={{ color: colors.sub }}>
            {t("no_role_multipliers_yet")}
          </p>{" "}
        </div>
      )}{" "}
      {/* Channel Multipliers */}{" "}
      <div
        className={`flex items-center justify-between mt-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}
      >
        {" "}
        <div
          className={`flex items-center gap-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}
        >
          {" "}
          <Hash className="w-4 h-4" style={{ color: "hsl(var(--foreground))" }} />{" "}
          <span className="font-medium text-sm">
            {t("channel_multipliers")}
          </span>{" "}
        </div>{" "}
        <button
          onClick={addChannelMultiplier}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-xs font-medium text-[hsl(var(--background))]"
          style={{ background: "hsl(var(--foreground))" }}
        >
          {" "}
          <Plus className="w-3 h-3" /> {t("add_1")}{" "}
        </button>{" "}
      </div>{" "}
      {settings.channelMultipliers.map((cm: any) => (
        <div
          key={cm.id}
          className={`p-4 rounded-2xl flex items-center gap-3 ${lang === "ar" ? "flex-row-reverse" : ""}`}
          style={cardStyle}
        >
          {" "}
          <div className="flex-1">
            {" "}
            <Select
              value={cm.channelId}
              onValueChange={(v) =>
                updateChannelMultiplier(cm.id, "channelId", v)
              }
            >
              {" "}
              <SelectTrigger
                className="h-10 rounded-xl text-sm"
                style={selectStyle}
              >
                {" "}
                <SelectValue placeholder={t("select_channel")} />{" "}
              </SelectTrigger>{" "}
              <SelectContent
                style={{
                  background: colors.card,
                  borderColor: colors.border,
                  color: colors.text,
                }}
              >
                {" "}
                {textChannels.map((c: any) => (
                  <SelectItem key={c.id} value={c.id}>
                    #{c.name}
                  </SelectItem>
                ))}{" "}
              </SelectContent>{" "}
            </Select>{" "}
          </div>{" "}
          <div
            className={`flex items-center gap-1 ${lang === "ar" ? "flex-row-reverse" : ""}`}
          >
            {" "}
            <input
              type="number"
              min={0.1}
              max={10}
              step={0.1}
              value={cm.multiplier}
              onChange={(e) =>
                updateChannelMultiplier(cm.id, "multiplier", +e.target.value)
              }
              className="w-16 h-10 rounded-xl px-2 text-sm outline-none text-center"
              style={inputStyle}
            />{" "}
            <span className="text-xs" style={{ color: colors.sub }}>
              ×
            </span>{" "}
          </div>{" "}
          <button
            onClick={() => removeChannelMultiplier(cm.id)}
            className="p-1.5 rounded-[10px]"
            style={{ color: colors.sub }}
          >
            {" "}
            <Trash2 className="w-4 h-4" />{" "}
          </button>{" "}
        </div>
      ))}{" "}
      {settings.channelMultipliers.length === 0 && (
        <div className="p-6 rounded-2xl text-center" style={cardStyle}>
          {" "}
          <p className="text-xs" style={{ color: colors.sub }}>
            {t("no_channel_multipliers_yet")}
          </p>{" "}
        </div>
      )}{" "}
    </>
    </ProLockedArea>
  );
}
