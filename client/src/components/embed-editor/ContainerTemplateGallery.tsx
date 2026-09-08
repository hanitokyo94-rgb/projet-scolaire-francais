import type { ReactNode } from "react";
import { ArrowUpLeft } from "lucide-react";
import { Sparkles } from "@/components/ui/glass-icons";

export interface ContainerTemplateCard {
  id: string;
  title: string;
  subtitle?: string;
  accent: string;
  background: string;
  icon: ReactNode;
}

export function ContainerTemplateGallery({
  title,
  description,
  templates,
  onSelect,
  disabled,
  buttonLabel = "استخدام القالب",
}: {
  title: string;
  description: string;
  templates: ContainerTemplateCard[];
  onSelect: (template: ContainerTemplateCard) => void;
  disabled?: boolean;
  buttonLabel?: string;
}) {
  return (
    <section className="rounded-2xl border border-border/70 bg-card/80 p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Sparkles className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {templates.map((template) => (
          <article
            key={template.id}
            className="group overflow-hidden rounded-2xl border border-border/70 bg-secondary/60 transition-transform duration-200 hover:-translate-y-0.5 hover:border-primary/40"
          >
            <div
              className="relative flex min-h-[142px] items-end overflow-hidden p-4"
              style={{
                backgroundImage: template.background,
                backgroundColor: template.accent,
              }}
            >
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent" />
              <div
                className="relative flex h-11 w-11 items-center justify-center rounded-2xl border border-white/30 bg-white/15 text-white shadow-[0_10px_30px_rgba(0,0,0,0.18)] backdrop-blur-xl"
                style={{ color: "#fff" }}
              >
                {template.icon}
              </div>
              <div className="relative min-w-0 px-3 text-white">
                <p className="truncate text-sm font-bold">{template.title}</p>
                {template.subtitle ? (
                  <p className="mt-0.5 truncate text-[11px] text-white/70">{template.subtitle}</p>
                ) : null}
              </div>
            </div>
            <div className="p-2">
              <button
                type="button"
                disabled={disabled}
                onClick={() => onSelect(template)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-foreground px-3 py-2.5 text-xs font-semibold text-background transition-colors hover:bg-foreground/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {buttonLabel}
                <ArrowUpLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
