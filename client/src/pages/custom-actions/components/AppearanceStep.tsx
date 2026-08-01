import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Trash2, Layout, Type } from "lucide-react";
import { ImageUploader } from "@/components/ui/image-uploader";
import { CustomActionConfig } from "../types";
export function AppearanceStep({
  config,
  setConfig,
  isAr,
  colors,
  isDark,
  updateEmbed,
}: {
  config: CustomActionConfig;
  setConfig: (config: CustomActionConfig) => void;
  isAr: boolean;
  colors: any;
  isDark: boolean;
  updateEmbed: (idx: number, field: string, value: any) => void;
}) {
  const cardStyle = {
    background: colors.card,
    border: `1px solid ${colors.border}`,
  };
  const subColor = { color: colors.sub };
  const inputClass = `h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`;
  return (
    <>
      {" "}
      <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
        {" "}
        <div className={isAr ? "text-right" : "text-left"}>
          {" "}
          <h3 className="font-medium text-sm">
            {isAr ? "اسم اللوحة" : "Panel Name"}
          </h3>{" "}
          <p className="text-xs" style={subColor}>
            {isAr ? "مرجع داخلي" : "Internal reference"}
          </p>{" "}
        </div>{" "}
        <Input
          value={config.name || ""}
          onChange={(e) => setConfig({ ...config, name: e.target.value })}
          className={`h-12 rounded-xl ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`}
        />{" "}
      </div>{" "}
      <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
        {" "}
        <div className={isAr ? "text-right" : "text-left"}>
          {" "}
          <h3 className="font-medium text-sm">
            {isAr ? "نوع الرسالة" : "Message Type"}
          </h3>{" "}
          <p className="text-xs" style={subColor}>
            {isAr ? "كيف تظهر اللوحة" : "How the panel appears"}
          </p>{" "}
        </div>{" "}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {" "}
          {[
            {
              id: "embed",
              icon: <Layout className="w-5 h-5" />,
              label: "Component V2",
            },
            { id: "text", icon: <Type className="w-5 h-5" />, label: "Text" },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setConfig({ ...config, type: item.id })}
              className="h-20 rounded-2xl flex flex-col items-center justify-center gap-2 text-xs font-semibold transition-all"
              style={
                config.type === item.id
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
              {item.icon} {item.label}{" "}
            </button>
          ))}{" "}
        </div>{" "}
      </div>{" "}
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
      {config.type === "embed" &&
        (config.embeds || []).map((emb: any, i: number) => (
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
                      const e = [...(config.embeds || [])];
                      e.splice(i, 1);
                      setConfig({ ...config, embeds: e });
                    }}
                  >
                    {" "}
                    <Trash2 className="w-3.5 h-3.5" />{" "}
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {" "}
              <div className="space-y-2">
                {" "}
                <Label className="text-[10px]" style={subColor}>
                  {" "}
                  {isAr ? "العنوان" : "Title"}{" "}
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
                  {" "}
                  {isAr ? "اللون" : "Color"}{" "}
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
                {" "}
                {isAr ? "الوصف" : "Description"}{" "}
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
                val: emb.author?.name,
              },
              {
                label: isAr ? "الفوتر" : "Footer",
                nameField: "footer.text",
                fileField: "footer.icon_url",
                val: emb.footer?.text,
              },
            ].map((row) => (
              <div key={row.label} className="space-y-2">
                {" "}
                <Label className="text-[10px]" style={subColor}>
                  {" "}
                  {row.label}{" "}
                </Label>{" "}
                <div className="flex gap-2">
                  {" "}
                  <Input
                    value={row.val || ""}
                    onChange={(e) =>
                      updateEmbed(i, row.nameField, e.target.value)
                    }
                    className={inputClass + " flex-1 h-9"}
                  />{" "}
                  <ImageUploader
                    isInline
                    value={
                      row.fileField === "author.icon_url"
                        ? emb.author?.icon_url || ""
                        : emb.footer?.icon_url || ""
                    }
                    onChange={(url) => updateEmbed(i, row.fileField, url)}
                    category="custom-actions"
                    className="h-9 w-9"
                  />{" "}
                </div>{" "}
              </div>
            ))}{" "}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {" "}
              {[
                { label: isAr ? "صورة كبيرة" : "Image", field: "image" },
                { label: isAr ? "مصغرة" : "Thumbnail", field: "thumbnail" },
              ].map((img) => (
                <div key={img.field} className="space-y-2">
                  {" "}
                  <Label className="text-[10px]" style={subColor}>
                    {" "}
                    {img.label}{" "}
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
                      value={emb[img.field] || ""}
                      onChange={(url) => updateEmbed(i, img.field, url)}
                      category="custom-actions"
                      className="h-9 w-9"
                    />{" "}
                  </div>{" "}
                </div>
              ))}{" "}
            </div>{" "}
          </div>
        ))}{" "}
      {config.type === "embed" && (config.embeds || []).length < 3 && (
        <button
          onClick={() =>
            setConfig({
              ...config,
              embeds: [
                ...(config.embeds || []),
                {
                  title: "",
                  description: "",
                  color: "#5865f2",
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
          {isAr ? "إضافة Container" : "Add Container"}{" "}
        </button>
      )}{" "}
    </>
  );
}
