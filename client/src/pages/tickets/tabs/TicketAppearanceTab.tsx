import React, { useState } from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTicketConfig } from "../context/TicketConfigContext";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ImageUploader } from "@/components/ui/image-uploader";
import {
  Layout,
  Image as ImageIcon,
  Type,
  Trash2,
  Plus,
  PowerOff,
  Clock,
  ChevronDown,
} from "lucide-react";
export function TicketAppearanceTab() {
  const { isDark, colors } = useAppTheme();
  const { config, setConfig, isAr, guildId, updateEmbed } = useTicketConfig();
  const [showSupportHours, setShowSupportHours] = useState(false);
  const cardStyle = {
    background: colors.card,
    border: `1px solid ${colors.border}`,
  };
  const subColor = { color: colors.sub };
  const inputClass = `h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-background border-background"}`;
  return (
    <>
      {" "}
      {/* Panel Name */}{" "}
      <div
        className="p-6 rounded-2xl space-y-4 transition-all"
        style={cardStyle}
      >
        {" "}
        <div className={isAr ? "text-right" : "text-left"}>
          {" "}
          <h3 className="font-medium text-sm">
            {isAr ? "اسم اللوحة" : "Panel Name"}
          </h3>{" "}
          <p className="text-xs" style={subColor}>
            {isAr ? "الاسم الذي يظهر في القائمة" : "Name shown in the list"}
          </p>{" "}
        </div>{" "}
        <Input
          value={config.name}
          onChange={(e) => setConfig({ ...config, name: e.target.value })}
          className={`h-12 rounded-xl ${isDark ? "bg-black/20 border-white/10" : "bg-white border-black/10"}`}
        />{" "}
      </div>{" "}
      {/* Message Type */}{" "}
      <div
        className="p-6 rounded-2xl space-y-4 transition-all"
        style={cardStyle}
      >
        {" "}
        <div className={isAr ? "text-right" : "text-left"}>
          {" "}
          <h3 className="font-medium text-sm">
            {isAr ? "نوع الرسالة" : "Message Type"}
          </h3>{" "}
          <p className="text-xs" style={subColor}>
            {isAr ? "كيف تظهر رسالة اللوحة" : "How the panel message appears"}
          </p>{" "}
        </div>{" "}
        <div className="grid grid-cols-3 gap-3">
          {" "}
          {[
            {
              id: "embed",
              icon: <Layout className="w-5 h-5" />,
              label: "Container V2",
            },
            {
              id: "image",
              icon: <ImageIcon className="w-5 h-5" />,
              label: "Image",
            },
            { id: "text", icon: <Type className="w-5 h-5" />, label: "Text" },
          ].map((type) => (
            <button
              key={type.id}
              onClick={() => setConfig({ ...config, type: type.id })}
              className="h-20 rounded-2xl flex flex-col items-center justify-center gap-2 transition-all text-xs font-semibold"
              style={
                config.type === type.id
                  ? {
                      border: `1px solid ${isDark ? "rgba(255,255,255,0.3)" : colors.text}`,
                      background: isDark
                        ? "rgba(255,255,255,0.08)"
                        : "rgba(0,0,0,0.06)",
                      color: colors.text,
                    }
                  : {
                      border: `1px solid ${colors.border}`,
                      background: isDark
                        ? "rgba(0,0,0,0.2)"
                        : "rgba(0,0,0,0.02)",
                      color: colors.sub,
                    }
              }
            >
              {" "}
              {type.icon} {type.label}{" "}
            </button>
          ))}{" "}
        </div>{" "}
      </div>{" "}
      {/* Selection Mode */}{" "}
      <div
        className="p-6 rounded-2xl space-y-4 transition-all"
        style={cardStyle}
      >
        {" "}
        <div className="flex items-center justify-between">
          {" "}
          <div
            className="flex p-1 rounded-xl h-10"
            style={{
              background: isDark ? "rgba(0,0,0,0.4)" : "rgba(0,0,0,0.06)",
              border: `1px solid ${colors.border}`,
            }}
          >
            {" "}
            {[
              { id: "button", label: isAr ? "أزرار" : "Buttons" },
              { id: "select", label: isAr ? "قائمة" : "Menu" },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setConfig({ ...config, mode: m.id })}
                className="rounded-lg text-xs font-semibold px-4 h-full transition-all"
                style={
                  config.mode === m.id
                    ? { background: colors.text, color: colors.bg }
                    : { color: colors.sub }
                }
              >
                {" "}
                {m.label}{" "}
              </button>
            ))}{" "}
          </div>{" "}
          <div className={isAr ? "text-right" : "text-left"}>
            {" "}
            <h3 className="font-medium text-sm">
              {isAr ? "نمط الاختيار" : "Selection Mode"}
            </h3>{" "}
            <p className="text-xs" style={subColor}>
              {isAr ? "أزرار أو قائمة منسدلة" : "Buttons or dropdown menu"}
            </p>{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
      {/* Image URL */}{" "}
      {config.type === "image" && (
        <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
          {" "}
          <h3
            className={`font-medium text-sm ${isAr ? "text-right" : "text-left"}`}
          >
            {isAr ? "رابط الصورة" : "Image URL"}
          </h3>{" "}
          <div className="flex gap-2">
            {" "}
            <Input
              value={config.imageUrl || ""}
              onChange={(e) =>
                setConfig({ ...config, imageUrl: e.target.value })
              }
              className={`h-11 rounded-xl ${isDark ? "bg-black/20 border-white/10" : "bg-white border-black/10"}`}
            />{" "}
              <ImageUploader
                isInline
                guildId={guildId}
                value={config.imageUrl || ""}
              onChange={(url) => setConfig({ ...config, imageUrl: url })}
              category="tickets"
              className="h-11 w-11"
            />{" "}
          </div>{" "}
        </div>
      )}{" "}
      {/* Text Content */}{" "}
      {config.type === "text" && (
        <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
          {" "}
          <h3
            className={`font-medium text-sm ${isAr ? "text-right" : "text-left"}`}
          >
            {isAr ? "محتوى الرسالة" : "Message Content"}
          </h3>{" "}
          <textarea
            value={config.content || ""}
            onChange={(e) => setConfig({ ...config, content: e.target.value })}
            className="w-full min-h-[100px] rounded-xl p-4 text-sm focus:outline-none resize-none"
            style={{
              background: isDark ? "rgba(0,0,0,0.2)" : "#f9f9f9",
              border: `1px solid ${colors.border}`,
              color: colors.text,
            }}
          />{" "}
        </div>
      )}{" "}
      {/* Embeds */}{" "}
      {config.type === "embed" &&
        config.embeds.map((emb: any, i: number) => (
          <div key={i} className="p-6 rounded-2xl space-y-5" style={cardStyle}>
            {" "}
            <div className="flex items-center justify-between">
              {" "}
              <div>
                {" "}
                {i > 0 && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-red-500/60 hover:text-red-500 h-8 w-8"
                    onClick={() => {
                      const e = [...config.embeds];
                      e.splice(i, 1);
                      setConfig({ ...config, embeds: e });
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                )}{" "}
              </div>{" "}
              <span
                className={`text-[10px] font-bold uppercase tracking-widest ${isAr ? "text-right" : "text-left"}`}
                style={subColor}
              >
                {" "}
                {isAr ? `كونتينر #${i + 1}` : `Container #${i + 1}`}{" "}
              </span>{" "}
            </div>{" "}
            <div className="grid grid-cols-2 gap-4">
              {" "}
              <div className="space-y-2">
                {" "}
                <Label className="text-[10px]" style={subColor}>
                  {isAr ? "العنوان" : "Title"}
                </Label>{" "}
                <Input
                  value={emb.title || ""}
                  onChange={(e) => updateEmbed(i, "title", e.target.value)}
                  className={inputClass}
                />{" "}
              </div>{" "}
              <div className="space-y-2">
                {" "}
                <Label className="text-[10px]" style={subColor}>
                  {isAr ? "اللون" : "Color"}
                </Label>{" "}
                <div className="flex gap-2">
                  {" "}
                  <Input
                    type="color"
                    value={emb.color || "#5865f2"}
                    onChange={(e) => updateEmbed(i, "color", e.target.value)}
                    className="h-10 w-10 p-1 rounded-lg cursor-pointer"
                    style={{ border: `1px solid ${colors.border}` }}
                  />{" "}
                  <Input
                    value={emb.color || ""}
                    onChange={(e) => updateEmbed(i, "color", e.target.value)}
                    placeholder="#5865f2"
                    className={inputClass + " flex-1"}
                  />{" "}
                </div>{" "}
              </div>{" "}
            </div>{" "}
            <div className="space-y-2">
              {" "}
              <Label className="text-[10px]" style={subColor}>
                {isAr ? "الوصف" : "Description"}
              </Label>{" "}
              <textarea
                value={emb.description || ""}
                onChange={(e) => updateEmbed(i, "description", e.target.value)}
                className="w-full min-h-[80px] rounded-xl p-3 text-xs focus:outline-none resize-none"
                style={{
                  background: isDark ? "rgba(0,0,0,0.2)" : "#f9f9f9",
                  border: `1px solid ${colors.border}`,
                  color: colors.text,
                }}
              />{" "}
            </div>{" "}
            {[
              {
                label: isAr ? "المؤلف" : "Author",
                nameField: "author.name",
                fileField: "author.icon_url",
              },
              {
                label: isAr ? "الفوتر" : "Footer",
                nameField: "footer.text",
                fileField: "footer.icon_url",
              },
            ].map((row) => (
              <div key={row.label} className="space-y-2">
                {" "}
                <Label className="text-[10px]" style={subColor}>
                  {row.label}
                </Label>{" "}
                <div className="flex gap-2">
                  {" "}
                  <Input
                    value={
                      (row.nameField.includes("author")
                        ? emb.author?.name
                        : emb.footer?.text) || ""
                    }
                    onChange={(e) =>
                      updateEmbed(i, row.nameField, e.target.value)
                    }
                    className={inputClass + " flex-1 h-9"}
                  />{" "}
                  <ImageUploader
                    isInline
                    guildId={guildId}
                    value={
                      (row.fileField.includes("author")
                        ? emb.author?.icon_url
                        : emb.footer?.icon_url) || ""
                    }
                    onChange={(url) => updateEmbed(i, row.fileField, url)}
                    category="tickets"
                    className="h-9 w-9"
                  />{" "}
                </div>{" "}
              </div>
            ))}{" "}
            <div className="grid grid-cols-2 gap-4">
              {" "}
              {[
                { label: isAr ? "صورة كبيرة" : "Large Image", field: "image" },
                {
                  label: isAr ? "صورة مصغرة" : "Thumbnail",
                  field: "thumbnail",
                },
              ].map((img) => (
                <div key={img.field} className="space-y-2">
                  {" "}
                  <Label className="text-[10px]" style={subColor}>
                    {img.label}
                  </Label>{" "}
                  <div className="flex gap-1.5">
                    {" "}
                    <Input
                      value={emb[img.field] || ""}
                      onChange={(e) =>
                        updateEmbed(i, img.field, e.target.value)
                      }
                      className={inputClass + " flex-1 h-9"}
                    />{" "}
                    <ImageUploader
                      isInline
                      guildId={guildId}
                      value={emb[img.field] || ""}
                      onChange={(url) => updateEmbed(i, img.field, url)}
                      category="tickets"
                      className="h-9 w-9"
                    />{" "}
                  </div>{" "}
                </div>
              ))}{" "}
            </div>{" "}
          </div>
        ))}{" "}
      {config.type === "embed" && config.embeds.length < 3 && (
        <button
          onClick={() =>
            setConfig({
              ...config,
              embeds: [
                ...config.embeds,
                {
                  title: "",
                  description: "",
                  color: "",
                  author: { name: "", icon_url: "" },
                  footer: { text: "", icon_url: "" },
                  thumbnail: "",
                  image: "",
                },
              ],
            })
          }
          className="w-full h-12 rounded-2xl flex items-center justify-center gap-2 text-sm transition-all"
          style={{ border: `1px dashed ${colors.border}`, color: colors.sub }}
        >
          {" "}
          <Plus className="w-4 h-4" />{" "}
          {isAr ? "إضافة Container (أقصى 3)" : "Add Container (Max 3)"}{" "}
        </button>
      )}{" "}
      {/* ─── Panel Disabled ─── */}{" "}
      <div className="p-5 rounded-2xl transition-all" style={cardStyle}>
        {" "}
        <div className="flex items-center justify-between">
          {" "}
          <div className="flex items-center gap-3">
            {" "}
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{
                background: config.disabled
                  ? "rgba(239,68,68,0.12)"
                  : isDark
                    ? "rgba(255,255,255,0.06)"
                    : "rgba(0,0,0,0.05)",
              }}
            >
              {" "}
              <PowerOff
                className="w-4 h-4"
                style={{ color: config.disabled ? "#ef4444" : colors.sub }}
              />{" "}
            </div>{" "}
            <div>
              {" "}
              <p className="text-sm font-medium" style={{ color: colors.text }}>
                {isAr ? "تعطيل اللوحة" : "Disable Panel"}
              </p>{" "}
              <p className="text-[10px]" style={subColor}>
                {isAr
                  ? "منع فتح تذاكر جديدة مؤقتاً"
                  : "Temporarily block new tickets"}
              </p>{" "}
            </div>{" "}
          </div>{" "}
          <Switch
            checked={!!config.disabled}
            onCheckedChange={(v) => setConfig({ ...config, disabled: v })}
            data-testid="switch-panel-disabled"
          />{" "}
        </div>{" "}
        {config.disabled && (
          <div
            className="mt-3 px-3 py-2 rounded-xl text-xs font-medium"
            style={{
              background: "rgba(239,68,68,0.10)",
              color: "#ef4444",
              border: "1px solid rgba(239,68,68,0.2)",
            }}
          >
            {" "}
            ⛔{" "}
            {isAr
              ? "اللوحة معطلة — لن يتمكن الأعضاء من فتح تذاكر جديدة."
              : "Panel is disabled — members cannot open new tickets."}{" "}
          </div>
        )}{" "}
      </div>{" "}
      {/* ─── Support Hours ─── */}{" "}
      <div
        className="rounded-2xl overflow-hidden transition-all"
        style={cardStyle}
      >
        {" "}
        <div
          className="p-5 flex items-center justify-between cursor-pointer"
          onClick={() => setShowSupportHours(!showSupportHours)}
        >
          {" "}
          <div className="flex items-center gap-3">
            {" "}
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{
                background: isDark
                  ? "rgba(255,255,255,0.06)"
                  : "rgba(0,0,0,0.05)",
              }}
            >
              {" "}
              <Clock className="w-4 h-4" style={subColor} />{" "}
            </div>{" "}
            <div>
              {" "}
              <p className="text-sm font-medium" style={{ color: colors.text }}>
                {isAr ? "ساعات الدعم" : "Support Hours"}
              </p>{" "}
              <p className="text-[10px]" style={subColor}>
                {isAr
                  ? "قيّد الأوقات التي يمكن فيها فتح تذاكر"
                  : "Restrict when tickets can be opened"}
              </p>{" "}
            </div>{" "}
          </div>{" "}
          <div className="flex items-center gap-2">
            {" "}
            <Switch
              checked={!!config.supportHours?.enabled}
              onCheckedChange={(v) =>
                setConfig({
                  ...config,
                  supportHours: { ...(config.supportHours || {}), enabled: v },
                })
              }
              data-testid="switch-support-hours"
              onClick={(e) => e.stopPropagation()}
            />{" "}
            <ChevronDown
              className="w-4 h-4 transition-transform"
              style={{
                color: colors.sub,
                transform: showSupportHours ? "rotate(180deg)" : "rotate(0deg)",
              }}
            />{" "}
          </div>{" "}
        </div>{" "}
        {showSupportHours && (
          <div
            className="px-5 pb-5 space-y-4"
            style={{ borderTop: `1px solid ${colors.border}` }}
          >
            {" "}
            <div className="h-2" /> {/* Timezone */}{" "}
            <div className="space-y-1.5">
              {" "}
              <Label className="text-[10px]" style={subColor}>
                {isAr ? "المنطقة الزمنية" : "Timezone"}
              </Label>{" "}
              <Input
                value={config.supportHours?.timezone || "Asia/Riyadh"}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    supportHours: {
                      ...(config.supportHours || {}),
                      timezone: e.target.value,
                    },
                  })
                }
                placeholder="Asia/Riyadh"
                className={inputClass}
                data-testid="input-timezone"
              />{" "}
              <p className="text-[9px]" style={subColor}>
                {isAr
                  ? "مثال: Asia/Riyadh أو Europe/London"
                  : "Example: Asia/Riyadh or Europe/London"}
              </p>{" "}
            </div>{" "}
            {/* Days */}{" "}
            {!config.supportHours?.enabled ? (
              <p className="text-xs text-center py-4" style={subColor}>
                {isAr ? "فعّل ساعات الدعم أولاً" : "Enable support hours first"}
              </p>
            ) : (
              <div className="space-y-2">
                {" "}
                <Label className="text-[10px]" style={subColor}>
                  {isAr ? "أيام وأوقات الدعم" : "Days & Hours"}
                </Label>{" "}
                {(
                  [
                    { key: "Sun", ar: "الأحد", en: "Sunday" },
                    { key: "Mon", ar: "الاثنين", en: "Monday" },
                    { key: "Tue", ar: "الثلاثاء", en: "Tuesday" },
                    { key: "Wed", ar: "الأربعاء", en: "Wednesday" },
                    { key: "Thu", ar: "الخميس", en: "Thursday" },
                    { key: "Fri", ar: "الجمعة", en: "Friday" },
                    { key: "Sat", ar: "السبت", en: "Saturday" },
                  ] as { key: string; ar: string; en: string }[]
                ).map(({ key, ar, en }) => {
                  const dayData = config.supportHours?.days?.[key] || {
                    active: false,
                    start: "09:00",
                    end: "22:00",
                  };
                  const updateDay = (field: string, val: any) => {
                    const days = { ...(config.supportHours?.days || {}) };
                    days[key] = { ...dayData, [field]: val };
                    setConfig({
                      ...config,
                      supportHours: { ...(config.supportHours || {}), days },
                    });
                  };
                  return (
                    <div
                      key={key}
                      className="p-3 rounded-xl space-y-2"
                      style={{
                        background: isDark
                          ? "rgba(0,0,0,0.15)"
                          : "rgba(0,0,0,0.03)",
                        border: `1px solid ${dayData.active ? colors.text + "30" : colors.border}`,
                      }}
                    >
                      {" "}
                      <div className="flex items-center justify-between">
                        {" "}
                        <span
                          className="text-xs font-semibold"
                          style={{
                            color: dayData.active ? colors.text : colors.sub,
                          }}
                        >
                          {isAr ? ar : en}
                        </span>{" "}
                        <Switch
                          checked={!!dayData.active}
                          onCheckedChange={(v) => updateDay("active", v)}
                          data-testid={`switch-day-${key}`}
                        />{" "}
                      </div>{" "}
                      {dayData.active && (
                        <div className="flex items-center gap-2">
                          {" "}
                          <div className="flex-1 space-y-1">
                            {" "}
                            <Label className="text-[9px]" style={subColor}>
                              {isAr ? "من" : "From"}
                            </Label>{" "}
                            <Input
                              type="time"
                              value={dayData.start || "09:00"}
                              onChange={(e) =>
                                updateDay("start", e.target.value)
                              }
                              className={inputClass + " h-8 text-xs"}
                              data-testid={`input-start-${key}`}
                            />{" "}
                          </div>{" "}
                          <div className="flex-1 space-y-1">
                            {" "}
                            <Label className="text-[9px]" style={subColor}>
                              {isAr ? "إلى" : "To"}
                            </Label>{" "}
                            <Input
                              type="time"
                              value={dayData.end || "22:00"}
                              onChange={(e) => updateDay("end", e.target.value)}
                              className={inputClass + " h-8 text-xs"}
                              data-testid={`input-end-${key}`}
                            />{" "}
                          </div>{" "}
                        </div>
                      )}{" "}
                    </div>
                  );
                })}{" "}
              </div>
            )}{" "}
          </div>
        )}{" "}
      </div>{" "}
    </>
  );
}
