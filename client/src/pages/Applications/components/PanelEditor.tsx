import { Loader2, Send } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { PanelGeneralSettings } from "./PanelGeneralSettings";
import { PanelRolesSettings } from "./PanelRolesSettings";
import { PanelActionsSettings } from "./PanelActionsSettings";
import { PanelQuestionsSettings } from "./PanelQuestionsSettings";
export function PanelEditor({
  activePanel,
  guildId,
  isAr,
  readOnly,
  updateActivePanel,
  updateQuestion,
  deleteQuestion,
  addQuestion,
  handleSendPanel,
  isSendingPanel,
  O,
  channels,
  roles,
  labelCls,
  inputCls,
}: any) {
  const { t } = useTranslation();
  return (
    <div className="lg:col-span-9 space-y-4">
      {" "}
      <div className="flex items-center justify-between gap-3">
        {" "}
        <div>
          {" "}
          <h2 className="text-base font-bold text-foreground">
            {activePanel.name}
          </h2>{" "}
          <p className="text-xs text-muted-foreground">
            {" "}
            {t("edit_this_panels_settings")}{" "}
          </p>{" "}
        </div>{" "}
        {!readOnly && (
          <button
            type="button"
            onClick={() => handleSendPanel(activePanel.id)}
            disabled={isSendingPanel !== null}
            className="inline-flex items-center gap-2 px-3.5 h-9 rounded-xl text-xs font-semibold border border-[#006bff]/30 text-[#006bff] hover:bg-[#006bff]/10 transition-all disabled:opacity-50"
          >
            {" "}
            {isSendingPanel === activePanel.id ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}{" "}
            {t("send_panel_to_channel")}{" "}
          </button>
        )}{" "}
      </div>{" "}
      <PanelGeneralSettings
        activePanel={activePanel}
        updateActivePanel={updateActivePanel}
        channels={channels}
        guildId={guildId}
        isAr={isAr}
        labelCls={labelCls}
        inputCls={inputCls}
        O={O}
        t={t}
      />{" "}
      <PanelRolesSettings
        activePanel={activePanel}
        updateActivePanel={updateActivePanel}
        roles={roles}
        isAr={isAr}
        readOnly={readOnly}
        O={O}
        t={t}
      />{" "}
      <PanelActionsSettings
        activePanel={activePanel}
        updateActivePanel={updateActivePanel}
        roles={roles}
        isAr={isAr}
        readOnly={readOnly}
        labelCls={labelCls}
        O={O}
        t={t}
      />{" "}
      <PanelQuestionsSettings
        activePanel={activePanel}
        updateQuestion={updateQuestion}
        deleteQuestion={deleteQuestion}
        addQuestion={addQuestion}
        readOnly={readOnly}
        inputCls={inputCls}
        O={O}
        t={t}
      />{" "}
    </div>
  );
}
