import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { PlusCircle } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { BarChart3, Settings, Ticket } from "@/components/ui/glass-icons";
import { IconStack } from "@/components/reui/icon-stack";
import { ReadOnlyBanner } from "@/components/permission-gate";

interface TicketListProps {
  lang: string;
  colors: Record<string, string>;
  panels: any[];
  isMaxActive: boolean;
  subColor: Record<string, string>;
  cardStyle: Record<string, string>;
  onNewPanel: () => void;
  onEditPanel: (panel: any) => void;
  onDeletePanel: (id: string) => void;
  onViewOverview: () => void;
  readOnly?: boolean;
}

export default function TicketList({
  lang, colors, panels, isMaxActive, subColor, cardStyle,
  onNewPanel, onEditPanel, onDeletePanel, onViewOverview, readOnly = false,
}: TicketListProps) {
  const isAr = lang === "ar";
  const _ = (ar: string, en: string, fr: string) => {
    if (lang === "ar") return ar;
    if (lang === "fr") return fr;
    return en;
  };

  return (
    <div className="min-h-screen font-sans" style={{ background: colors.bg, color: colors.text }} dir={lang === "ar" ? "rtl" : "ltr"}>
      <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="max-w-xl mx-auto p-4 md:p-8 pb-32">
        {readOnly && <ReadOnlyBanner />}
        <div className={`flex justify-between items-center mb-4 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
          <Button variant="outline" onClick={onViewOverview}
            className="rounded-full px-4 h-9 gap-2 text-xs" style={{ borderColor: colors.border, color: colors.sub }}>
            <BarChart3 className="w-3.5 h-3.5" />
            {_("إحصائيات", "Overview", "Statistiques")}
          </Button>
          {!readOnly && (
            <Button onClick={onNewPanel} className="rounded-full px-6 h-11 gap-2" style={{ background: colors.text, color: colors.bg }}>
              <PlusCircle className="w-4 h-4" />
              {_("إنشاء لوحة", "New Panel", "Nouveau Panel")}
            </Button>
          )}
        </div>
        <div className="space-y-3">
          {panels.length === 0 ? (
            <div className="text-center py-16 rounded-3xl" style={{ border: `1px solid ${colors.border}` }}>
              <div className="flex justify-center mb-3">
                <IconStack className="h-[92px] w-[82px]" style={{ color: colors.text }}>
                  <Ticket size={20} />
                </IconStack>
              </div>
              <p className="text-sm" style={subColor}>{_("لم يتم إنشاء لوحات بعد.", "No panels created yet.", "Aucun panel créé pour le moment.")}</p>
            </div>
          ) : (
            panels.map((panel) => (
              <div key={panel.id} className={`p-5 rounded-2xl flex items-center justify-between transition-all ${lang === "ar" ? "flex-row-reverse" : ""}`} style={cardStyle}>
                <div className={`flex items-center gap-3 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
                  <Ticket className="w-4 h-4 shrink-0" style={subColor} />
                  <div className={lang === "ar" ? "text-right" : "text-left"}>
                    <h3 className="font-medium text-sm">{panel.name || "Untitled"}</h3>
                    <p className="text-[10px]" style={subColor}>{panel.options?.length || 0} {_("خيارات", "options", "options")}</p>
                  </div>
                </div>
                <div className={`flex items-center gap-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
                  <Button variant="ghost" size="icon" className="text-red-500/60 hover:text-red-500 h-8 w-8 hover:bg-red-500/10" onClick={() => onDeletePanel(panel.id)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                  <Button variant="outline" className="rounded-xl h-8 text-xs gap-1.5" style={{ borderColor: colors.border, color: colors.text }} onClick={() => onEditPanel(panel)}>
                    <Settings className="w-3 h-3" />
                    {readOnly ? _("عرض", "View", "Voir") : _("تعديل", "Edit", "Modifier")}
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </motion.div>
    </div>
  );
}
