import { Button } from "@/components/ui/button";
import { Zap, Trash2 } from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";

export default function ActionList({
  panels, channels, onEdit, onDelete, readOnly = false,
}: {
  panels: any[];
  channels: any[];
  onEdit: (panel: any) => void;
  onDelete: (id: string) => void;
  readOnly?: boolean;
}) {
  const { colors } = useAppTheme();
  const { lang, _ } = useTranslation();
  const isAr = lang === "ar";
  const cardStyle = { background: colors.card, border: `1px solid ${colors.border}` };
  const subColor = { color: colors.sub };

  if (panels.length === 0) {
    return (
      <div className="text-center py-24 rounded-3xl" style={{ border: `1px solid ${colors.border}` }}>
        <Zap className="w-10 h-10 mx-auto mb-3" style={subColor} />
        <p className="text-sm" style={subColor}>{_("لا توجد actions بعد.", "No actions yet.", "Aucune action pour le moment.")}</p>
        <p className="text-xs mt-1" style={subColor}>{_("أنشئ أول action خاص بك!", "Create your first custom action!", "Créez votre première action personnalisée !")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {panels.map((panel) => {
        const btnCount = panel.buttons?.length || 0;
        const selCount = panel.selects?.length || 0;
        const rxnCount = panel.reactions?.length || 0;
        const ch = channels.find((c: any) => c.id === panel.targetChannel);
        return (
          <div key={panel.id} className={`p-5 rounded-2xl flex items-center justify-between transition-all ${isAr ? "flex-row-reverse" : ""}`} style={cardStyle}>
            <div className={`flex items-center gap-3 ${isAr ? "flex-row-reverse" : ""}`}>
              <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: colors.border }}>
                <Zap className="w-4 h-4" style={subColor} />
              </div>
              <div className={isAr ? "text-right" : "text-left"}>
                <h3 className="font-medium text-sm">{panel.name || "Untitled"}</h3>
                <p className="text-[10px]" style={subColor}>
                  {btnCount > 0 && `${btnCount} ${_("أزرار", "btn", "btn")}  `}
                  {selCount > 0 && `${selCount} ${_("قوائم", "sel", "sel")}  `}
                  {rxnCount > 0 && `${rxnCount} ${_("رياكشن", "rxn", "rxn")}`}
                  {ch && ` • #${ch.name}`}
                </p>
              </div>
            </div>
            <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : ""}`}>
              {!readOnly && (
                <Button variant="ghost" size="icon" className="text-red-500/60 hover:text-red-500 h-8 w-8 hover:bg-red-500/10" onClick={() => onDelete(panel.id)}>
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              )}
              <Button variant="outline" className="rounded-xl h-8 text-xs gap-1.5" style={{ borderColor: colors.border, color: colors.text }}
                onClick={() => onEdit(panel)}>
                {readOnly ? _("عرض", "View", "Voir") : _("تعديل", "Edit", "Modifier")}
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
