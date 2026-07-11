import { Zap, FileText } from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { SectionCard } from "@/components/dashboard";
import { CustomSelect } from "@/components/ui/custom-select";
import type { StepProps } from "./types";

export function DestinationStep({ config, setConfig, channels, readOnly }: StepProps) {
  const { isDark, colors } = useAppTheme();
  const { isAr, _ } = useTranslation();
  const channelOpts = channels.map((c) => ({ value: c.id, label: `#${c.name}` }));

  const summary = [
    { label: _("خيارات", "Options"), value: `${config.options.length}` },
    { label: _("مودال الأسئلة", "Modal Questions"), value: config.options.filter((o) => o.modal?.enabled).length > 0 ? `${config.options.filter((o) => o.modal?.enabled).length} ${_("خيارات", "options")}` : _("معطّل", "Disabled") },
    { label: _("نقاط الدعم", "Points System"), value: config.pointsSystem?.enabled ? `${config.pointsSystem.claimPoints} ${_("نقطة/استلام", "pts/claim")}` : _("معطّل", "Disabled") },
    { label: _("قناة الفيدباك", "Feedback Channel"), value: config.feedbackChannel ? (channels.find((c) => c.id === config.feedbackChannel)?.name || config.feedbackChannel) : _("غير محدد", "Not set") },
    { label: _("رتب الاستلام", "Claim Roles"), value: config.claimRoles?.length > 0 ? `${config.claimRoles.length} ${_("رتب", "roles")}` : _("للجميع (Admin)", "Admins only") },
    { label: _("قناة السجلات", "Log Channel"), value: config.logChannel ? (channels.find((c) => c.id === config.logChannel)?.name || config.logChannel) : _("غير محدد", "Not set") },
  ];

  return (
    <>
      <SectionCard
        icon={<Zap className="w-[18px] h-[18px]" />}
        title={_("قناة الإرسال", "Target Channel")}
        description={_("القناة التي سترسل إليها اللوحة", "Channel where the panel will be sent")}
      >
        <CustomSelect value={config.targetChannel} disabled={readOnly} onChange={(v) => setConfig((c) => ({ ...c, targetChannel: v }))} placeholder={_("اختر قناة", "Select channel")} options={channelOpts} />

        {config.targetChannel && (
          <div className="p-4 rounded-xl space-y-2 mt-4" style={{ background: isDark ? "rgba(0,0,0,0.15)" : "rgba(0,0,0,0.03)", border: `1px solid ${colors.border}` }}>
            <p className="text-xs font-semibold" style={{ color: colors.sub }}>{_("ملخص الإعدادات", "Settings Summary")}</p>
            <div className="space-y-1">
              {summary.map((item) => (
                <div key={item.label} className={`flex items-center justify-between text-xs ${isAr ? "flex-row-reverse" : ""}`}>
                  <span style={{ color: colors.sub }}>{item.label}</span>
                  <span className="font-medium" style={{ color: colors.text }}>{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </SectionCard>

      <SectionCard
        icon={<FileText className="w-[18px] h-[18px]" />}
        title={_("قناة السجلات (لوغ)", "Log Channel")}
        description={_("إرسال أحداث التذاكر والترانسكريبت لهذه القناة", "Send ticket events & transcripts to this channel")}
      >
        <CustomSelect
          value={config.logChannel || ""}
          disabled={readOnly}
          onChange={(v) => setConfig((c) => ({ ...c, logChannel: v }))}
          placeholder={_("اختر قناة (اختياري)", "Select channel (optional)")}
          options={[{ value: "", label: _("بدون", "None") }, ...channelOpts]}
        />
        {config.logChannel && (
          <p className="text-xs mt-2" style={{ color: "#4ade80" }}>✓ {_("سيتم إرسال فتح/إغلاق التذاكر والترانسكريبت لهذه القناة", "Ticket open/close events & transcripts will be sent here")}</p>
        )}
      </SectionCard>
    </>
  );
}
