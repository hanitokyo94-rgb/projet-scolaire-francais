import React from "react";
import { Plus, Trash2, Image as ImageIcon, GripVertical, Palette } from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import { EmbedData, EmbedEditorConfig, DEFAULT_LIMITS } from "./types";

interface ContainerV2EditorProps {
  value: EmbedData;
  onChange: (value: EmbedData) => void;
  config: EmbedEditorConfig;
  children?: React.ReactNode;
}

function FieldInput({
  value,
  onChange,
  placeholder,
  multiline = false,
  dir,
  style,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  multiline?: boolean;
  dir: "ltr" | "rtl";
  style: React.CSSProperties;
}) {
  const shared = {
    className: "w-full min-w-0 rounded-xl border px-3 py-2.5 text-sm outline-none",
    style,
    value,
    dir,
    placeholder,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      onChange(event.target.value),
  };
  return multiline ? <textarea {...shared} rows={4} /> : <input {...shared} />;
}

export function ContainerV2Editor({ value, onChange, config, children }: ContainerV2EditorProps) {
  const { isDark, colors } = useAppTheme();
  const isAr = config.isAr;
  const dir = isAr ? "rtl" : "ltr";
  const limits = { ...DEFAULT_LIMITS, ...config.limits };
  const surface = isDark ? "#202124" : "#f4f4f6";
  const innerSurface = isDark ? "rgba(255,255,255,0.045)" : "rgba(0,0,0,0.035)";
  const inputStyle: React.CSSProperties = {
    background: innerSurface,
    borderColor: colors.border,
    color: colors.text,
  };
  const set = (patch: Partial<EmbedData>) => onChange({ ...value, ...patch });
  const updateField = (id: string, patch: Partial<EmbedData["fields"][number]>) =>
    set({ fields: value.fields.map((field) => (field.id === id ? { ...field, ...patch } : field)) });

  return (
    <div className="container-v2-editor w-full min-w-0 space-y-4" dir={dir}>
      <div className="rounded-2xl border p-3 sm:p-4" style={{ background: colors.card, borderColor: colors.border }}>
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold" style={{ color: colors.text }}>
              {isAr ? "معاينة Container V2" : "Container V2 preview"}
            </p>
            <p className="mt-0.5 text-[11px]" style={{ color: colors.sub }}>
              {isAr ? "رسالة Components V2" : "Components V2 message"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="flex h-8 items-center gap-1.5 rounded-lg border px-2" style={{ borderColor: colors.border, color: colors.sub }}>
              <Palette className="h-3.5 w-3.5" />
              <span className="sr-only">{isAr ? "لون الحاوية" : "Container color"}</span>
              <input
                type="color"
                value={value.color || "#5865F2"}
                onChange={(event) => set({ color: event.target.value })}
                className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                aria-label={isAr ? "لون الحاوية" : "Container color"}
              />
            </label>
            <span className="rounded-lg border px-2 py-1 text-[10px] font-semibold" style={{ borderColor: colors.border, color: colors.sub }}>
              V2
            </span>
          </div>
        </div>

        <div className="rounded-2xl border p-3 sm:p-4" style={{ background: surface, borderColor: colors.border }}>
          <div className="mb-3 flex items-center gap-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ background: innerSurface, color: colors.text }}>
              {(config.botName || "Bot").slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold" style={{ color: colors.text }}>{config.botName || "Bot"}</p>
              <p className="text-[10px]" style={{ color: colors.sub }}>{isAr ? "الآن" : "Just now"}</p>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border p-3" style={{ background: innerSurface, borderColor: colors.border, borderInlineStartColor: value.color }}>
            {config.showContent && (
              <FieldInput value={value.content || ""} onChange={(content) => set({ content })} placeholder={isAr ? "محتوى الرسالة" : "Message content"} multiline dir={dir} style={inputStyle} />
            )}
            {config.showAuthor && (
              <FieldInput value={value.authorName || ""} onChange={(authorName) => set({ authorName })} placeholder={isAr ? "اسم المؤلف" : "Author name"} dir={dir} style={inputStyle} />
            )}
            <FieldInput value={value.title || ""} onChange={(title) => set({ title })} placeholder={isAr ? "عنوان الحاوية" : "Container title"} dir={dir} style={inputStyle} />
            <FieldInput value={value.description || ""} onChange={(description) => set({ description })} placeholder={isAr ? "الوصف" : "Description"} multiline dir={dir} style={inputStyle} />

            {config.showFields && (
              <div className="space-y-2">
                {value.fields.map((field, index) => (
                  <div key={field.id} className="rounded-xl border p-2.5" style={{ borderColor: colors.border }}>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: colors.sub }}><GripVertical className="h-3.5 w-3.5" />{isAr ? `حقل ${index + 1}` : `Field ${index + 1}`}</div>
                      <button type="button" onClick={() => set({ fields: value.fields.filter((item) => item.id !== field.id) })} className="rounded-lg p-1" style={{ color: colors.sub }} aria-label={isAr ? "حذف الحقل" : "Remove field"}><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <FieldInput value={field.name} onChange={(name) => updateField(field.id, { name })} placeholder={isAr ? "اسم الحقل" : "Field name"} dir={dir} style={inputStyle} />
                      <FieldInput value={field.value} onChange={(fieldValue) => updateField(field.id, { value: fieldValue })} placeholder={isAr ? "قيمة الحقل" : "Field value"} multiline dir={dir} style={inputStyle} />
                    </div>
                  </div>
                ))}
                <button type="button" onClick={() => value.fields.length < (config.maxFields ?? 25) && set({ fields: [...value.fields, { id: Math.random().toString(36).slice(2, 9), name: "", value: "", inline: false }] })} className="flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold" style={{ borderColor: colors.border, color: colors.text }}>
                  <Plus className="h-3.5 w-3.5" />{isAr ? "إضافة حقل" : "Add field"}
                </button>
              </div>
            )}

            {config.showImage && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: colors.sub }}><ImageIcon className="h-4 w-4" />{isAr ? "صورة" : "Image"}</div>
                <FieldInput value={value.imageUrl || ""} onChange={(imageUrl) => set({ imageUrl })} placeholder={isAr ? "رابط الصورة" : "Image URL"} dir="ltr" style={inputStyle} />
              </div>
            )}
            {config.showFooter && (
              <FieldInput value={value.footerText || ""} onChange={(footerText) => set({ footerText })} placeholder={isAr ? "تذييل الحاوية" : "Container footer"} dir={dir} style={inputStyle} />
            )}
          </div>
        </div>
      </div>
      {children && <div className="min-w-0">{children}</div>}
    </div>
  );
}
