import { Scissors } from "lucide-react";
import { Clock, MessageSquare, Vote } from "@/components/ui/glass-icons";
import { SectionCard, SettingRow, ProLockedArea } from "@/components/dashboard";
import { Switch } from "@/components/ui/switch";
import { useTranslation } from "@/hooks/use-translation";
import { useGuildPlan } from "@/hooks/useGuildPlan";
import { useGate } from "@/hooks/use-premium-gates";
import { MultiRolePicker } from "../../../shared/RolePicker";
import { DmMessageEditor } from "../DmMessageEditor";
import { BRAND, brandAlpha, fieldLabel, textInput, settingsGrid } from "../../../../styles";
import type { ButtonTabProps, DmMessage, OverflowMode } from "../../types";

const DM_STAGES: {
  key: "dmOnSubmit" | "dmOnAccept" | "dmOnDeny";
  titleKey: string;
  placeholderKey: string;
}[] = [
  { key: "dmOnSubmit", titleKey: "app_dm_submitted", placeholderKey: "app_dm_submitted_ph" },
  { key: "dmOnAccept", titleKey: "app_dm_accepted", placeholderKey: "app_dm_accepted_ph" },
  { key: "dmOnDeny", titleKey: "app_dm_denied", placeholderKey: "app_dm_denied_ph" },
];

const OVERFLOW_MODES: { key: OverflowMode; titleKey: string; descKey: string }[] = [
  { key: "compact", titleKey: "app_overflow_compact", descKey: "app_overflow_compact_desc" },
  { key: "truncate", titleKey: "app_overflow_truncate", descKey: "app_overflow_truncate_desc" },
  { key: "split", titleKey: "app_overflow_split", descKey: "app_overflow_split_desc" },
];

export function ButtonMessagesTab({ button, patch, roles, readOnly }: ButtonTabProps) {
  const { t } = useTranslation();
  // Pro gating: voting / auto-deny / overflow are premium behaviours.
  const { hasProAccess, loading: planLoading } = useGuildPlan();
  const premiumLocked = !planLoading && !hasProAccess;
  const { locked: staffVotingLocked } = useGate("applications", "applications.staffVoting", premiumLocked);
  const { locked: autoDenyLocked } = useGate("applications", "applications.autoDeny", premiumLocked);
  const { locked: overflowLocked } = useGate("applications", "applications.overflow", premiumLocked);

  return (
    // The three DMs on the left, the review-behaviour settings on the right —
    // they are two different jobs, and interleaving them in one column made the
    // tab read as six unrelated cards.
    <div className={settingsGrid}>
      <div className="space-y-4 min-w-0">
      {DM_STAGES.map((stage) => (
        <SectionCard
          key={stage.key}
          icon={<MessageSquare className="w-3.5 h-3.5" />}
          iconColor={BRAND}
          title={t(stage.titleKey)}
        >
          <DmMessageEditor
            value={button[stage.key]}
            onChange={(next: DmMessage) => patch(stage.key, next)}
            placeholder={t(stage.placeholderKey)}
            readOnly={readOnly}
          />
        </SectionCard>
      ))}
      </div>

      <div className="space-y-4 min-w-0">
      <ProLockedArea locked={staffVotingLocked} plan="PRO" feature={t("app_staff_voting")}>
      <SectionCard
        icon={<Vote className="w-3.5 h-3.5" />}
        iconColor={BRAND}
        title={t("app_staff_voting")}
        description={t("app_staff_voting_desc")}
      >
        <div className="space-y-4">
          <SettingRow label={t("app_enable_voting")} hint={t("app_enable_voting_hint")}>
            <Switch
              checked={button.voting.enabled}
              onCheckedChange={(v) => patch("voting", { ...button.voting, enabled: v })}
              disabled={readOnly}
              className="data-[state=checked]:bg-[hsl(var(--foreground))]"
            />
          </SettingRow>

          {button.voting.enabled && (
            <div className="space-y-4 pt-1">
              <div>
                <label className={fieldLabel} htmlFor="app-required-votes">
                  {t("app_required_votes")}
                </label>
                <input
                  id="app-required-votes"
                  type="number"
                  min={1}
                  max={99}
                  value={button.voting.requiredVotes}
                  onChange={(e) =>
                    patch("voting", {
                      ...button.voting,
                      requiredVotes: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className={textInput}
                  disabled={readOnly}
                />
                <p className="text-[10px] text-muted-foreground mt-1.5">
                  {t("app_required_votes_hint")}
                </p>
              </div>

              <MultiRolePicker
                label={t("app_voter_roles")}
                desc={t("app_voter_roles_hint")}
                roles={roles}
                selected={button.voting.voterRoles}
                onChange={(ids) => patch("voting", { ...button.voting, voterRoles: ids })}
                readOnly={readOnly}
              />
            </div>
          )}
        </div>
      </SectionCard>
      </ProLockedArea>

      <ProLockedArea locked={autoDenyLocked} plan="PRO" feature={t("app_auto_deny")}>
      <SectionCard
        icon={<Clock className="w-3.5 h-3.5" />}
        iconColor={BRAND}
        title={t("app_auto_deny")}
        description={t("app_auto_deny_desc")}
      >
        <div className="space-y-4">
          <SettingRow label={t("app_enable_auto_deny")} hint={t("app_enable_auto_deny_hint")}>
            <Switch
              checked={button.autoDeny.enabled}
              onCheckedChange={(v) => patch("autoDeny", { ...button.autoDeny, enabled: v })}
              disabled={readOnly}
              className="data-[state=checked]:bg-[hsl(var(--foreground))]"
            />
          </SettingRow>

          {button.autoDeny.enabled && (
            <div>
              <label className={fieldLabel} htmlFor="app-auto-deny-days">
                {t("app_auto_deny_days")}
              </label>
              <input
                id="app-auto-deny-days"
                type="number"
                min={0}
                max={365}
                value={button.autoDeny.afterDays}
                onChange={(e) =>
                  patch("autoDeny", {
                    ...button.autoDeny,
                    afterDays: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className={textInput}
                disabled={readOnly}
              />
            </div>
          )}
        </div>
      </SectionCard>
      </ProLockedArea>

      <ProLockedArea locked={overflowLocked} plan="PRO" feature={t("app_overflow")}>
      <SectionCard
        icon={<Scissors className="w-3.5 h-3.5" />}
        iconColor={BRAND}
        title={t("app_overflow")}
        description={t("app_overflow_desc")}
      >
        <div className="space-y-2">
          {OVERFLOW_MODES.map((m) => {
            const active = button.overflow === m.key;
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => !readOnly && patch("overflow", m.key)}
                disabled={readOnly}
                className="w-full text-start px-4 py-3 rounded-[10px] border transition-all disabled:cursor-not-allowed"
                style={{
                  background: active ? brandAlpha(0.08) : undefined,
                  borderColor: active ? brandAlpha(0.35) : "hsl(var(--card-border))",
                }}
              >
                <p
                  className="text-sm font-semibold"
                  style={active ? { color: BRAND } : undefined}
                >
                  {t(m.titleKey)}
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5">{t(m.descKey)}</p>
              </button>
            );
          })}
        </div>
      </SectionCard>
      </ProLockedArea>
      </div>
    </div>
  );
}
