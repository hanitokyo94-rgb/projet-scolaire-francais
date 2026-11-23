import { TextureButton as Button } from "@/components/ui/texture-button";
import { Trash2 } from "@/components/ui/glass-icons";
import { Zap } from "@/components/ui/glass-icons";
import { EmptyState } from "@/components/dashboard";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
export default function ActionList({
  panels,
  channels,
  onEdit,
  onDelete,
  readOnly = false,
}: {
  panels: any[];
  channels: any[];
  onEdit: (panel: any) => void;
  onDelete: (id: string) => void;
  readOnly?: boolean;
}) {
  const { colors } = useAppTheme();
  const { lang, t } = useTranslation();
  const isAr = lang === "ar";
  const cardStyle = {
    background: colors.card,
    border: `1px solid ${colors.border}`,
  };
  const subColor = { color: colors.sub };
  if (panels.length === 0) {
    // Shared empty frame: reui isometric 3D stack carrying the Custom Actions
    // sidebar glyph (auto-resolved from the current path).
    return (
      <EmptyState
        title={t("no_actions_yet")}
        description={t("create_your_first_custom")}
      />
    );
  }
  return (
    <div className="space-y-3">
      {" "}
      {panels.map((panel) => {
        const btnCount = panel.buttons?.length || 0;
        const selCount = panel.selects?.length || 0;
        const rxnCount = panel.reactions?.length || 0;
        const ch = channels.find((c: any) => c.id === panel.targetChannel);
        return (
          <div
            key={panel.id}
            className={`p-5 rounded-2xl flex items-center justify-between transition-all ${isAr ? "flex-row-reverse" : ""}`}
            style={cardStyle}
          >
            {" "}
            <div
              className={`flex items-center gap-3 ${isAr ? "flex-row-reverse" : ""}`}
            >
              {" "}
              <Zap className="w-4 h-4 shrink-0" style={subColor} />{" "}
              <div className={isAr ? "text-right" : "text-left"}>
                {" "}
                <h3 className="font-medium text-sm">
                  {panel.name || "Untitled"}
                </h3>{" "}
                <p className="text-[10px]" style={subColor}>
                  {" "}
                  {btnCount > 0 && `${btnCount} ${t("btn")} `}{" "}
                  {selCount > 0 && `${selCount} ${t("sel")} `}{" "}
                  {rxnCount > 0 && `${rxnCount} ${t("rxn")}`}{" "}
                  {ch && ` • #${ch.name}`}{" "}
                </p>{" "}
              </div>{" "}
            </div>{" "}
            <div
              className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : ""}`}
            >
              {" "}
              {!readOnly && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-red-500/60 hover:text-red-500 h-8 w-8 hover:bg-red-500/10"
                  onClick={() => onDelete(panel.id)}
                >
                  {" "}
                  <Trash2 className="w-3.5 h-3.5" />{" "}
                </Button>
              )}{" "}
              <Button
                variant="outline"
                className="rounded-[10px] h-8 text-xs gap-1.5"
                style={{ borderColor: colors.border, color: colors.text }}
                onClick={() => onEdit(panel)}
              >
                {" "}
                {readOnly ? t("view") : t("edit")}{" "}
              </Button>{" "}
            </div>{" "}
          </div>
        );
      })}{" "}
    </div>
  );
}
