import { Users } from "lucide-react";
import { SectionCard } from "@/components/ui/section-card";
import { MultiRolePicker } from "./RolePicker";
export function PanelRolesSettings({
  activePanel,
  updateActivePanel,
  roles,
  isAr,
  readOnly,
  O,
  t,
}: any) {
  return (
    <SectionCard
      icon={<Users className="w-3.5 h-3.5" />}
      iconColor={O}
      title={t("roles_permissions")}
    >
      {" "}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {" "}
        <MultiRolePicker
          label={t("reviewers")}
          desc={t("can_accept_reject")}
          roles={roles}
          selected={activePanel.managerRoles}
          onChange={(ids: string[]) => updateActivePanel("managerRoles", ids)}
          variant="default"
          isAr={isAr}
          readOnly={readOnly}
        />{" "}
        <MultiRolePicker
          label={t("allowed_to_apply")}
          desc={t("empty_everyone")}
          roles={roles}
          selected={activePanel.requiredRoles}
          onChange={(ids: string[]) => updateActivePanel("requiredRoles", ids)}
          variant="green"
          isAr={isAr}
          readOnly={readOnly}
        />{" "}
        <MultiRolePicker
          label={t("blocked_from_applying")}
          desc={t("cannot_open_the_modal")}
          roles={roles}
          selected={activePanel.ignoredRoles}
          onChange={(ids: string[]) => updateActivePanel("ignoredRoles", ids)}
          variant="red"
          isAr={isAr}
          readOnly={readOnly}
        />{" "}
      </div>{" "}
    </SectionCard>
  );
}
