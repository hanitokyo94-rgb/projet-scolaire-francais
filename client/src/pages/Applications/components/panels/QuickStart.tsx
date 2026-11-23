import { Plus } from "lucide-react";
import { SectionCard } from "@/components/dashboard";
import { ContainerTemplateGallery, type ContainerTemplateCard } from "@/components/embed-editor/ContainerTemplateGallery";
import { useTranslation } from "@/hooks/use-translation";
import { TEMPLATES, type PanelTemplate } from "../../templates";
import { BRAND } from "../../styles";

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

  const cards: ContainerTemplateCard[] = TEMPLATES.map((tpl) => ({
    id: tpl.id,
    title: isAr ? tpl.nameAr : tpl.nameEn,
    subtitle: isAr ? tpl.buttonLabelAr : tpl.buttonLabelEn,
    accent: tpl.accent,
    background: tpl.background,
    icon: tpl.icon,
  }));

  return (
    <SectionCard
      icon={<Plus className="w-3.5 h-3.5" />}
      iconColor={BRAND}
      title={t("app_quick_start")}
      description={isAr ? "اختر تصميماً جاهزاً وابدأ من رسالة مرتبة خلال ثوانٍ." : "Pick a ready visual and start from a clean message in seconds."}
    >
      <ContainerTemplateGallery
        title={isAr ? "قوالب جاهزة" : "Ready-made templates"}
        description={isAr ? "خلفية وأيقونة وزر جاهز — عدّل التفاصيل من محرر Container V2 بعد الاختيار." : "A background, glass icon and ready button. Fine-tune the message in the Container V2 editor after selecting."}
        templates={cards}
        disabled={disabled}
        buttonLabel={isAr ? "استخدام القالب" : "Use template"}
        onSelect={(card) => {
          const template = TEMPLATES.find((item) => item.id === card.id);
          if (template) onPick(template);
        }}
      />

      <button
        type="button"
        onClick={onBlank}
        disabled={disabled}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-[10px] border border-dashed border-border/80 px-4 py-3 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Plus className="h-3.5 w-3.5" />
        {isAr ? "ابدأ من لوحة فارغة" : "Start with a blank panel"}
      </button>
    </SectionCard>
  );
}
