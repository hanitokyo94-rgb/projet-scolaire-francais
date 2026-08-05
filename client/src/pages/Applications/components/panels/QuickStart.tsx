import { Sparkles, Plus, ArrowRight } from "lucide-react";
import { SectionCard } from "@/components/dashboard";
import { useTranslation } from "@/hooks/use-translation";
import { TEMPLATES, type PanelTemplate } from "../../templates";
import { BRAND } from "../../styles";

/**
 * Template gallery shown under the panels table. Each card carries its own accent
 * hex (not the brand var) so the six templates stay visually distinguishable —
 * `${accent}18` tints only work because those are hex literals.
 */
export function QuickStart({
  onPick,
  onBlank,
  disabled,
}: {
  onPick: (tpl: PanelTemplate) => void;
  onBlank: () => void;
  disabled?: boolean;
}) {
  const { t, isAr } = useTranslation();

  return (
    <SectionCard
      icon={<Sparkles className="w-3.5 h-3.5" />}
      iconColor={BRAND}
      title={t("app_quick_start")}
      description={t("app_quick_start_desc")}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => onPick(tpl)}
            disabled={disabled}
            className="group text-start p-4 rounded-xl border border-card-border bg-secondary transition-all hover:border-[hsl(var(--brand)/0.4)] hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
          >
            <div className="flex items-start gap-3">
              <span
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  background: `${tpl.accent}18`,
                  color: tpl.accent,
                  border: `1px solid ${tpl.accent}2e`,
                }}
              >
                {tpl.icon}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground truncate">
                  {isAr ? tpl.nameAr : tpl.nameEn}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                  {isAr ? tpl.descAr : tpl.descEn}
                </p>
                <span
                  className="inline-flex items-center gap-1 mt-2 text-[10px] font-bold uppercase tracking-[0.06em] opacity-0 group-hover:opacity-100 transition-opacity"
                  style={{ color: tpl.accent }}
                >
                  {t("app_use_template")}
                  <ArrowRight className="w-3 h-3 rtl:rotate-180" />
                </span>
              </div>
            </div>
          </button>
        ))}

        {/* Blank panel — same card footprint so the grid stays even. */}
        <button
          type="button"
          onClick={onBlank}
          disabled={disabled}
          className="group text-start p-4 rounded-xl border border-dashed border-card-border transition-all hover:border-[hsl(var(--brand)/0.4)] hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
        >
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-secondary text-muted-foreground border border-card-border">
              <Plus className="w-5 h-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground truncate">
                {t("app_blank_panel")}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                {t("app_blank_panel_desc")}
              </p>
            </div>
          </div>
        </button>
      </div>
    </SectionCard>
  );
}
