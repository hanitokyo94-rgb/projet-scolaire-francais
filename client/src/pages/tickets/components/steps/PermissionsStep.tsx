import { Lock, Radio } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { SectionCard } from "@/components/dashboard";
import { RoleChipSelect } from "../primitives";
import type { StepProps } from "./types";

export function PermissionsStep({ config, setConfig, roles, readOnly }: StepProps) {
  const { _ } = useTranslation();

  return (
    <>
      <SectionCard
        icon={<Lock className="w-[18px] h-[18px]" />}
        title={_("رتب الاستلام", "Claim Roles")}
        description={_("فقط هذه الرتب تقدر تستلم التذكرة", "Only these roles can claim tickets")}
      >
        <RoleChipSelect
          roles={roles}
          selectedIds={config.claimRoles || []}
          onChange={(ids) => setConfig((c) => ({ ...c, claimRoles: ids }))}
          addPlaceholder={_("أضف رتبة...", "Add a role...")}
          emptyHint={_("إذا لم تحدد رتبة، يحق للجميع ذوي صلاحية الـ Admin الاستلام.", "If empty, only Admins can claim.")}
          disabled={readOnly}
        />
      </SectionCard>

      <SectionCard
        icon={<Radio className="w-[18px] h-[18px]" />}
        title={_("تنبيه الإدارة عند الفتح", "Notify Roles on Open")}
        description={_("ينشن هذه الرتب عند فتح تذكرة", "Mentions these roles when a ticket is opened")}
      >
        <RoleChipSelect
          roles={roles}
          selectedIds={config.mentionRoles || []}
          onChange={(ids) => setConfig((c) => ({ ...c, mentionRoles: ids }))}
          addPlaceholder={_("أضف رتبة...", "Add a role...")}
          disabled={readOnly}
        />
      </SectionCard>
    </>
  );
}
