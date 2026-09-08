import { FileText, Zap } from "@/components/ui/glass-icons";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { SectionCard } from "@/components/ui/section-card";
import { CustomSelect } from "@/components/ui/custom-select";
import type { StepProps } from "./types";
export function DestinationStep({
  config,
  setConfig,
  channels,
  readOnly,
}: StepProps) {
  const { isDark, colors } = useAppTheme();
  const { isAr, t } = useTranslation();
  const channelOpts = channels.map((c) => ({
    value: c.id,
    label: `#${c.name}`,
  }));
  const summary = [
    { label: t("options_1"), value: `${config.options.length}` },
    {
      label: t("modal_questions"),
      value:
        config.options.filter((o) => o.modal?.enabled).length > 0
          ? `${config.options.filter((o) => o.modal?.enabled).length} ${t("options")}`
          : t("disabled"),
    },
    {
      label: t("points_system"),
      value: config.pointsSystem?.enabled
        ? `${config.pointsSystem.claimPoints} ${t("ptsclaim")}`
        : t("disabled"),
    },
    {
      label: t("feedback_channel"),
      value: config.feedbackChannel
        ? channels.find((c) => c.id === config.feedbackChannel)?.name ||
          config.feedbackChannel
        : t("not_set"),
    },
    {
      label: t("claim_roles"),
      value:
        config.claimRoles?.length > 0
          ? `${config.claimRoles.length} ${t("roles")}`
          : t("admins_only"),
    },
    {
      label: t("log_channel"),
      value: config.logChannel
        ? channels.find((c) => c.id === config.logChannel)?.name ||
          config.logChannel
        : t("not_set"),
    },
  ];
  return (
    <>
      {" "}
      <SectionCard
        icon={<Zap className="w-[18px] h-[18px]" />}
        title={t("target_channel")}
        description={t("channel_where_the_panel")}
      >
        {" "}
        <CustomSelect
          value={config.targetChannel}
          disabled={readOnly}
          onChange={(v) => setConfig((c) => ({ ...c, targetChannel: v }))}
          placeholder={t("select_channel_2")}
          options={channelOpts}
        />{" "}
        {config.targetChannel && (
          <div
            className="p-4 rounded-xl space-y-2 mt-4"
            style={{
              background: isDark ? "rgba(0,0,0,0.15)" : "rgba(0,0,0,0.03)",
              border: `1px solid ${colors.border}`,
            }}
          >
            {" "}
            <p className="text-xs font-semibold" style={{ color: colors.sub }}>
              {t("settings_summary")}
            </p>{" "}
            <div className="space-y-1">
              {" "}
              {summary.map((item) => (
                <div
                  key={item.label}
                  className={`flex items-center justify-between text-xs ${isAr ? "flex-row-reverse" : ""}`}
                >
                  {" "}
                  <span style={{ color: colors.sub }}>{item.label}</span>{" "}
                  <span className="font-medium" style={{ color: colors.text }}>
                    {item.value}
                  </span>{" "}
                </div>
              ))}{" "}
            </div>{" "}
          </div>
        )}{" "}
      </SectionCard>{" "}
      <SectionCard
        icon={<FileText className="w-[18px] h-[18px]" />}
        title={t("log_channel")}
        description={t("send_ticket_events_transcripts")}
      >
        {" "}
        <CustomSelect
          value={config.logChannel || ""}
          disabled={readOnly}
          onChange={(v) => setConfig((c) => ({ ...c, logChannel: v }))}
          placeholder={t("select_channel_optional")}
          options={[{ value: "", label: t("none") }, ...channelOpts]}
        />{" "}
        {config.logChannel && (
          <p className="text-xs mt-2" style={{ color: "#4ade80" }}>
            ✓ {t("ticket_openclose_events_transcripts")}
          </p>
        )}{" "}
      </SectionCard>{" "}
    </>
  );
}
