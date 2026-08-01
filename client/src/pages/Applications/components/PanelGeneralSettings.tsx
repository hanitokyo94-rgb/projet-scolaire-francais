import { Settings2, Hash } from "lucide-react";
import { SectionCard } from "@/components/ui/section-card";
import { CustomSelect } from "@/components/ui/custom-select";
import { EmojiPicker } from "@/components/ui/emoji-picker";
export function PanelGeneralSettings({
  activePanel,
  updateActivePanel,
  channels,
  guildId,
  isAr,
  labelCls,
  inputCls,
  O,
  t,
}: any) {
  return (
    <SectionCard
      icon={<Settings2 className="w-3.5 h-3.5" />}
      iconColor={O}
      title={t("general_settings")}
      accent
    >
      {" "}
      <div className="space-y-4">
        {" "}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {" "}
          <div>
            {" "}
            <label className={labelCls}>{t("panel_name")}</label>{" "}
            <input
              value={activePanel.name}
              onChange={(e) => updateActivePanel("name", e.target.value)}
              className={inputCls}
              placeholder={t("eg_staff_application")}
            />{" "}
          </div>{" "}
          <div>
            {" "}
            <label className={labelCls}>
              {" "}
              <Hash className="w-3 h-3 inline mr-1 opacity-60" />{" "}
              {t("apply_channel")}{" "}
            </label>{" "}
            <CustomSelect
              value={activePanel.channelId || ""}
              onChange={(val) => updateActivePanel("channelId", val)}
              placeholder={t("select_channel")}
              options={channels.map((c: any) => ({
                value: c.id,
                label: `# ${c.name}`,
                icon: <Hash className="w-4 h-4 text-muted-foreground" />,
              }))}
            />{" "}
          </div>{" "}
        </div>{" "}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {" "}
          <div>
            {" "}
            <label className={labelCls}>
              {" "}
              <Hash className="w-3 h-3 inline mr-1 opacity-60" />{" "}
              {t("review_channel")}{" "}
            </label>{" "}
            <CustomSelect
              value={activePanel.reviewChannelId || ""}
              onChange={(val) => updateActivePanel("reviewChannelId", val)}
              placeholder={t("select_channel")}
              options={channels.map((c: any) => ({
                value: c.id,
                label: `# ${c.name}`,
                icon: <Hash className="w-4 h-4 text-muted-foreground" />,
              }))}
            />{" "}
          </div>{" "}
          <div>
            {" "}
            <label className={labelCls}>
              {t("apply_button_label_emoji")}
            </label>{" "}
            <div className="flex gap-2">
              {" "}
              <EmojiPicker
                guildId={guildId || ""}
                isAr={isAr}
                onSelect={(emoji: string) =>
                  updateActivePanel("buttonEmoji", emoji)
                }
                triggerClassName="h-10 w-10 flex-shrink-0 rounded-xl border border-card-border bg-secondary text-base"
                placeholderText={activePanel.buttonEmoji || "🎯"}
              />{" "}
              <input
                value={activePanel.buttonLabel}
                onChange={(e) =>
                  updateActivePanel("buttonLabel", e.target.value)
                }
                className={inputCls + " flex-1"}
                placeholder={t("apply")}
              />{" "}
            </div>{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
    </SectionCard>
  );
}
