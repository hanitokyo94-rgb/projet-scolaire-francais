import { Hash, MousePointerClick, ShieldCheck, Timer } from "@/components/ui/glass-icons";
import { SectionCard, SettingRow } from "@/components/dashboard";
import { CustomSelect } from "@/components/ui/custom-select";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { Switch } from "@/components/ui/switch";
import { useTranslation } from "@/hooks/use-translation";
import { MultiRolePicker } from "../../../shared/RolePicker";
import { ButtonPreview } from "../ButtonPreviewStrip";
import { BUTTON_STYLE_HEX, BUTTON_STYLE_NAMES } from "../../../../constants";
import { BRAND, fieldLabel, textInput, settingsGrid } from "../../../../styles";
import type { ButtonStyleName, ButtonTabProps } from "../../types";

/** Cooldown presets in ms. 0 = no cooldown. */
const COOLDOWNS: { value: number; key: string }[] = [
  { value: 0, key: "app_cooldown_none" },
  { value: 3_600_000, key: "app_cooldown_1h" },
  { value: 86_400_000, key: "app_cooldown_1d" },
  { value: 604_800_000, key: "app_cooldown_7d" },
  { value: 2_592_000_000, key: "app_cooldown_30d" },
];

export function ButtonGeneralTab({
  button,
  patch,
  channels,
  roles,
  guildId,
  readOnly,
}: ButtonTabProps) {
  const { t, isAr } = useTranslation();

  const channelOptions = channels.map((c) => ({
    value: c.id,
    label: `# ${c.name}`,
    icon: <Hash className="w-4 h-4 text-muted-foreground" />,
  }));

  return (
    // Explicit columns rather than auto-flow: the appearance card is roughly as
    // tall as the other two stacked, so letting the grid place them itself would
    // leave a ragged gap under whichever landed second.
    <div className={settingsGrid}>
      <div className="space-y-4 min-w-0">
      <SectionCard
        icon={<MousePointerClick className="w-3.5 h-3.5" />}
        iconColor={BRAND}
        title={t("app_submission_flow")}
        description={t("app_submission_flow_desc")}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-3">
            <div>
              <label className={fieldLabel}>{t("emoji")}</label>
              <EmojiPicker
                guildId={guildId || ""}
                isAr={isAr}
                onSelect={(emoji: string) => patch("emoji", emoji)}
                triggerClassName="h-10 w-14 rounded-xl border border-card-border bg-secondary text-base"
                value={button.emoji || ""}
                placeholderText={button.emoji || "🎯"}
              />
            </div>
            <div>
              <label className={fieldLabel} htmlFor="app-button-label">
                {t("app_button_label")}
              </label>
              <input
                id="app-button-label"
                value={button.label}
                onChange={(e) => patch("label", e.target.value)}
                className={textInput}
                placeholder={t("apply")}
                disabled={readOnly}
              />
            </div>
          </div>

          <div>
            <label className={fieldLabel}>{t("color")}</label>
            <div className="flex items-center gap-2 flex-wrap">
              {BUTTON_STYLE_NAMES.map((style: ButtonStyleName) => {
                const active = button.style === style;
                return (
                  <button
                    key={style}
                    type="button"
                    onClick={() => !readOnly && patch("style", style)}
                    disabled={readOnly}
                    title={style}
                    aria-label={style}
                    aria-pressed={active}
                    className={`w-9 h-9 rounded-[10px] transition-all disabled:cursor-not-allowed ${
                      active ? "scale-105" : "opacity-60 hover:opacity-100"
                    }`}
                    style={{
                      background: BUTTON_STYLE_HEX[style],
                      // The halo color is the swatch's own hex — data, not a class,
                      // so it has to be an inline rather than a ring utility.
                      boxShadow: active ? `0 0 0 3px ${BUTTON_STYLE_HEX[style]}55` : undefined,
                    }}
                  />
                );
              })}
            </div>
          </div>

          <div>
            <label className={fieldLabel}>{t("preview")}</label>
            <div className="p-4 rounded-xl bg-secondary border border-card-border" dir="ltr">
              <ButtonPreview button={button} />
            </div>
          </div>

          <div>
            <label className={fieldLabel}>{t("app_flow_type")}</label>
            <CustomSelect
              value="dialog"
              onChange={() => {}}
              searchable={false}
              disabled
              options={[{ value: "dialog", label: t("app_flow_dialog") }]}
            />
            <p className="text-[10px] text-muted-foreground mt-1.5">
              {t("app_flow_dialog_hint")}
            </p>
          </div>
        </div>
      </SectionCard>
      </div>

      <div className="space-y-4 min-w-0">
      <SectionCard
        icon={<ShieldCheck className="w-3.5 h-3.5" />}
        iconColor={BRAND}
        title={t("app_staff_review")}
        description={t("app_staff_review_desc")}
      >
        <div className="space-y-4">
          <div>
            <label className={fieldLabel}>{t("review_channel")}</label>
            <CustomSelect
              value={button.reviewChannelId}
              onChange={(val) => patch("reviewChannelId", val)}
              placeholder={t("select_channel")}
              disabled={readOnly}
              options={channelOptions}
            />
          </div>

          <MultiRolePicker
            label={t("reviewers")}
            desc={t("can_accept_reject")}
            roles={roles}
            selected={button.reviewerRoles}
            onChange={(ids) => patch("reviewerRoles", ids)}
            readOnly={readOnly}
          />

          <SettingRow label={t("app_add_thread")} hint={t("app_add_thread_hint")}>
            <Switch
              checked={button.addThread}
              onCheckedChange={(v) => patch("addThread", v)}
              disabled={readOnly}
              className="data-[state=checked]:bg-[hsl(var(--foreground))]"
            />
          </SettingRow>
        </div>
      </SectionCard>

      <SectionCard
        icon={<Timer className="w-3.5 h-3.5" />}
        iconColor={BRAND}
        title={t("app_limits_cooldowns")}
        description={t("app_limits_cooldowns_desc")}
      >
        {/* Stacked, not side-by-side: this card now sits in a half-width column,
            so splitting it again would give each field ~140px. */}
        <div className="space-y-4">
          <div>
            <label className={fieldLabel}>{t("app_cooldown")}</label>
            <CustomSelect
              value={String(button.cooldownMs)}
              onChange={(val) => patch("cooldownMs", Number(val))}
              searchable={false}
              disabled={readOnly}
              options={COOLDOWNS.map((c) => ({ value: String(c.value), label: t(c.key) }))}
            />
          </div>
          <div>
            <label className={fieldLabel} htmlFor="app-max-pending">
              {t("app_max_pending")}
            </label>
            <input
              id="app-max-pending"
              type="number"
              min={0}
              max={99}
              value={button.maxPending}
              onChange={(e) => patch("maxPending", Math.max(0, Number(e.target.value) || 0))}
              className={textInput}
              disabled={readOnly}
            />
            <p className="text-[10px] text-muted-foreground mt-1.5">
              {t("app_max_pending_hint")}
            </p>
          </div>
        </div>
      </SectionCard>
      </div>
    </div>
  );
}
