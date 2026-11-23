import React from "react";
import { Plus, AlignLeft, AlignJustify } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { MessageSquare } from "@/components/ui/glass-icons";
import { useAppTheme } from "@/lib/use-app-theme";
import { Switch } from "@/components/ui/switch";

export interface ModalOpenQuestion {
  id?: string;
  label: string;
  placeholder: string;
  required: boolean;
  long: boolean;
}

export interface ModalOpenConfig {
  enabled: boolean;
  title?: string;
  description?: string;
  questions: ModalOpenQuestion[];
}

interface ModalOpenEditorProps {
  value: ModalOpenConfig;
  onChange: (value: ModalOpenConfig) => void;
  isAr?: boolean;
  disabled?: boolean;
}

const makeQuestion = (): ModalOpenQuestion => ({
  id: Math.random().toString(36).slice(2, 9),
  label: "",
  placeholder: "",
  required: true,
  long: false,
});

export function ModalOpenEditor({ value, onChange, isAr = false, disabled = false }: ModalOpenEditorProps) {
  const { isDark, colors } = useAppTheme();
  const dir = isAr ? "rtl" : "ltr";
  const inputStyle: React.CSSProperties = {
    background: isDark ? "rgba(255,255,255,0.04)" : "hsl(var(--input))",
    borderColor: colors.border,
    color: colors.text,
  };
  const update = (patch: Partial<ModalOpenConfig>) => onChange({ ...value, ...patch });
  const updateQuestion = (index: number, patch: Partial<ModalOpenQuestion>) => {
    const questions = value.questions.map((question, i) => i === index ? { ...question, ...patch } : question);
    update({ questions });
  };
  const removeQuestion = (index: number) => update({ questions: value.questions.filter((_, i) => i !== index) });

  return (
    <section className="modal-open-editor w-full min-w-0 space-y-3 rounded-2xl border p-3 sm:p-4" style={{ background: colors.card, borderColor: colors.border }} dir={dir}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "hsl(var(--secondary))", color: colors.text }}>
            <MessageSquare className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold" style={{ color: colors.text }}>{isAr ? "Modal Open" : "Modal Open"}</h3>
            <p className="mt-0.5 text-[11px]" style={{ color: colors.sub }}>{isAr ? "أسئلة تظهر عند فتح التذكرة" : "Questions shown when opening the ticket"}</p>
          </div>
        </div>
        <Switch checked={value.enabled} disabled={disabled} onCheckedChange={(enabled) => update({ enabled })} />
      </div>

      {value.enabled && (
        <div className="space-y-3 border-t pt-3" style={{ borderColor: colors.border }}>
          <div className="grid gap-2 sm:grid-cols-2">
            <input value={value.title || ""} disabled={disabled} onChange={(e) => update({ title: e.target.value })} placeholder={isAr ? "عنوان المودال" : "Modal title"} className="min-w-0 rounded-xl border px-3 py-2.5 text-sm outline-none" style={inputStyle} />
            <input value={value.description || ""} disabled={disabled} onChange={(e) => update({ description: e.target.value })} placeholder={isAr ? "وصف المودال (اختياري)" : "Modal description (optional)"} className="min-w-0 rounded-xl border px-3 py-2.5 text-sm outline-none" style={inputStyle} />
          </div>

          <div className="space-y-2">
            {value.questions.map((question, index) => (
              <div key={question.id || index} className="space-y-2 rounded-xl border p-3" style={{ background: isDark ? "rgba(255,255,255,0.025)" : "hsl(var(--secondary) / 0.45)", borderColor: colors.border }}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: colors.sub }}><MessageSquare className="h-3.5 w-3.5" />{isAr ? `السؤال ${index + 1}` : `Question ${index + 1}`}</div>
                  <button type="button" disabled={disabled} onClick={() => removeQuestion(index)} className="rounded-[10px] p-1" style={{ color: colors.sub }} aria-label={isAr ? "حذف السؤال" : "Remove question"}><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
                <input value={question.label} disabled={disabled} onChange={(e) => updateQuestion(index, { label: e.target.value })} placeholder={isAr ? "نص السؤال" : "Question label"} className="w-full min-w-0 rounded-xl border px-3 py-2.5 text-sm outline-none" style={inputStyle} />
                <input value={question.placeholder} disabled={disabled} onChange={(e) => updateQuestion(index, { placeholder: e.target.value })} placeholder={isAr ? "تلميح الإجابة (اختياري)" : "Answer placeholder (optional)"} className="w-full min-w-0 rounded-xl border px-3 py-2.5 text-sm outline-none" style={inputStyle} />
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" disabled={disabled} onClick={() => updateQuestion(index, { long: false })} className="flex min-w-0 items-center justify-center gap-1.5 rounded-[10px] border px-2 py-2 text-[11px] font-semibold" style={{ background: !question.long ? colors.text : "transparent", color: !question.long ? colors.bg : colors.sub, borderColor: colors.border }}><AlignLeft className="h-3.5 w-3.5" />{isAr ? "قصير" : "Short"}</button>
                  <button type="button" disabled={disabled} onClick={() => updateQuestion(index, { long: true })} className="flex min-w-0 items-center justify-center gap-1.5 rounded-[10px] border px-2 py-2 text-[11px] font-semibold" style={{ background: question.long ? colors.text : "transparent", color: question.long ? colors.bg : colors.sub, borderColor: colors.border }}><AlignJustify className="h-3.5 w-3.5" />{isAr ? "طويل" : "Long"}</button>
                </div>
                <label className="flex items-center gap-2 text-[11px]" style={{ color: colors.sub }}><Switch checked={question.required} disabled={disabled} onCheckedChange={(required) => updateQuestion(index, { required })} />{isAr ? "إجابة إلزامية" : "Required answer"}</label>
              </div>
            ))}
            {value.questions.length < 5 && (
              <button type="button" disabled={disabled} onClick={() => update({ questions: [...value.questions, makeQuestion()] })} className="flex w-full items-center justify-center gap-2 rounded-[10px] border px-3 py-2.5 text-xs font-semibold" style={{ borderColor: colors.border, color: colors.text }}><Plus className="h-3.5 w-3.5" />{isAr ? "إضافة سؤال" : "Add question"}</button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
