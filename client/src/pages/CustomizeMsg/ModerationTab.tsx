import { BellRing } from "@/components/ui/glass-icons";
import { SectionCard } from "@/components/ui/section-card";
import { Switch } from "@/components/ui/switch";
import { SmartTextarea } from "@/components/ui/smart-textarea";
import { MODERATION_PLACEHOLDERS } from "./constants";
import { CustomMessagesConfig } from "../../../../shared/config/custom-messages-defaults";
interface ModerationTabProps {
  settings: CustomMessagesConfig;
  readOnly: boolean;
  updateSection: (
    section: keyof CustomMessagesConfig,
    key: string,
    val: any,
  ) => void;
  isAr: boolean;
  _: (ar: string, en: string) => string;
  colors: any;
}
export function ModerationTab({
  settings,
  readOnly,
  updateSection,
  isAr,
  _,
  colors,
}: ModerationTabProps) {
  const modRows: {
    key: string;
    enabledKey: string;
    msgKey: string;
    label: string;
  }[] = [
    {
      key: "warn",
      enabledKey: "warnEnabled",
      msgKey: "warnMessage",
      label: _("رسالة التحذير (Warn DM)", "Warning Notification"),
    },
    {
      key: "mute",
      enabledKey: "muteEnabled",
      msgKey: "muteMessage",
      label: _("رسالة الكتم (Mute DM)", "Mute/Timeout Notification"),
    },
    {
      key: "kick",
      enabledKey: "kickEnabled",
      msgKey: "kickMessage",
      label: _("رسالة الطرد (Kick DM)", "Kick Notification"),
    },
    {
      key: "ban",
      enabledKey: "banEnabled",
      msgKey: "banMessage",
      label: _("رسالة البان (Ban DM)", "Ban Notification"),
    },
  ];
  return (
    <SectionCard
      title={_(
        "رسائل الأعضاء عند العقوبات (DM)",
        "Moderation DM Notifications",
      )}
      description={_(
        "إرسال رسائل خاصة تلقائية للأعضاء عند اتخاذ إجراءات إدارية ضدهم.",
        "DM banned, kicked, warned, or muted users automatically.",
      )}
      icon={<BellRing className="w-[18px] h-[18px]" />}
    >
      {" "}
      <div className="space-y-4">
        {" "}
        {modRows.map((row) => (
          <div
            key={row.key}
            className="space-y-3 border-t pt-4 first:border-t-0 first:pt-0"
            style={{ borderColor: colors.border }}
          >
            {" "}
            <div className="flex justify-between items-center">
              {" "}
              <label
                className="text-sm font-semibold"
                style={{ color: colors.text }}
              >
                {row.label}
              </label>{" "}
              <Switch
                checked={(settings.moderation as any)[row.enabledKey]}
                disabled={readOnly}
                onCheckedChange={(val) =>
                  updateSection("moderation", row.enabledKey, val)
                }
              />{" "}
            </div>{" "}
            {(settings.moderation as any)[row.enabledKey] && (
              <SmartTextarea
                value={(settings.moderation as any)[row.msgKey]}
                onChange={(val) => updateSection("moderation", row.msgKey, val)}
                rows={2}
                placeholders={MODERATION_PLACEHOLDERS}
                isAr={isAr}
              />
            )}{" "}
          </div>
        ))}{" "}
        <div
          className="text-xs p-3 rounded-lg leading-relaxed"
          style={{ background: "rgba(0,0,0,0.15)", color: colors.sub }}
        >
          {" "}
          <strong>
            {_("المتغيرات المتاحة للخاص:", "Available DM placeholders:")}
          </strong>{" "}
          <code>{"{server}"}</code> • <code>{"{reason}"}</code> •{" "}
          <code>{"{duration}"}</code>{" "}
        </div>{" "}
      </div>{" "}
    </SectionCard>
  );
}
