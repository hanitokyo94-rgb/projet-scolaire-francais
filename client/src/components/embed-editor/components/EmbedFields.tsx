import React from "react";
import { useParams } from "wouter";
import { Plus, GripVertical } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { AutoTextarea } from "./AutoTextarea";
import { CharCounter } from "./CharCounter";
import { insertAtCursor } from "../utils";
import { ORANGE } from "../types";
interface EmbedFieldsProps {
  fields: any[];
  addField: () => void;
  updateField: (id: string, updates: any) => void;
  removeField: (id: string) => void;
  registerFocus: (
    el: HTMLTextAreaElement | HTMLInputElement,
    setter: (v: string) => void,
  ) => void;
  activeTarget: React.MutableRefObject<{
    el: HTMLTextAreaElement | HTMLInputElement;
    setter: (v: string) => void;
  } | null>;
  maxFields: number;
  limits: any;
  isAr: boolean;
  config: any;
}
export function EmbedFields({
  fields,
  addField,
  updateField,
  removeField,
  registerFocus,
  activeTarget,
  maxFields,
  limits,
  isAr,
  config,
}: EmbedFieldsProps) {
  const { guildId } = useParams<{ guildId?: string }>();
  return (
    <div className="space-y-3 pt-2">
      {" "}
      {fields.map((f: any) => (
        <div
          key={f.id}
          className="rounded-xl border border-border bg-muted/40 p-3 space-y-2 group/field relative"
        >
          {" "}
          <div className="flex items-start gap-2">
            {" "}
            <GripVertical className="w-4 h-4 text-muted-foreground/30 mt-2 flex-shrink-0 cursor-grab active:cursor-grabbing" />{" "}
            <div className="flex-1 space-y-2">
              {" "}
              <div className="flex items-center gap-2 group/fname">
                {" "}
                <input
                  type="text"
                  value={f.name}
                  onChange={(e) => updateField(f.id, { name: e.target.value })}
                  onFocus={(e) =>
                    registerFocus(e.target, (v) =>
                      updateField(f.id, { name: v }),
                    )
                  }
                  placeholder={
                    config.emptyLabels?.fieldName ||
                    (isAr ? "اسم الحقل" : "Field name")
                  }
                  className="flex-1 bg-transparent outline-none text-xs font-bold text-foreground placeholder:text-muted-foreground/50"
                />{" "}
                <div className="opacity-0 group-focus-within/fname:opacity-100 group-hover/fname:opacity-100 transition-opacity flex items-center gap-1 select-none">
                  {" "}
                  <CharCounter value={f.name} max={limits.fieldName} />{" "}
                  <EmojiPicker
              guildId={guildId}
                    onSelect={(emoji) => {
                      const el = activeTarget.current?.el;
                      if (el)
                        insertAtCursor(
                          el,
                          el.value,
                          (v) => updateField(f.id, { name: v }),
                          emoji,
                        );
                      else updateField(f.id, { name: f.name + emoji });
                    }}
                    isAr={isAr}
                    triggerClassName="p-0.5 border-0 bg-transparent hover:bg-muted rounded"
                    placeholderText=" "
                  />{" "}
                </div>{" "}
              </div>{" "}
              <div className="flex items-center gap-2 group/fval">
                {" "}
                <AutoTextarea
                  value={f.value}
                  onChange={(v) => updateField(f.id, { value: v })}
                  onFocusTarget={registerFocus}
                  placeholder={
                    config.emptyLabels?.fieldValue ||
                    (isAr ? "قيمة الحقل" : "Field value")
                  }
                  className="text-xs text-foreground"
                />{" "}
                <div className="opacity-0 group-focus-within/fval:opacity-100 group-hover/fval:opacity-100 transition-opacity flex items-center gap-1 select-none">
                  {" "}
                  <CharCounter value={f.value} max={limits.fieldValue} />{" "}
                  <EmojiPicker
              guildId={guildId}
                    onSelect={(emoji) => {
                      const el = activeTarget.current?.el;
                      if (el)
                        insertAtCursor(
                          el,
                          el.value,
                          (v) => updateField(f.id, { value: v }),
                          emoji,
                        );
                      else updateField(f.id, { value: f.value + emoji });
                    }}
                    isAr={isAr}
                    triggerClassName="p-0.5 border-0 bg-transparent hover:bg-muted rounded"
                    placeholderText=" "
                  />{" "}
                </div>{" "}
              </div>{" "}
            </div>{" "}
            <div className="flex flex-col gap-1 shrink-0">
              {" "}
              <button
                onClick={() => removeField(f.id)}
                className="p-1.5 rounded-[10px] hover:bg-red-500/10 text-muted-foreground/70 hover:text-red-400 transition-all"
                title={isAr ? "حذف الحقل" : "Delete field"}
              >
                {" "}
                <Trash2 className="w-3.5 h-3.5" />{" "}
              </button>{" "}
              <label className="flex items-center gap-1 text-[9px] font-bold text-muted-foreground/70 cursor-pointer select-none">
                {" "}
                <input
                  type="checkbox"
                  checked={f.inline}
                  onChange={(e) =>
                    updateField(f.id, { inline: e.target.checked })
                  }
                  className="accent-current scale-90"
                  style={{ accentColor: ORANGE }}
                />{" "}
                {isAr ? "محاذاة" : "Inline"}{" "}
              </label>{" "}
            </div>{" "}
          </div>{" "}
        </div>
      ))}{" "}
      <div className="flex items-center justify-between pt-1 select-none">
        {" "}
        <button
          type="button"
          onClick={addField}
          disabled={fields.length >= maxFields}
          className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground hover:text-foreground disabled:opacity-30 px-3 py-2 rounded-xl bg-muted/60 hover:bg-muted transition-all border border-border"
        >
          {" "}
          <Plus className="w-3.5 h-3.5" />{" "}
          {isAr ? "إضافة حقل" : "Add Field"}{" "}
        </button>{" "}
        <span className="text-[10px] font-bold text-muted-foreground bg-muted/60 px-2 py-0.5 rounded-lg">
          {" "}
          {fields.length}/{maxFields}{" "}
        </span>{" "}
      </div>{" "}
    </div>
  );
}
