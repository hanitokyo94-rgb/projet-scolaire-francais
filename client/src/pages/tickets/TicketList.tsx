import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Ticket, BarChart3, PlusCircle, Trash2, Settings } from "lucide-react";
import { ReadOnlyBanner } from "@/components/permission-gate";

interface TicketListProps {
  isAr: boolean;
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
  isAr, colors, panels, isMaxActive, subColor, cardStyle,
  onNewPanel, onEditPanel, onDeletePanel, onViewOverview, readOnly = false,
}: TicketListProps) {
  return (
    <div className="min-h-screen font-sans" style={{ background: colors.bg, color: colors.text }} dir={isAr ? "rtl" : "ltr"}>
      <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="max-w-xl mx-auto p-4 md:p-8 pb-32">
        {readOnly && <ReadOnlyBanner lang={isAr ? "ar" : "en"} />}
        <div className="flex justify-between items-center mb-4">
          <Button variant="outline" onClick={onViewOverview}
            className="rounded-full px-4 h-9 gap-2 text-xs" style={{ borderColor: colors.border, color: colors.sub }}>
            <BarChart3 className="w-3.5 h-3.5" />
            {isAr ? "إحصائيات" : "Overview"}
          </Button>
          {!readOnly && (
            <Button onClick={onNewPanel} className="rounded-full px-6 h-11 gap-2" style={{ background: colors.text, color: colors.bg }}>
              <PlusCircle className="w-4 h-4" />
              {isAr ? "إنشاء لوحة" : "New Panel"}
            </Button>
          )}
        </div>
        <div className="space-y-3">
          {panels.length === 0 ? (
            <div className="text-center py-24 rounded-3xl" style={{ border: `1px solid ${colors.border}` }}>
              <Ticket className="w-10 h-10 mx-auto mb-3" style={subColor} />
              <p className="text-sm" style={subColor}>{isAr ? "لم يتم إنشاء لوحات بعد." : "No panels created yet."}</p>
            </div>
          ) : (
            panels.map((panel) => (
              <div key={panel.id} className="p-5 rounded-2xl flex items-center justify-between transition-all" style={cardStyle}>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: colors.border }}>
                    <Ticket className="w-4 h-4" style={subColor} />
                  </div>
                  <div className={isAr ? "text-right" : "text-left"}>
                    <h3 className="font-medium text-sm">{panel.name || "Untitled"}</h3>
                    <p className="text-[10px]" style={subColor}>{panel.options?.length || 0} {isAr ? "خيارات" : "options"}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="icon" className="text-red-500/60 hover:text-red-500 h-8 w-8 hover:bg-red-500/10" onClick={() => onDeletePanel(panel.id)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                  <Button variant="outline" className="rounded-xl h-8 text-xs gap-1.5" style={{ borderColor: colors.border, color: colors.text }} onClick={() => onEditPanel(panel)}>
                    <Settings className="w-3 h-3" />
                    {isAr ? "تعديل" : "Edit"}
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
