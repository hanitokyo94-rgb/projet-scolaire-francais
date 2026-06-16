import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { PlusCircle, Zap, Trash2 } from "lucide-react";
import { ReadOnlyBanner } from "@/components/permission-gate";

export default function ActionList({
  panels, channels, isAr, colors, cardStyle, subColor,
  setConfig, setView, setStep, deletePanel, defaultConfig, readOnly = false,
}: {
  panels: any[]; channels: any[]; isAr: boolean;
  colors: any; cardStyle: any; subColor: any;
  setConfig: (c: any) => void;
  setView: (v: "list" | "edit") => void;
  setStep: (s: number) => void;
  deletePanel: (id: string) => void;
  defaultConfig: (count: number) => any;
  readOnly?: boolean;
}) {
  return (
    <div className="min-h-screen font-sans" style={{ background: colors.bg, color: colors.text }} dir={isAr ? "rtl" : "ltr"}>
      <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="max-w-xl mx-auto p-4 md:p-8 pb-32">
        {readOnly && <ReadOnlyBanner lang={isAr ? "ar" : "en"} />}
        <div className="flex justify-between items-center mb-4">
          {!readOnly ? (
            <Button
              onClick={() => { setConfig(defaultConfig(panels.length)); setView("edit"); setStep(1); }}
              disabled={panels.length >= 20}
              className="rounded-full px-6 h-11 gap-2"
              style={{ background: panels.length >= 20 ? (colors.bg === "#000" ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)") : colors.text, color: panels.length >= 20 ? colors.sub : colors.bg }}
            >
              <PlusCircle className="w-4 h-4" />
              {isAr ? "إنشاء Action" : "New Action"}
            </Button>
          ) : <div />}
          <div className={isAr ? "text-right" : "text-left"}>
            <h2 className="font-bold text-base">{isAr ? "الإجراءات المخصصة" : "Custom Actions"}</h2>
            <p className="text-[11px]" style={subColor}>
              {panels.length}/20 {isAr ? "لوحة" : "panels"}
              {" · "}{isAr ? "أزرار وقوائم ورياكشن" : "buttons, selects & reactions"}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {panels.length === 0 ? (
            <div className="text-center py-24 rounded-3xl" style={{ border: `1px solid ${colors.border}` }}>
              <Zap className="w-10 h-10 mx-auto mb-3" style={subColor} />
              <p className="text-sm" style={subColor}>{isAr ? "لا توجد actions بعد." : "No actions yet."}</p>
              <p className="text-xs mt-1" style={subColor}>{isAr ? "أنشئ أول action خاص بك!" : "Create your first custom action!"}</p>
            </div>
          ) : panels.map((panel) => {
            const btnCount = panel.buttons?.length || 0;
            const selCount = panel.selects?.length || 0;
            const rxnCount = panel.reactions?.length || 0;
            const ch = channels.find((c: any) => c.id === panel.targetChannel);
            return (
              <div key={panel.id} className="p-5 rounded-2xl flex items-center justify-between" style={cardStyle}>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: colors.border }}>
                    <Zap className="w-4 h-4" style={subColor} />
                  </div>
                  <div className={isAr ? "text-right" : "text-left"}>
                    <h3 className="font-medium text-sm">{panel.name || "Untitled"}</h3>
                    <p className="text-[10px]" style={subColor}>
                      {btnCount > 0 && `${btnCount} ${isAr ? "أزرار" : "btn"}  `}
                      {selCount > 0 && `${selCount} ${isAr ? "قوائم" : "sel"}  `}
                      {rxnCount > 0 && `${rxnCount} ${isAr ? "رياكشن" : "rxn"}`}
                      {ch && ` • #${ch.name}`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {!readOnly && (
                    <Button variant="ghost" size="icon" className="text-red-500/60 hover:text-red-500 h-8 w-8" onClick={() => deletePanel(panel.id)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
                  <Button variant="outline" className="rounded-xl h-8 text-xs gap-1.5" style={{ borderColor: colors.border, color: colors.text }}
                    onClick={() => { setConfig({ ...defaultConfig(panels.length), ...panel }); setView("edit"); setStep(1); }}>
                    {readOnly ? (isAr ? "عرض" : "View") : (isAr ? "تعديل" : "Edit")}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}
