import { motion } from "framer-motion";
import type { AppColors } from "@/lib/use-app-theme";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RULES, ACTION_LABELS } from "../constants";
export function ProtectionRule({
  ruleId,
  ruleSettings,
  onUpdate,
  colors,
  isDark,
}: {
  ruleId: string;
  ruleSettings: any;
  onUpdate: (path: string, value: any) => void;
  colors: AppColors;
  isDark: boolean;
}) {
  const ruleMeta = RULES.find((r) => r.id === ruleId);
  if (!ruleMeta) return null;
  return (
    <div
      className="rounded-2xl overflow-hidden transition-all"
      style={{ background: colors.card, border: `1px solid ${colors.border}` }}
    >
      {" "}
      <div className="flex items-center justify-between p-5">
        {" "}
        <div>
          {" "}
          <h4 className="font-medium text-sm text-right">
            {ruleMeta.title}
          </h4>{" "}
          <p className="text-xs text-right" style={{ color: colors.sub }}>
            {ruleMeta.desc}
          </p>{" "}
        </div>{" "}
        <Switch
          checked={ruleSettings?.enabled}
          onCheckedChange={(v) => onUpdate(`${ruleId}.enabled`, v)}
          data-testid={`switch-${ruleId}`}
          className="data-[state=checked]:bg-orange-500"
        />{" "}
      </div>{" "}
      {ruleSettings?.enabled && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          className="px-5 pb-5 pt-4 grid grid-cols-2 gap-3"
          style={{ borderTop: `1px solid ${colors.border}` }}
        >
          {" "}
          {ruleId === "antiSwear" && (
            <div className="col-span-2 space-y-1.5">
              {" "}
              <label
                className="text-[10px] block text-right"
                style={{ color: colors.sub }}
              >
                كلمات محظورة
              </label>{" "}
              <Textarea
                placeholder="كلمة1, كلمة2, ..."
                value={(ruleSettings.words || []).join(", ")}
                onChange={(e) =>
                  onUpdate(
                    `${ruleId}.words`,
                    e.target.value
                      .split(",")
                      .map((w: string) => w.trim())
                      .filter(Boolean),
                  )
                }
                className="text-right min-h-[70px] rounded-xl text-xs resize-none"
                style={{
                  background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
                  borderColor: colors.border,
                  color: colors.text,
                }}
              />{" "}
            </div>
          )}{" "}
          {ruleId === "antiRaid" && (
            <div className="col-span-2 space-y-1.5">
              {" "}
              <label
                className="text-[10px] block text-right"
                style={{ color: colors.sub }}
              >
                عمر الحساب الأدنى (بالأيام)
              </label>{" "}
              <Input
                type="number"
                value={ruleSettings.minAccountAgeDays}
                onChange={(e) =>
                  onUpdate(
                    `${ruleId}.minAccountAgeDays`,
                    parseInt(e.target.value),
                  )
                }
                className="h-10 rounded-xl text-right text-sm"
                style={{
                  background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
                  borderColor: colors.border,
                  color: colors.text,
                }}
              />{" "}
            </div>
          )}{" "}
          {ruleId === "antiMassMention" && (
            <div className="col-span-2 space-y-1.5">
              {" "}
              <label
                className="text-[10px] block text-right"
                style={{ color: colors.sub }}
              >
                الحد الأقصى للمنشن في رسالة
              </label>{" "}
              <Input
                type="number"
                value={ruleSettings.limit}
                onChange={(e) =>
                  onUpdate(`${ruleId}.limit`, parseInt(e.target.value))
                }
                className="h-10 rounded-xl text-right text-sm"
                style={{
                  background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
                  borderColor: colors.border,
                  color: colors.text,
                }}
              />{" "}
            </div>
          )}{" "}
          <div className="space-y-1.5">
            {" "}
            <label
              className="text-[10px] block text-right"
              style={{ color: colors.sub }}
            >
              العقوبة
            </label>{" "}
            <Select
              value={ruleSettings.action}
              onValueChange={(v) => onUpdate(`${ruleId}.action`, v)}
            >
              {" "}
              <SelectTrigger
                className="h-10 rounded-xl text-sm"
                data-testid={`select-action-${ruleId}`}
                style={{
                  background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
                  borderColor: colors.border,
                  color: colors.text,
                }}
              >
                {" "}
                <SelectValue />{" "}
              </SelectTrigger>{" "}
              <SelectContent
                style={{
                  background: colors.card,
                  borderColor: colors.border,
                  color: colors.text,
                }}
              >
                {" "}
                {Object.entries(ACTION_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}{" "}
              </SelectContent>{" "}
            </Select>{" "}
          </div>{" "}
          {ruleSettings.limit !== undefined && (
            <div className="space-y-1.5">
              {" "}
              <label
                className="text-[10px] block text-right"
                style={{ color: colors.sub }}
              >
                الحد الأقصى
              </label>{" "}
              <Input
                type="number"
                value={ruleSettings.limit}
                onChange={(e) =>
                  onUpdate(`${ruleId}.limit`, parseInt(e.target.value))
                }
                className="h-10 rounded-xl text-right text-sm"
                style={{
                  background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
                  borderColor: colors.border,
                  color: colors.text,
                }}
                data-testid={`input-limit-${ruleId}`}
              />{" "}
            </div>
          )}{" "}
        </motion.div>
      )}{" "}
    </div>
  );
}
