import { Plus } from "lucide-react";
import { Lock } from "@/components/ui/glass-icons";
import { useTranslation } from "@/hooks/use-translation";
import { BUTTON_STYLE_HEX } from "../../../constants";
import type { PanelButton } from "../types";

/** Renders `<:name:id>` / `<a:name:id>` as the CDN image, plain unicode as text. */
function ButtonEmoji({ emoji }: { emoji: string }) {
  if (!emoji) return null;
  const match = emoji.match(/^<(a)?:([a-zA-Z0-9_]+):(\d+)>$/);
  if (match) {
    const ext = match[1] ? "gif" : "png";
    return (
      <img
        src={`https://cdn.discordapp.com/emojis/${match[3]}.${ext}`}
        alt={match[2]}
        className="w-[18px] h-[18px] object-contain shrink-0"
      />
    );
  }
  return <span className="text-sm leading-none shrink-0">{emoji}</span>;
}

const BUTTON_SHAPE =
  "inline-flex items-center gap-1.5 h-8 px-4 rounded text-sm font-medium " +
  "text-white select-none max-w-[160px]";

/**
 * One Discord button, at Discord's own metrics (32px tall, 4px radius, its
 * exact style colors) so the preview is a fair representation of the real
 * message rather than a dashboard-styled approximation.
 */
export function ButtonPreview({ button }: { button: PanelButton }) {
  return (
    <span className={BUTTON_SHAPE} style={{ background: BUTTON_STYLE_HEX[button.style] }}>
      <ButtonEmoji emoji={button.emoji} />
      <span className="truncate">{button.label.trim() || "Button"}</span>
    </span>
  );
}

interface ButtonPreviewStripProps {
  buttons: PanelButton[];
  /** Opens that button's editor. Omit for a static preview. */
  onSelect?: (buttonId: string) => void;
  /** Appends a new button. Omit to hide the add tile (read-only, or at limit). */
  onAdd?: () => void;
  /** Shown in place of the add tile once the plan's button budget is spent. */
  limitLabel?: string | null;
}

/**
 * The action rows as Discord will lay them out: 5 buttons per row, wrapping.
 *
 * Unlike the buttons list, this shows **disabled buttons greyed rather than
 * hidden** — a button you switched off is still part of the panel you are
 * editing, and hiding it makes the strip look like the button was lost.
 */
export function ButtonPreviewStrip({
  buttons,
  onSelect,
  onAdd,
  limitLabel,
}: ButtonPreviewStripProps) {
  const { t } = useTranslation();

  const rows: PanelButton[][] = [];
  for (let i = 0; i < buttons.length; i += 5) rows.push(buttons.slice(i, i + 5));

  // Discord puts each action row on its own line at the message's own gap; the
  // add tile shares that line so it reads as part of the row rather than a
  // detached control floating under the message.
  return (
    <div className="flex flex-col gap-2" dir="ltr">
      {rows.map((row, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2">
          {row.map((b) =>
            onSelect ? (
              <button
                key={b.id}
                type="button"
                onClick={() => onSelect(b.id)}
                title={`${t("app_manage")} — ${b.label.trim() || t("app_untitled_button")}`}
                className={`${BUTTON_SHAPE} transition-all hover:brightness-110 hover:ring-2 hover:ring-white/25 ${
                  b.enabled ? "" : "opacity-40 grayscale"
                }`}
                style={{ background: BUTTON_STYLE_HEX[b.style] }}
              >
                <ButtonEmoji emoji={b.emoji} />
                <span className="truncate">{b.label.trim() || "Button"}</span>
              </button>
            ) : (
              <span key={b.id} className={b.enabled ? undefined : "opacity-40 grayscale"}>
                <ButtonPreview button={b} />
              </span>
            ),
          )}

          {/* The add tile trails the last row while that row has space, so 1-4
              buttons keep it inline the way Discord would place a 5th button. */}
          {onAdd && i === rows.length - 1 && row.length < 5 && (
            <AddTile onAdd={onAdd} label={t("app_add_button")} />
          )}
        </div>
      ))}

      {/* Only when the last row is full, or there are no rows at all. */}
      {onAdd && (rows.length === 0 || rows[rows.length - 1].length === 5) && (
        <div className="flex">
          <AddTile onAdd={onAdd} label={t("app_add_button")} />
        </div>
      )}

      {!onAdd && limitLabel && (
        <span className="inline-flex items-center gap-1.5 self-start text-[10px] text-zinc-500">
          <Lock className="w-3 h-3 shrink-0" />
          {limitLabel}
        </span>
      )}
    </div>
  );
}

/** Dashed twin of a real button, at the same 32px height so the row stays even. */
function AddTile({ onAdd, label }: { onAdd: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onAdd}
      className="inline-flex items-center gap-1.5 h-8 px-4 rounded text-xs font-semibold
        text-zinc-400 border border-dashed border-white/15 bg-white/[0.03] transition-all
        hover:text-white hover:border-white/30 hover:bg-white/[0.07]"
    >
      <Plus className="w-3.5 h-3.5" />
      {label}
    </button>
  );
}
