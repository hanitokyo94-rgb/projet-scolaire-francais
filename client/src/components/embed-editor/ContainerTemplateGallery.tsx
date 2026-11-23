import { useRef } from "react";
import type { ReactNode, PointerEvent as ReactPointerEvent, MouseEvent as ReactMouseEvent } from "react";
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
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef({ active: false, moved: false, startX: 0, scrollLeft: 0 });

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || e.pointerType !== "mouse") return; // touch/pen use native scrolling
    const el = scrollerRef.current;
    if (!el) return;
    drag.current = { active: true, moved: false, startX: e.clientX, scrollLeft: el.scrollLeft };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d.active) return;
    const el = scrollerRef.current;
    if (!el) return;
    const dx = e.clientX - d.startX;
    if (!d.moved && Math.abs(dx) > 6) {
      d.moved = true;
      el.classList.add("is-dragging");
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* pointer already released */
      }
    }
    if (d.moved) el.scrollLeft = d.scrollLeft - dx;
  };

  const endDrag = () => {
    drag.current.active = false;
    scrollerRef.current?.classList.remove("is-dragging");
  };

  // Swallow the click that follows a drag so cards/buttons don't fire.
  const handleClickCapture = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (drag.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      drag.current.moved = false;
    }
  };

  return (
    <section className="rounded-2xl border border-border/70 bg-card/80 p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center text-primary">
          <Sparkles className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>
        </div>
      </div>

      <div
        ref={scrollerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={endDrag}
        onClickCapture={handleClickCapture}
        className="template-gallery-scroller -mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-2"
      >
        {templates.map((template) => (
          <article
            key={template.id}
            className="group w-[230px] shrink-0 snap-start overflow-hidden rounded-2xl bg-secondary/60 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/10"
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
                className="flex w-full items-center justify-center gap-2 rounded-[10px] bg-foreground px-3 py-2.5 text-xs font-semibold text-background transition-colors hover:bg-foreground/90 disabled:cursor-not-allowed disabled:opacity-50"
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
