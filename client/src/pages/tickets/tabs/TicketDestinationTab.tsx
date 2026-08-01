import React from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTicketConfig } from "../context/TicketConfigContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Zap, Hash, FileText } from "lucide-react";
export function TicketDestinationTab() {
  const { isDark, colors } = useAppTheme();
  const { config, setConfig, isAr, channels } = useTicketConfig();
  const cardStyle = {
    background: colors.card,
    border: `1px solid ${colors.border}`,
  };
  const subColor = { color: colors.sub };
  return (
    <div className="space-y-4">
      {" "}
      <div className="p-6 rounded-2xl space-y-5" style={cardStyle}>
        {" "}
        <div className="flex items-center justify-between">
          {" "}
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{
              background: isDark
                ? "rgba(255,255,255,0.05)"
                : "rgba(0,0,0,0.05)",
            }}
          >
            {" "}
            <Zap className="w-5 h-5" style={subColor} />{" "}
          </div>{" "}
          <div className={isAr ? "text-right" : "text-left"}>
            {" "}
            <h3 className="font-medium text-sm">
              {isAr ? "قناة الإرسال" : "Target Channel"}
            </h3>{" "}
            <p className="text-xs" style={subColor}>
              {isAr
                ? "القناة التي سترسل إليها اللوحة"
                : "Channel where the panel will be sent"}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        <Select
          value={config.targetChannel}
          onValueChange={(v) => setConfig({ ...config, targetChannel: v })}
        >
          {" "}
          <SelectTrigger
            className={`h-12 rounded-xl text-sm ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`}
          >
            {" "}
            <SelectValue
              placeholder={isAr ? "اختر قناة" : "Select channel"}
            />{" "}
          </SelectTrigger>{" "}
          <SelectContent
            style={{
              background: colors.card,
              border: `1px solid ${colors.border}`,
              color: colors.text,
            }}
          >
            {" "}
            {channels.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {" "}
                <div className="flex items-center gap-2">
                  <Hash className="w-3.5 h-3.5" style={subColor} />
                  {c.name}
                </div>{" "}
              </SelectItem>
            ))}{" "}
          </SelectContent>{" "}
        </Select>{" "}
        {/* Summary */}{" "}
        {config.targetChannel && (
          <div
            className="p-4 rounded-xl space-y-2"
            style={{
              background: isDark ? "rgba(0,0,0,0.15)" : "rgba(0,0,0,0.03)",
              border: `1px solid ${colors.border}`,
            }}
          >
            {" "}
            <p className="text-xs font-semibold" style={subColor}>
              {isAr ? "ملخص الإعدادات" : "Settings Summary"}
            </p>{" "}
            <div className="space-y-1">
              {" "}
              {[
                {
                  label: isAr ? "خيارات" : "Options",
                  value: `${config.options?.length || 0}`,
                },
                {
                  label: isAr ? "مودال الأسئلة" : "Modal Questions",
                  value:
                    (config.options || []).filter((o: any) => o.modal?.enabled)
                      .length > 0
                      ? `${(config.options || []).filter((o: any) => o.modal?.enabled).length} ${isAr ? "خيارات" : "options"}`
                      : isAr
                        ? "معطّل"
                        : "Disabled",
                },
                {
                  label: isAr ? "نقاط الدعم" : "Points System",
                  value: config.pointsSystem?.enabled
                    ? `${config.pointsSystem.claimPoints} ${isAr ? "نقطة/استلام" : "pts/claim"}`
                    : isAr
                      ? "معطّل"
                      : "Disabled",
                },
                {
                  label: isAr ? "قناة الفيدباك" : "Feedback Channel",
                  value: config.feedbackChannel
                    ? channels.find((c) => c.id === config.feedbackChannel)
                        ?.name || config.feedbackChannel
                    : isAr
                      ? "غير محدد"
                      : "Not set",
                },
                {
                  label: isAr ? "رتب الاستلام" : "Claim Roles",
                  value:
                    config.claimRoles?.length > 0
                      ? `${config.claimRoles.length} ${isAr ? "رتب" : "roles"}`
                      : isAr
                        ? "للجميع (Admin)"
                        : "Admins only",
                },
                {
                  label: isAr ? "قناة السجلات" : "Log Channel",
                  value: config.logChannel
                    ? channels.find((c) => c.id === config.logChannel)?.name ||
                      config.logChannel
                    : isAr
                      ? "غير محدد"
                      : "Not set",
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between text-xs"
                >
                  {" "}
                  <span style={subColor}>{item.label}</span>{" "}
                  <span className="font-medium" style={{ color: colors.text }}>
                    {item.value}
                  </span>{" "}
                </div>
              ))}{" "}
            </div>{" "}
          </div>
        )}{" "}
      </div>{" "}
      {/* Log Channel Card */}{" "}
      <div className="p-6 rounded-2xl space-y-5" style={cardStyle}>
        {" "}
        <div className="flex items-center justify-between">
          {" "}
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{
              background: isDark
                ? "rgba(255,255,255,0.05)"
                : "rgba(0,0,0,0.05)",
            }}
          >
            {" "}
            <FileText className="w-5 h-5" style={subColor} />{" "}
          </div>{" "}
          <div className={isAr ? "text-right" : "text-left"}>
            {" "}
            <h3 className="font-medium text-sm">
              {isAr ? "قناة السجلات (لوغ)" : "Log Channel"}
            </h3>{" "}
            <p className="text-xs" style={subColor}>
              {isAr
                ? "إرسال أحداث التذاكر والترانسكريبت لهذه القناة"
                : "Send ticket events & transcripts to this channel"}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        <Select
          value={config.logChannel || "__none__"}
          onValueChange={(v) =>
            setConfig({ ...config, logChannel: v === "__none__" ? "" : v })
          }
        >
          {" "}
          <SelectTrigger
            className={`h-12 rounded-xl text-sm ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`}
          >
            {" "}
            <SelectValue
              placeholder={
                isAr ? "اختر قناة (اختياري)" : "Select channel (optional)"
              }
            />{" "}
          </SelectTrigger>{" "}
          <SelectContent
            style={{
              background: colors.card,
              border: `1px solid ${colors.border}`,
              color: colors.text,
            }}
          >
            {" "}
            <SelectItem value="__none__">
              {" "}
              <span style={{ color: colors.sub }}>
                {isAr ? "بدون" : "None"}
              </span>{" "}
            </SelectItem>{" "}
            {channels.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {" "}
                <div className="flex items-center gap-2">
                  <Hash className="w-3.5 h-3.5" style={subColor} />
                  {c.name}
                </div>{" "}
              </SelectItem>
            ))}{" "}
          </SelectContent>{" "}
        </Select>{" "}
        {config.logChannel && (
          <p className="text-xs" style={{ color: "#4ade80" }}>
            ✓{" "}
            {isAr
              ? "سيتم إرسال فتح/إغلاق التذاكر والترانسكريبت لهذه القناة"
              : "Ticket open/close events & transcripts will be sent here"}
          </p>
        )}{" "}
      </div>{" "}
    </div>
  );
}
