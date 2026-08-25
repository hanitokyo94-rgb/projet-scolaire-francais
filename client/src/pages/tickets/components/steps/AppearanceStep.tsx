import { Layout, Image as ImageIcon, Type, Trash2, Plus, PowerOff, Clock } from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { ImageUploader } from "@/components/ui/image-uploader";
import { EmbedEditor } from "@/components/embed-editor/EmbedEditor";
import { SectionCard, SettingRow } from "@/components/dashboard";
import { Collapsible, FieldLabel } from "../primitives";
import { ticketEmbedToEmbed, applyEmbedToTicketEmbed, DAYS, type TicketEmbed } from "../../constants";
import type { StepProps } from "./types";

export function AppearanceStep({ config, setConfig, guildId, readOnly }: StepProps) {
  const { isDark, colors } = useAppTheme();
  const { isAr, _ } = useTranslation();
  const inputClass = `h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`;

  const TYPES = [
    { id: "embed", icon: <Layout className="w-5 h-5" />, label: "Container V2" },
    { id: "image", icon: <ImageIcon className="w-5 h-5" />, label: "Image" },
    { id: "text", icon: <Type className="w-5 h-5" />, label: "Text" },
  ] as const;

  return (
    <>
      <SectionCard title={_("اسم اللوحة", "Panel Name")} description={_("الاسم الذي يظهر في القائمة", "Name shown in the list")}>
        <Input value={config.name} disabled={readOnly} onChange={(e) => setConfig((c) => ({ ...c, name: e.target.value }))} className={`h-12 rounded-xl ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`} />
      </SectionCard>

      <SectionCard title={_("نوع الرسالة", "Message Type")} description={_("كيف تظهر رسالة اللوحة", "How the panel message appears")}>
        <div className="grid grid-cols-3 gap-3">
          {TYPES.map((type) => {
            const active = config.type === type.id;
            return (
              <button
                key={type.id}
                type="button"
                disabled={readOnly}
                onClick={() => setConfig((c) => ({ ...c, type: type.id }))}
                className="h-20 rounded-2xl flex flex-col items-center justify-center gap-2 transition-all text-xs font-semibold"
                style={active
                  ? { border: `1px solid ${isDark ? "rgba(255,255,255,0.3)" : colors.text}`, background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)", color: colors.text }
                  : { border: `1px solid ${colors.border}`, background: isDark ? "rgba(0,0,0,0.2)" : "rgba(0,0,0,0.02)", color: colors.sub }}
              >
                {type.icon}
                {type.label}
              </button>
            );
          })}
        </div>
      </SectionCard>

      <SectionCard title={_("نمط الاختيار", "Selection Mode")} description={_("أزرار أو قائمة منسدلة", "Buttons or dropdown menu")}>
        <div className="flex p-1 rounded-xl h-10 w-fit" style={{ background: isDark ? "rgba(0,0,0,0.4)" : "rgba(0,0,0,0.06)", border: `1px solid ${colors.border}` }}>
          {([{ id: "button", label: _("أزرار", "Buttons") }, { id: "select", label: _("قائمة", "Menu") }] as const).map((m) => (
            <button
              key={m.id}
              type="button"
              disabled={readOnly}
              onClick={() => setConfig((c) => ({ ...c, mode: m.id }))}
              className="rounded-lg text-xs font-semibold px-4 h-full transition-all"
              style={config.mode === m.id ? { background: colors.text, color: colors.bg } : { color: colors.sub }}
            >
              {m.label}
            </button>
          ))}
        </div>
      </SectionCard>

      {config.type === "image" && (
        <SectionCard title={_("رابط الصورة", "Image URL")}>
          <div className="flex gap-2">
            <Input value={config.imageUrl || ""} disabled={readOnly} onChange={(e) => setConfig((c) => ({ ...c, imageUrl: e.target.value }))} className={`h-11 rounded-xl ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`} />
            <ImageUploader guildId={guildId} isInline value={config.imageUrl || ""} onChange={(url) => setConfig((c) => ({ ...c, imageUrl: url }))} category="tickets" className="h-11 w-11" />
          </div>
        </SectionCard>
      )}

      {config.type === "text" && (
        <SectionCard title={_("محتوى الرسالة", "Message Content")}>
          <textarea
            value={config.content || ""}
            disabled={readOnly}
            onChange={(e) => setConfig((c) => ({ ...c, content: e.target.value }))}
            className="w-full min-h-[100px] rounded-xl p-4 text-sm focus:outline-none resize-none"
            style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#f9f9f9", border: `1px solid ${colors.border}`, color: colors.text }}
          />
        </SectionCard>
      )}

      {config.type === "embed" && (
        <>
          {config.embeds.map((emb, i) => (
            <SectionCard key={i} title={_(`كونتينر #${i + 1}`, `Container #${i + 1}`)} actions={i > 0 && !readOnly ? (
              <button type="button" className="text-red-500/60 hover:text-red-500" onClick={() => setConfig((c) => ({ ...c, embeds: c.embeds.filter((_e, idx) => idx !== i) }))}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            ) : undefined}>
              <EmbedEditor
                value={ticketEmbedToEmbed(emb)}
                onChange={(newEmbed) => setConfig((c) => ({ ...c, embeds: c.embeds.map((e, idx) => (idx === i ? applyEmbedToTicketEmbed(e, newEmbed) : e)) }))}
                config={{ mode: "embed", isAr, botName: "Dorx Bot", placeholders: [], showContent: false, showAuthor: true, showThumbnail: true, showImage: true, showFooter: true, showFields: false, showTimestampToggle: false }}
              />
            </SectionCard>
          ))}
          {config.embeds.length < 3 && !readOnly && (
            <button
              type="button"
              onClick={() => setConfig((c) => ({ ...c, embeds: [...c.embeds, { title: "", description: "", color: "", author: { name: "", icon_url: "" }, footer: { text: "", icon_url: "" }, thumbnail: "", image: "" } as TicketEmbed] }))}
              className="w-full h-12 rounded-2xl flex items-center justify-center gap-2 text-sm transition-all"
              style={{ border: `1px dashed ${colors.border}`, color: colors.sub }}
            >
              <Plus className="w-4 h-4" />
              {_("إضافة Container (أقصى 3)", "Add Container (Max 3)")}
            </button>
          )}
        </>
      )}

      <SectionCard accent={config.disabled}>
        <SettingRow
          label={_("تعطيل اللوحة", "Disable Panel")}
          hint={_("منع فتح تذاكر جديدة مؤقتاً", "Temporarily block new tickets")}
          icon={<PowerOff className="w-[18px] h-[18px]" style={{ color: config.disabled ? "#ef4444" : colors.sub }} />}
          iconColor={config.disabled ? "#ef4444" : colors.sub}
        >
          <Switch checked={!!config.disabled} disabled={readOnly} onCheckedChange={(v) => setConfig((c) => ({ ...c, disabled: v }))} />
        </SettingRow>
        {config.disabled && (
          <div className="mt-3 px-3 py-2 rounded-xl text-xs font-medium" style={{ background: "rgba(239,68,68,0.10)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.2)" }}>
            ⛔ {_("اللوحة معطلة — لن يتمكن الأعضاء من فتح تذاكر جديدة.", "Panel is disabled — members cannot open new tickets.")}
          </div>
        )}
      </SectionCard>

      <Collapsible
        icon={<Clock className="w-4 h-4" />}
        title={_("ساعات الدعم", "Support Hours")}
        hint={_("قيّد الأوقات التي يمكن فيها فتح تذاكر", "Restrict when tickets can be opened")}
        toggle={{ checked: !!config.supportHours?.enabled, disabled: readOnly, onChange: (v) => setConfig((c) => ({ ...c, supportHours: { ...c.supportHours, enabled: v } })) }}
      >
        <div className="space-y-1.5">
          <FieldLabel>{_("المنطقة الزمنية", "Timezone")}</FieldLabel>
          <Input value={config.supportHours?.timezone || "Asia/Riyadh"} disabled={readOnly} onChange={(e) => setConfig((c) => ({ ...c, supportHours: { ...c.supportHours, timezone: e.target.value } }))} placeholder="Asia/Riyadh" className={inputClass} />
          <p className="text-[9px]" style={{ color: colors.sub }}>{_("مثال: Asia/Riyadh أو Europe/London", "Example: Asia/Riyadh or Europe/London")}</p>
        </div>

        {!config.supportHours?.enabled ? (
          <p className="text-xs text-center py-4" style={{ color: colors.sub }}>{_("فعّل ساعات الدعم أولاً", "Enable support hours first")}</p>
        ) : (
          <div className="space-y-2">
            <FieldLabel>{_("أيام وأوقات الدعم", "Days & Hours")}</FieldLabel>
            {DAYS.map(({ key, ar, en }) => {
              const dayData = config.supportHours?.days?.[key] || { active: false, start: "09:00", end: "22:00" };
              const updateDay = (field: string, val: string | boolean) =>
                setConfig((c) => ({ ...c, supportHours: { ...c.supportHours, days: { ...c.supportHours.days, [key]: { ...dayData, [field]: val } } } }));
              return (
                <div key={key} className="p-3 rounded-xl space-y-2" style={{ background: isDark ? "rgba(0,0,0,0.15)" : "rgba(0,0,0,0.03)", border: `1px solid ${dayData.active ? colors.text + "30" : colors.border}` }}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold" style={{ color: dayData.active ? colors.text : colors.sub }}>{isAr ? ar : en}</span>
                    <Switch checked={!!dayData.active} disabled={readOnly} onCheckedChange={(v) => updateDay("active", v)} />
                  </div>
                  {dayData.active && (
                    <div className="flex items-center gap-2">
                      <div className="flex-1 space-y-1">
                        <FieldLabel>{_("من", "From")}</FieldLabel>
                        <Input type="time" value={dayData.start || "09:00"} disabled={readOnly} onChange={(e) => updateDay("start", e.target.value)} className={inputClass + " h-8 text-xs"} />
                      </div>
                      <div className="flex-1 space-y-1">
                        <FieldLabel>{_("إلى", "To")}</FieldLabel>
                        <Input type="time" value={dayData.end || "22:00"} disabled={readOnly} onChange={(e) => updateDay("end", e.target.value)} className={inputClass + " h-8 text-xs"} />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Collapsible>
    </>
  );
}
