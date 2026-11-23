import { GripVertical, Plus } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { EmbedField } from "./types";
export function EmbedFields({
  fields,
  addField,
  removeField,
  updateField,
  isAr,
  inputStyle,
  labelStyle,
  inputBg,
  borderColor,
  mutedColor,
}: {
  fields: EmbedField[];
  addField: () => void;
  removeField: (i: number) => void;
  updateField: (i: number, patch: Partial<EmbedField>) => void;
  isAr: boolean;
  inputStyle: any;
  labelStyle: any;
  inputBg: string;
  borderColor: string;
  mutedColor: string;
}) {
  return (
    <div>
      {" "}
      <div className="flex items-center justify-between mb-1">
        {" "}
        <span style={labelStyle}>{isAr ? "الحقول" : "Fields"}</span>{" "}
        <button
          onClick={addField}
          className="flex items-center gap-1 text-xs font-medium"
          style={{ color: "#00AFF4" }}
        >
          {" "}
          <Plus className="w-3 h-3" /> {isAr ? "إضافة" : "Add"}{" "}
        </button>{" "}
      </div>{" "}
      {fields.map((field, i) => (
        <div
          key={i}
          className="flex items-start gap-2 p-2.5 rounded-xl mb-1.5"
          style={{ background: inputBg, border: `1px solid ${borderColor}` }}
        >
          {" "}
          <GripVertical
            className="w-4 h-4 mt-2 flex-shrink-0"
            style={{ color: mutedColor }}
          />{" "}
          <div className="flex-1 space-y-1.5">
            {" "}
            <div className="flex gap-2">
              {" "}
              <input
                value={field.name}
                onChange={(e) => updateField(i, { name: e.target.value })}
                placeholder={isAr ? "اسم الحقل" : "Field name"}
                style={{ ...inputStyle, padding: "6px 10px", fontSize: "12px" }}
              />{" "}
              <label
                className="flex items-center gap-1 text-[10px] whitespace-nowrap"
                style={{ color: mutedColor }}
              >
                {" "}
                <input
                  type="checkbox"
                  checked={field.inline}
                  onChange={(e) => updateField(i, { inline: e.target.checked })}
                />{" "}
                {isAr ? "جنباً" : "Inline"}{" "}
              </label>{" "}
            </div>{" "}
            <input
              value={field.value}
              onChange={(e) => updateField(i, { value: e.target.value })}
              placeholder={isAr ? "قيمة الحقل" : "Field value"}
              style={{ ...inputStyle, padding: "6px 10px", fontSize: "12px" }}
            />{" "}
          </div>{" "}
          <button
            onClick={() => removeField(i)}
            className="p-1.5 rounded-[10px] hover:bg-red-500/10 mt-1 flex-shrink-0"
          >
            {" "}
            <Trash2 className="w-3.5 h-3.5 text-red-400" />{" "}
          </button>{" "}
        </div>
      ))}{" "}
    </div>
  );
}
