import { Switch } from "@/components/ui/switch";
import type { AppColors } from "@/lib/use-app-theme";
import { Check } from "lucide-react";
import { RotateCcw } from "@/components/ui/glass-icons";
import { BRAND_ORANGE } from "@/lib/brand";
export function AutoRestoreSection({
  settings,
  onUpdate,
  colors,
  isDark,
}: {
  settings: any;
  onUpdate: (path: string, value: any) => void;
  colors: AppColors;
  isDark: boolean;
}) {
  const selBg = isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0";
  return (
    <div
      className="p-5 rounded-2xl space-y-4 transition-all"
      style={{ background: colors.card, border: `1px solid ${colors.border}` }}
    >
      {" "}
      <div className="flex items-center justify-between">
        {" "}
        <div className="text-right">
          {" "}
          <div className="flex items-center gap-2 justify-end">
            {" "}
            <RotateCcw
              className="w-4 h-4"
              style={{ color: BRAND_ORANGE }}
            />{" "}
            <h4 className="font-medium text-sm">Auto Restore (AI)</h4>{" "}
          </div>{" "}
          <p
            className="text-xs mt-0.5 leading-relaxed"
            style={{ color: colors.sub }}
          >
            عند حذف قناة أو رتبة يعيد البوت إنشائها تلقائياً بنفس الإعدادات (حتى
            بدون نسخة احتياطية) ويعاقب المتسبب ويرسل سجل مولّد بالذكاء
            الاصطناعي إلى قناة السجلات المحددة. المستخدمين والرتب المضافة في
            قائمة الاستثناءات لا يتم معاقبتهم ولا استرجاع ما حذفوه
          </p>{" "}
        </div>{" "}
        <Switch
          checked={settings.autoRestore?.enabled}
          onCheckedChange={(v) => onUpdate("autoRestore.enabled", v)}
          className="data-[state=checked]:bg-orange-500"
        />{" "}
      </div>{" "}
      {settings.autoRestore?.enabled && (
        <div
          className="space-y-4 pt-3"
          style={{ borderTop: `1px solid ${colors.border}` }}
        >
          {" "}
          <div className="flex gap-4 justify-end">
            {" "}
            <label
              className="flex items-center gap-2 cursor-pointer text-xs"
              style={{
                color: settings.autoRestore?.restoreChannels
                  ? colors.text
                  : colors.sub,
              }}
            >
              {" "}
              <span>القنوات</span>{" "}
              <div
                className="w-5 h-5 rounded-md flex items-center justify-center transition-colors"
                style={{ background: settings.autoRestore?.restoreChannels
                    ? BRAND_ORANGE
                    : selBg }}
                onClick={() =>
                  onUpdate(
                    "autoRestore.restoreChannels",
                    !settings.autoRestore?.restoreChannels,
                  )
                }
              >
                {" "}
                {settings.autoRestore?.restoreChannels && (
                  <Check className="w-3 h-3 text-white" />
                )}{" "}
              </div>{" "}
            </label>{" "}
            <label
              className="flex items-center gap-2 cursor-pointer text-xs"
              style={{
                color: settings.autoRestore?.restoreRoles
                  ? colors.text
                  : colors.sub,
              }}
            >
              {" "}
              <span>الرتب</span>{" "}
              <div
                className="w-5 h-5 rounded-md flex items-center justify-center transition-colors"
                style={{ background: settings.autoRestore?.restoreRoles
                    ? BRAND_ORANGE
                    : selBg }}
                onClick={() =>
                  onUpdate(
                    "autoRestore.restoreRoles",
                    !settings.autoRestore?.restoreRoles,
                  )
                }
              >
                {" "}
                {settings.autoRestore?.restoreRoles && (
                  <Check className="w-3 h-3 text-white" />
                )}{" "}
              </div>{" "}
            </label>{" "}
          </div>{" "}
        </div>
      )}{" "}
    </div>
  );
}
