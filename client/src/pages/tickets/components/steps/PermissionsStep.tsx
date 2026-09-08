import { Lock, Radio } from "@/components/ui/glass-icons";
import { useTranslation } from "@/hooks/use-translation";
import { SectionCard } from "@/components/ui/section-card";
import { RoleChipSelect } from "../primitives";
import type { StepProps } from "./types";
export function PermissionsStep({
  config,
  setConfig,
  roles,
  readOnly,
}: StepProps) {
  const { t } = useTranslation();
  return (
    <>
      {" "}
      <SectionCard
        icon={<Lock className="w-[18px] h-[18px]" />}
        title={t("claim_roles")}
        description={t("only_these_roles_can")}
      >
        {" "}
        <RoleChipSelect
          roles={roles}
          selectedIds={config.claimRoles || []}
          onChange={(ids) => setConfig((c) => ({ ...c, claimRoles: ids }))}
          addPlaceholder={t("add_a_role")}
          emptyHint={t("if_empty_only_admins")}
          disabled={readOnly}
        />{" "}
      </SectionCard>{" "}
      <SectionCard
        icon={<Radio className="w-[18px] h-[18px]" />}
        title={t("notify_roles_on_open")}
        description={t("mentions_these_roles_when")}
      >
        {" "}
        <RoleChipSelect
          roles={roles}
          selectedIds={config.mentionRoles || []}
          onChange={(ids) => setConfig((c) => ({ ...c, mentionRoles: ids }))}
          addPlaceholder={t("add_a_role")}
          disabled={readOnly}
        />{" "}
      </SectionCard>{" "}
    </>
  );
}
