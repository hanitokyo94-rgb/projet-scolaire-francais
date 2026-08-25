import { useCallback } from "react";
import { Settings2, Send, Trash2, MessageSquare, Hash, AlertCircle } from "lucide-react";
import { SectionCard } from "@/components/dashboard";
import { CustomSelect } from "@/components/ui/custom-select";
import { EmbedEditor, type EmbedData } from "@/components/embed-editor/EmbedEditor";
import { useTranslation } from "@/hooks/use-translation";
import { ButtonPreviewStrip } from "../button/ButtonPreviewStrip";
import { PLACEHOLDERS, MAX_BUTTONS } from "../../../constants";
import {
  BRAND,
  fieldLabel,
  textInput,
  primaryButton,
  secondaryButton,
} from "../../../styles";
import type { PanelTabProps } from "../types";

interface PanelGeneralTabProps extends PanelTabProps {
  onDelete: () => void;
  onSendPanel: () => void;
  sending: boolean;
  /** Opens a button's editor — the strip under the embed navigates through this. */
  onOpenButton: (buttonId: string) => void;
  onAddButton: () => void;
  /** `null` means unlimited. Already clamped to Discord's ceiling server-side. */
  buttonLimit: number | null;
}

/**
 * Panel-level settings, laid out the way the Temp Voice panel tab is: the
 * Discord message fills the left column, the actions that *do* something with
 * it (pick a channel, send, delete) sit in a narrow rail on the right.
 *
 * `PanelMessage` is structurally the editor's `EmbedData` — it is stored that
 * way on purpose, so no adapter is needed in either direction.
 */
