import { ArrowLeft } from "lucide-react";
import { MousePointerClick, Settings2 } from "@/components/ui/glass-icons";
import { useTranslation } from "@/hooks/use-translation";
import { SubTabs, type SubTab } from "@/components/dashboard";
import { Breadcrumb } from "../shared/Breadcrumb";
import { PanelGeneralTab } from "./tabs/PanelGeneralTab";
import { PanelButtonsTab } from "./tabs/PanelButtonsTab";
import { ButtonEditorShell } from "./button/ButtonEditorShell";
import { PANEL_TABS, type PanelTab } from "../../constants";
import { secondaryButton } from "../../styles";
import type { ButtonPatchFn, PanelTabProps, PanelButton } from "./types";

const ICONS: Record<PanelTab, React.ReactNode> = {
  general: <Settings2 className="w-3.5 h-3.5" />,
  buttons: <MousePointerClick className="w-3.5 h-3.5" />,
};

const LABEL_KEYS: Record<PanelTab, string> = {
  general: "app_tab_general",
  buttons: "app_tab_buttons",
};

interface PanelEditorShellProps extends PanelTabProps {
  tab: PanelTab;
  onTabChange: (tab: PanelTab) => void;
  /** The open button, or null when the list is showing. */
  openButton: PanelButton | null;
  patchButton: ButtonPatchFn;
  onOpenButton: (buttonId: string | null) => void;
  onAddButton: () => void;
  onDeleteButton: (buttonId: string) => void;
  onReorderButton: (buttonId: string, direction: -1 | 1) => void;
  buttonLimit: number | null;
  onBack: () => void;
  onDelete: () => void;
  onSendPanel: () => void;
  sending: boolean;
}

/**
 * Detail view for one panel. Two tabs: General (name + the Discord message) and
 * Buttons (the list, and — when `openButton` is set — that button's own editor
 * nested one level deeper, as the reference dashboard does it).
 */
export function PanelEditorShell({
  tab,
  onTabChange,
  openButton,
  patchButton,
  onOpenButton,
  onAddButton,
  onDeleteButton,
  onReorderButton,
  buttonLimit,
  onBack,
  onDelete,
  onSendPanel,
  sending,
  ...tabProps
}: PanelEditorShellProps) {
  const { t } = useTranslation();
  const { panel, channels, roles, guildId, readOnly } = tabProps;

  const tabs: SubTab[] = PANEL_TABS.map((k) => ({
    key: k,
    label: t(LABEL_KEYS[k]),
    icon: ICONS[k],
  }));

  const panelName = panel.name.trim() || t("app_untitled_panel");

  // Inside a button the breadcrumb gains a third crumb, and clicking the panel
  // name closes the button rather than leaving the panel.
  const crumbs = openButton
    ? [
        { label: t("panels"), onClick: onBack },
        { label: panelName, onClick: () => onOpenButton(null) },
        { label: openButton.label.trim() || t("app_untitled_button") },
      ]
    : [{ label: t("panels"), onClick: onBack }, { label: panelName }];

  return (
    <div className="space-y-4">
      <div className="space-y-2 min-w-0">
        <Breadcrumb items={crumbs} />
        <button type="button" onClick={onBack} className={secondaryButton}>
          <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />
          {t("app_back_to_panels")}
        </button>
      </div>

      <SubTabs tabs={tabs} active={tab} onChange={(k) => onTabChange(k as PanelTab)} />

      {tab === "general" ? (
        <PanelGeneralTab
          {...tabProps}
          onDelete={onDelete}
          onSendPanel={onSendPanel}
          sending={sending}
          // The strip under the embed is a real navigation target: clicking a
          // button there jumps to the Buttons tab with that button open.
          onOpenButton={onOpenButton}
          onAddButton={onAddButton}
          buttonLimit={buttonLimit}
        />
      ) : openButton ? (
        <ButtonEditorShell
          button={openButton}
          patch={patchButton}
          channels={channels}
          roles={roles}
          guildId={guildId}
          readOnly={readOnly}
          onBack={() => onOpenButton(null)}
        />
      ) : (
        <PanelButtonsTab
          panel={panel}
          readOnly={readOnly}
          buttonLimit={buttonLimit}
          onOpenButton={onOpenButton}
          onAddButton={onAddButton}
          onDeleteButton={onDeleteButton}
          onReorderButton={onReorderButton}
          onToggleButton={(id, enabled) =>
            tabProps.patch(
              "buttons",
              panel.buttons.map((b) => (b.id === id ? { ...b, enabled } : b)),
            )
          }
        />
      )}
    </div>
  );
}
