import { AnimatePresence, motion } from "framer-motion";
import { Plus, ChevronUp, ChevronDown } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { Lock, MousePointerClick, Settings2 } from "@/components/ui/glass-icons";
import { SectionCard } from "@/components/dashboard";
import { Switch } from "@/components/ui/switch";
import { useTranslation } from "@/hooks/use-translation";
import { UsagePill } from "../../shared/UsagePill";
import { ButtonPreview } from "../button/ButtonPreviewStrip";
import { MAX_BUTTONS } from "../../../constants";
import { BRAND, secondaryButton, ghostIconButton, settingsColumn } from "../../../styles";
import type { Panel } from "../types";

interface PanelButtonsTabProps {
  panel: Panel;
  readOnly: boolean;
  /** `null` means unlimited. Already clamped to Discord's ceiling server-side. */
  buttonLimit: number | null;
  onOpenButton: (buttonId: string) => void;
  onAddButton: () => void;
  onDeleteButton: (buttonId: string) => void;
  onReorderButton: (buttonId: string, direction: -1 | 1) => void;
  onToggleButton: (buttonId: string, enabled: boolean) => void;
}

export function PanelButtonsTab({
  panel,
  readOnly,
  buttonLimit,
  onOpenButton,
  onAddButton,
  onDeleteButton,
  onReorderButton,
  onToggleButton,
}: PanelButtonsTabProps) {
  const { t } = useTranslation();
  const buttons = panel.buttons;

  // Discord's 25-per-message ceiling always applies, whatever the plan says.
  const effectiveLimit = Math.min(buttonLimit ?? MAX_BUTTONS, MAX_BUTTONS);
  const atLimit = buttons.length >= effectiveLimit;

  return (
    <SectionCard
      className={settingsColumn}
      icon={<MousePointerClick className="w-3.5 h-3.5" />}
      iconColor={BRAND}
      title={t("app_tab_buttons")}
      description={t("app_buttons_desc")}
      actions={<UsagePill used={buttons.length} limit={buttonLimit} />}
    >
      <div className="space-y-3">
        {buttons.length === 0 ? (
          <div className="py-10 text-center rounded-xl bg-secondary border border-dashed border-card-border">
            <MousePointerClick className="w-5 h-5 mx-auto mb-2 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">{t("app_no_buttons_yet")}</p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {buttons.map((b, idx) => (
              <motion.div
                key={b.id}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.15 }}
                className="flex items-center gap-3 p-3 rounded-xl bg-secondary border border-card-border"
              >
                {!readOnly && (
                  <div className="flex flex-col shrink-0">
                    <button
                      type="button"
                      onClick={() => onReorderButton(b.id, -1)}
                      disabled={idx === 0}
                      className={`${ghostIconButton} p-1`}
                      aria-label={t("move_up")}
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onReorderButton(b.id, 1)}
                      disabled={idx === buttons.length - 1}
                      className={`${ghostIconButton} p-1`}
                      aria-label={t("move_down")}
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2 flex-wrap min-w-0 flex-1">
                  <span className={b.enabled ? undefined : "opacity-40"}>
                    <ButtonPreview button={b} />
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-card border border-card-border text-muted-foreground">
                    {t("app_flow_dialog")}
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-card border border-card-border text-muted-foreground">
                    {t("app_questions_count", { count: b.questions.length })}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <Switch
                    checked={b.enabled}
                    onCheckedChange={(v) => onToggleButton(b.id, v)}
                    disabled={readOnly}
                    aria-label={t("enabled")}
                  />
                  <button
                    type="button"
                    onClick={() => onOpenButton(b.id)}
                    className={`${secondaryButton} h-8 px-3 text-xs`}
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                    {t("app_manage")}
                  </button>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => onDeleteButton(b.id)}
                      className={`${ghostIconButton} text-red-400 hover:bg-red-500/10 hover:text-red-400`}
                      aria-label={t("delete")}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        )}

        {!readOnly &&
          (atLimit ? (
            <div className="flex items-center justify-center gap-2 py-3 rounded-xl border border-dashed border-card-border">
              <Lock className="w-3.5 h-3.5 shrink-0 text-muted-foreground" />
              <span className="text-[11px] text-muted-foreground">
                {t("app_button_limit_reached", { limit: effectiveLimit })}
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={onAddButton}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-[10px] text-xs font-semibold text-muted-foreground border border-dashed border-card-border hover:border-[hsl(var(--foreground)/0.4)] hover:text-foreground transition-all"
            >
              <Plus className="w-3.5 h-3.5" /> {t("app_add_button")}
            </button>
          ))}
      </div>
    </SectionCard>
  );
}