export function PanelGeneralTab({
  panel,
  patch,
  channels,
  readOnly,
  onDelete,
  onSendPanel,
  sending,
  onOpenButton,
  onAddButton,
  buttonLimit,
}: PanelGeneralTabProps) {
  const { t, isAr } = useTranslation();

  const handleMessageChange = useCallback(
    (next: EmbedData) => {
      if (readOnly) return;
      // The editor may omit optional keys; the stored shape requires them, so
      // merge over the current message rather than replacing it wholesale.
      patch("message", { ...panel.message, ...next });
    },
    [readOnly, patch, panel.message],
  );

  const canSend = !readOnly && !!panel.channelId && !!panel.name.trim();

  // Discord's 25-per-message ceiling always applies, whatever the plan says.
  const effectiveLimit = Math.min(buttonLimit ?? MAX_BUTTONS, MAX_BUTTONS);
  const atLimit = panel.buttons.length >= effectiveLimit;

  return (
    // The editor column is capped rather than fluid: the embed preview inside is
    // a fixed 520px, so extra width past ~760px only pads it. The right rail is
    // fixed at 340px and the whole grid is centred, which keeps the two columns
    // proportioned on a full-bleed page instead of drifting apart.
    <div className="grid gap-6 items-start justify-center xl:grid-cols-[minmax(0,760px)_340px]">
      {/* The Temp Voice panel card, not a SectionCard: the embed editor renders
          its own dark Discord chrome, and the light-theme card around it would
          fight with that. Same border/background/padding as that page. */}
      <div className="rounded-2xl border border-[#26282e] bg-[#16171a] p-6 shadow-lg min-w-0">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl shrink-0 flex items-center justify-center bg-white/[0.06]">
              <MessageSquare className="w-4 h-4" style={{ color: BRAND }} />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-white tracking-tight">
                {t("app_panel_message")}
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">{t("app_panel_message_desc")}</p>
            </div>
          </div>
          <span className="shrink-0 px-2.5 h-7 inline-flex items-center rounded-full text-[11px] font-bold tabular-nums text-zinc-400 bg-white/[0.06] border border-white/10">
            <span dir="ltr">
              {panel.buttons.length} / {buttonLimit === null ? "∞" : effectiveLimit}
            </span>
          </span>
        </div>

        {/* The editor renders `children` directly under the embed preview —
            the same spot Discord puts the action row, so the strip is truthful.
            Every section is enabled: this message is the panel's whole front
            door, so authors need the full embed, not a stripped-down one. */}
        <EmbedEditor
          value={panel.message}
          onChange={handleMessageChange}
          config={{
            mode: "container-v2",
            isAr,
            placeholders: PLACEHOLDERS,
            showContent: true,
            showAuthor: true,
            showThumbnail: true,
            showImage: true,
            showFooter: true,
            showFields: true,
            showTimestampToggle: true,
          }}
        >
          <ButtonPreviewStrip
            buttons={panel.buttons}
            onSelect={onOpenButton}
            onAdd={!readOnly && !atLimit ? onAddButton : undefined}
            limitLabel={
              readOnly ? null : t("app_button_limit_reached", { limit: effectiveLimit })
            }
          />
        </EmbedEditor>

        {/* Below the editor, not inside it: the editor's children slot is the
            message's own action row, and a caption there would render as part
            of the Discord message the author is composing. */}
        {panel.buttons.length > 0 && (
          <p
            className="text-[11px] text-zinc-500 mt-3 pt-3 border-t border-white/[0.06]"
            dir={isAr ? "rtl" : "ltr"}
          >
            {t("app_strip_hint")}
          </p>
        )}
      </div>

      <div className="space-y-4">
        <SectionCard
          icon={<Settings2 className="w-3.5 h-3.5" />}
          iconColor={BRAND}
          title={t("app_basics")}
          description={t("app_basics_desc")}
        >
          <div className="space-y-3">
            <div>
              <label className={fieldLabel} htmlFor="app-panel-name">
                {t("panel_name")}
              </label>
              <input
                id="app-panel-name"
                value={panel.name}
                onChange={(e) => patch("name", e.target.value)}
                className={textInput}
                placeholder={t("app_panel_name_placeholder")}
                disabled={readOnly}
              />
            </div>

            <div>
              <label className={fieldLabel}>{t("apply_channel")}</label>
              <CustomSelect
                value={panel.channelId}
                onChange={(val) => patch("channelId", val)}
                placeholder={t("select_channel")}
                disabled={readOnly}
                searchable
                options={channels.map((c) => ({
                  value: c.id,
                  label: `# ${c.name}`,
                  icon: <Hash className="w-4 h-4 text-muted-foreground" />,
                }))}
              />
            </div>
          </div>
        </SectionCard>

        {/* Publishing is its own card: it acts on Discord, while Basics only
            edits local state, and burying Send under two inputs made a
            destructive-ish action look like a third field. */}
        {!readOnly && (
          <SectionCard
            icon={<Send className="w-3.5 h-3.5" />}
            iconColor={BRAND}
            title={t("app_publish")}
            description={t("app_publish_desc")}
          >
            <div className="space-y-2">
              <button
                type="button"
                onClick={onSendPanel}
                disabled={!canSend || sending}
                className={`${primaryButton} w-full justify-center`}
                title={canSend ? undefined : t("app_send_needs_channel")}
              >
                <Send className="w-3.5 h-3.5" />
                {sending ? t("saving") : t("send")}
              </button>
              {!canSend && (
                <p className="flex items-start gap-1.5 text-[10px] text-amber-500">
                  <AlertCircle className="w-3 h-3 shrink-0 mt-px" />
                  {t("app_send_needs_channel")}
                </p>
              )}
            </div>
          </SectionCard>
        )}

        {!readOnly && (
          <SectionCard
            icon={<Trash2 className="w-3.5 h-3.5" />}
            iconColor="#ef4444"
            title={t("app_delete_panel")}
            description={t("app_delete_panel_desc")}
          >
            <button
              type="button"
              onClick={onDelete}
              className={`${secondaryButton} w-full justify-center text-red-400 hover:border-red-500/40 hover:bg-red-500/10`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              {t("app_delete_panel")}
            </button>
          </SectionCard>
        )}
      </div>
    </div>
  );
}
