import { Switch } from "@/components/ui/switch";
import type { AppColors } from "@/lib/use-app-theme";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Check } from "lucide-react";
import { RotateCcw } from "@/components/ui/glass-icons";
import { BRAND_ORANGE } from "@/lib/brand";
export function AutoRestoreSection({
  settings,
  backups,
  onUpdate,
  colors,
  isDark,
}: {
  settings: any;
  backups: any[];
  onUpdate: (path: string, value: any) => void;
  colors: AppColors;
  isDark: boolean;
}) {
  const selBg = isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0";
  const selectedTs = settings.autoRestore?.backupTimestamp;
  const selectedBackup = backups.find((b: any) => b.timestamp === selectedTs);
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
            عند حذف قناة أو رتبة، يسترجعها تلقائياً من النسخة الاحتياطية ويرسل
            سجل للقناة المحددة. المستخدمين والرتب المضافة في قائمة الاستثناءات
            لا يتم معاقبتهم ولا استرجاع ما حذفوه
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
          <div className="space-y-1.5">
            {" "}
            <label
              className="text-[10px] block text-right"
              style={{ color: colors.sub }}
            >
              النسخة الاحتياطية
            </label>{" "}
            <Select
              value={selectedTs || ""}
              onValueChange={(v) =>
                onUpdate("autoRestore.backupTimestamp", v || null)
              }
            >
              {" "}
              <SelectTrigger
                className="h-10 rounded-xl text-sm"
                style={{
                  background: selBg,
                  borderColor: colors.border,
                  color: colors.text,
                }}
              >
                {" "}
                <SelectValue
                  placeholder={
                    backups.length === 0
                      ? "لا توجد نسخ احتياطية"
                      : "اختر نسخة..."
                  }
                />{" "}
              </SelectTrigger>{" "}
              <SelectContent
                style={{
                  background: colors.card,
                  borderColor: colors.border,
                  color: colors.text,
                }}
              >
                {" "}
                {backups.length === 0 ? (
                  <div
                    className="px-3 py-4 text-center text-xs"
                    style={{ color: colors.sub }}
                  >
                    {" "}
                    لا توجد نسخ احتياطية — أنشئ نسخة من صفحة Rollback{" "}
                  </div>
                ) : (
                  backups.map((b: any) => (
                    <SelectItem key={b.timestamp} value={b.timestamp}>
                      {" "}
                      <div className="flex items-center justify-between w-full gap-4">
                        {" "}
                        <span>
                          {new Date(b.timestamp).toLocaleDateString("ar-SA", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>{" "}
                        <span
                          className="text-[10px]"
                          style={{ color: colors.sub }}
                        >
                          {" "}
                          {b.data?.channels?.length || 0} قنوات ·{" "}
                          {b.data?.roles?.length || 0} رتب{" "}
                        </span>{" "}
                      </div>{" "}
                    </SelectItem>
                  ))
                )}{" "}
              </SelectContent>{" "}
            </Select>{" "}
          </div>{" "}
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
                style={{
                  background: settings.autoRestore?.restoreChannels
                    ? BRAND_ORANGE
                    : selBg,
                  border: `1px solid ${colors.border}`,
                }}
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
                style={{
                  background: settings.autoRestore?.restoreRoles
                    ? BRAND_ORANGE
                    : selBg,
                  border: `1px solid ${colors.border}`,
                }}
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
