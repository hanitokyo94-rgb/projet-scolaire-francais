import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { FileText, MessageSquare, Settings2, Users, Workflow } from "@/components/ui/glass-icons";
import { SubTabs, type SubTab } from "@/components/dashboard";
import { useTranslation } from "@/hooks/use-translation";
import { ButtonGeneralTab } from "./tabs/ButtonGeneralTab";
import { ButtonQuestionsTab } from "./tabs/ButtonQuestionsTab";
import { ButtonRolesTab } from "./tabs/ButtonRolesTab";
import { ButtonWorkflowTab } from "./tabs/ButtonWorkflowTab";
import { ButtonMessagesTab } from "./tabs/ButtonMessagesTab";
import { BUTTON_TABS, type ButtonTab } from "../../../constants";
import type { ButtonTabProps } from "../types";

const ICONS: Record<ButtonTab, React.ReactNode> = {
  general: <Settings2 className="w-3.5 h-3.5" />,
  questions: <FileText className="w-3.5 h-3.5" />,
  roles: <Users className="w-3.5 h-3.5" />,
  workflow: <Workflow className="w-3.5 h-3.5" />,
  messages: <MessageSquare className="w-3.5 h-3.5" />,
};

const LABEL_KEYS: Record<ButtonTab, string> = {
  general: "app_tab_general",
  questions: "app_tab_questions",
  roles: "app_tab_roles",
  workflow: "app_tab_workflow",
  messages: "app_tab_messages",
};

interface ButtonEditorShellProps extends ButtonTabProps {
  onBack: () => void;
}

/**
 * One button's full settings, nested inside the panel's Buttons tab. The active
 * sub-tab is local state on purpose — `?btn=` already identifies the button, and
 * a fourth query param would make the URL noisier than it is useful.
 */
export function ButtonEditorShell({ onBack, ...tabProps }: ButtonEditorShellProps) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<ButtonTab>("general");

  const tabs: SubTab[] = BUTTON_TABS.map((k) => ({
    key: k,
    label: t(LABEL_KEYS[k]),
    icon: ICONS[k],
  }));

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />
        {tabProps.button.label.trim() || t("app_untitled_button")}
      </button>

      <SubTabs tabs={tabs} active={tab} onChange={(k) => setTab(k as ButtonTab)} />

      {tab === "general" ? (
        <ButtonGeneralTab {...tabProps} />
      ) : tab === "questions" ? (
        <ButtonQuestionsTab {...tabProps} />
      ) : tab === "roles" ? (
        <ButtonRolesTab {...tabProps} />
      ) : tab === "workflow" ? (
        <ButtonWorkflowTab {...tabProps} />
      ) : (
        <ButtonMessagesTab {...tabProps} />
      )}
    </div>
  );
}
