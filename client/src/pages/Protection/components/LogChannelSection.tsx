import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AppColors } from "@/lib/use-app-theme";
import { X } from "lucide-react";
import { FileText } from "@/components/ui/glass-icons";
import { BRAND_ORANGE } from "@/lib/brand";
export function LogChannelSection({
  settings,
  channels,
  onUpdate,
  colors,
  isDark,
}: {
  settings: any;
  channels: any[];
  onUpdate: (path: string, value: any) => void;
  colors: AppColors;
  isDark: boolean;
}) {
  const textChannels = channels.filter(
    (c: any) => c.type === 0 || c.type === 5 || c.type === "text",
  );
  const selectedChannel = textChannels.find(
    (c: any) => c.id === settings.logChannelId,
  );
  const selBg = isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0";
  return (
    <div
      className="p-5 rounded-2xl space-y-4 transition-all"
      style={{ background: colors.card, border: `1px solid ${colors.border}` }}
    >
      {" "}
      <div className="flex items-center gap-3">
        {" "}
        <FileText
          className="w-5 h-5 shrink-0"
          style={{ color: BRAND_ORANGE }}
        />{" "}
        <div className="text-right flex-1">
          {" "}
          <h4 className="font-medium text-sm">سجلات الحماية</h4>{" "}
          <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
            إرسال سجلات أحداث الحماية إلى قناة محددة
          </p>{" "}
        </div>{" "}
      </div>{" "}
      {selectedChannel ? (
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs"
          style={{ background: selBg, border: `1px solid ${colors.border}` }}
        >
          {" "}
          <span className="flex-1 text-right" style={{ color: colors.text }}>
            #{selectedChannel.name}
          </span>{" "}
          <button
            onClick={() => onUpdate("logChannelId", null)}
            className="shrink-0"
          >
            {" "}
            <X className="w-3.5 h-3.5" style={{ color: colors.sub }} />{" "}
          </button>{" "}
        </div>
      ) : (
        <Select onValueChange={(v) => onUpdate("logChannelId", v)}>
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
            <SelectValue placeholder="اختر قناة..." />{" "}
          </SelectTrigger>{" "}
          <SelectContent
            style={{
              background: colors.card,
              borderColor: colors.border,
              color: colors.text,
            }}
          >
            {" "}
            {textChannels.length === 0 ? (
              <div
                className="px-3 py-4 text-center text-xs"
                style={{ color: colors.sub }}
              >
                {" "}
                لا توجد قنوات نصية{" "}
              </div>
            ) : (
              textChannels.map((ch: any) => (
                <SelectItem key={ch.id} value={ch.id}>
                  {" "}
                  <div className="flex items-center gap-2">
                    {" "}
                    <span className="text-[10px]" style={{ color: colors.sub }}>
                      #
                    </span>{" "}
                    <span>{ch.name}</span>{" "}
                  </div>{" "}
                </SelectItem>
              ))
            )}{" "}
          </SelectContent>{" "}
        </Select>
      )}{" "}
    </div>
  );
}
