import { Ban, Users } from "@/components/ui/glass-icons";
import { SectionCard, SettingRow } from "@/components/dashboard";
import { Switch } from "@/components/ui/switch";
import { useTranslation } from "@/hooks/use-translation";
import { MultiRolePicker } from "../../../shared/RolePicker";
import { BRAND, settingsGrid } from "../../../../styles";
import type { ButtonTabProps } from "../../types";

/** Who may click this button, and who may never click it again. */
export function ButtonRolesTab({ button, patch, roles, readOnly }: ButtonTabProps) {
  const { t } = useTranslation();

  return (
    <div className={settingsGrid}>
      <SectionCard
        icon={<Users className="w-3.5 h-3.5" />}
        iconColor={BRAND}
        title={t("app_eligibility")}
        description={t("app_eligibility_desc")}
      >
        {/* Stacked: the card is half-width now, and two role pickers side by
            side inside it would each get ~180px of chip space. */}
        <div className="space-y-5">
          <MultiRolePicker
            label={t("allowed_to_apply")}
            desc={t("empty_everyone")}
            roles={roles}
            selected={button.requiredRoles}
            onChange={(ids) => patch("requiredRoles", ids)}
            variant="green"
            readOnly={readOnly}
          />
          <MultiRolePicker
            label={t("blocked_from_applying")}
            desc={t("cannot_open_the_modal")}
            roles={roles}
            selected={button.ignoredRoles}
            onChange={(ids) => patch("ignoredRoles", ids)}
            variant="red"
            readOnly={readOnly}
          />
        </div>
      </SectionCard>

      <SectionCard
        icon={<Ban className="w-3.5 h-3.5" />}
        iconColor={BRAND}
        title={t("reapply_restrictions")}
        description={t("app_reapply_desc")}
      >
        <div className="space-y-3">
          <div className="px-4 py-3 rounded-xl border border-card-border bg-secondary">
            <SettingRow
              label={t("block_after_accept")}
              hint={t("accepted_cant_reapply")}
            >
              <Switch
                checked={button.blockAfterAccept}
                onCheckedChange={(v) => patch("blockAfterAccept", v)}
                disabled={readOnly}
                className="data-[state=checked]:bg-[hsl(var(--foreground))]"
              />
            </SettingRow>
          </div>
          <div className="px-4 py-3 rounded-xl border border-card-border bg-secondary">
            <SettingRow
              label={t("block_after_reject")}
              hint={t("rejected_cant_reapply")}
            >
              <Switch
                checked={button.blockAfterReject}
                onCheckedChange={(v) => patch("blockAfterReject", v)}
                disabled={readOnly}
                className="data-[state=checked]:bg-[hsl(var(--foreground))]"
              />
            </SettingRow>
          </div>

          {button.blockedUsers.length > 0 && (
            <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-card-border bg-secondary">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">
                  {t("app_blocked_users")}
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  {t("app_blocked_users_hint")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !readOnly && patch("blockedUsers", [])}
                disabled={readOnly}
                className="shrink-0 px-3 h-8 rounded-[10px] text-xs font-semibold text-red-400 border border-red-500/25 bg-red-500/10 transition-all hover:bg-red-500/20 disabled:opacity-50"
              >
                {t("app_clear_blocked", { count: button.blockedUsers.length })}
              </button>
            </div>
          )}
        </div>
      </SectionCard>
    </div>
  );
}
