import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Trash2, Layout, Type } from "lucide-react";
import { ImageUploader } from "@/components/ui/image-uploader";
import { ContainerV2Editor } from "@/components/embed-editor/ContainerV2Editor";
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
        (config.embeds || []).map((emb: any, i: number) => {
          const editorValue = {
            content: "",
            authorName: emb.author?.name || "",
            authorIconUrl: emb.author?.icon_url || "",
            authorUrl: "",
            title: emb.title || "",
            titleUrl: "",
            description: emb.description || "",
            color: emb.color || "#5865F2",
            thumbnailUrl: emb.thumbnail || "",
            imageUrl: emb.image || "",
            footerText: emb.footer?.text || "",
            footerIconUrl: emb.footer?.icon_url || "",
            showTimestamp: false,
            fields: [],
            isComponentsV2: true,
          };
          const updateEditor = (next: any) => {
            const embeds = (config.embeds || []).map((item: any, index: number) =>
              index === i
                ? {
                    ...item,
                    title: next.title,
                    description: next.description,
                    color: next.color,
                    thumbnail: next.thumbnailUrl,
                    image: next.imageUrl,
                    author: { ...(item.author || {}), name: next.authorName, icon_url: next.authorIconUrl },
                    footer: { ...(item.footer || {}), text: next.footerText, icon_url: next.footerIconUrl },
                    isComponentsV2: true,
                  }
                : item,
            );
            setConfig({ ...config, embeds });
          };
          return (
            <div key={i} className="min-w-0 rounded-2xl border p-3 sm:p-4" style={cardStyle}>
              <ContainerV2Editor
                value={editorValue}
                onChange={updateEditor}
                config={{ isAr, mode: "container-v2", showAuthor: true, showImage: true, showThumbnail: true, showFooter: true, showFields: false }}
              >
                {(config.buttons?.length || config.selects?.length || config.reactions?.length) ? (
                  <div className="space-y-2 rounded-xl border p-3" style={{ borderColor: colors.border, background: isDark ? "rgba(255,255,255,0.025)" : "hsl(var(--secondary) / 0.45)" }}>
                    <p className="text-[10px] font-semibold" style={subColor}>{isAr ? "عناصر التفاعل" : "Interactive components"}</p>
                    {!!config.buttons?.length && <div className="flex flex-wrap gap-1.5">{config.buttons.map((button: any) => <span key={button.id} className="rounded-lg border px-2 py-1 text-[10px]" style={{ borderColor: colors.border, color: colors.text }}>{button.emoji} {button.label || "Button"}</span>)}</div>}
                    {!!config.selects?.length && <div className="flex flex-wrap gap-1.5">{config.selects.map((select: any) => <span key={select.id} className="rounded-lg border px-2 py-1 text-[10px]" style={{ borderColor: colors.border, color: colors.text }}>{select.placeholder || "Select menu"}</span>)}</div>}
                    {!!config.reactions?.length && <div className="flex flex-wrap gap-1.5">{config.reactions.map((reaction: any) => <span key={reaction.id} className="rounded-full border px-2 py-1 text-xs" style={{ borderColor: colors.border, color: colors.text }}>{reaction.emoji || "•"}</span>)}</div>}
                  </div>
                ) : null}
              </ContainerV2Editor>
            </div>
          );
        })}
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
