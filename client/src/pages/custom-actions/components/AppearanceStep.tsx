import { Input } from "@/components/ui/input";
import { Layout, Type } from "@/components/ui/glass-icons";
import { ContainerV2Editor } from "@/components/embed-editor/ContainerV2Editor";
import type { EmbedData } from "@/components/embed-editor/EmbedEditor";
import { CustomActionConfig } from "../types";

function legacyMessage(config: CustomActionConfig): EmbedData {
  const embed = config.embeds?.[0] || {};
  return {
    content: config.content || "",
    authorName: embed.author?.name || "",
    authorIconUrl: embed.author?.icon_url || "",
    authorUrl: "",
    title: embed.title || "",
    titleUrl: "",
    description: embed.description || "",
    color: embed.color || "#5865F2",
    thumbnailUrl: embed.thumbnail || "",
    imageUrl: embed.image || "",
    footerText: embed.footer?.text || "",
    footerIconUrl: embed.footer?.icon_url || "",
    showTimestamp: false,
    fields: [],
    isComponentsV2: true,
    componentsV2: config.componentsV2,
  };
}

export function AppearanceStep({
  config,
  setConfig,
  isAr,
  colors,
  isDark,
}: {
  config: CustomActionConfig;
  setConfig: (config: CustomActionConfig) => void;
  isAr: boolean;
  colors: any;
  isDark: boolean;
  updateEmbed?: (idx: number, field: string, value: any) => void;
}) {
  const cardStyle = { background: colors.card, border: `1px solid ${colors.border}` };
  const message = legacyMessage(config);
  const updateMessage = (next: EmbedData) => {
    const first = config.embeds?.[0] || {};
    setConfig({
      ...config,
      type: "embed",
      content: next.content || "",
      componentsV2: next.componentsV2,
      embeds: [{
        ...first,
        title: next.title || "",
        description: next.description || "",
        color: next.color || "#5865F2",
        thumbnail: next.thumbnailUrl || "",
        image: next.imageUrl || "",
        author: { ...(first.author || {}), name: next.authorName || "", icon_url: next.authorIconUrl || "" },
        footer: { ...(first.footer || {}), text: next.footerText || "", icon_url: next.footerIconUrl || "" },
      }],
    });
  };

  return (
    <div className="space-y-4" dir={isAr ? "rtl" : "ltr"}>
      <div className="rounded-2xl p-5" style={cardStyle}>
        <h3 className="text-sm font-medium">{isAr ? "اسم اللوحة" : "Panel name"}</h3>
        <p className="mt-1 text-xs" style={{ color: colors.sub }}>{isAr ? "مرجع داخلي للأكشن" : "Internal reference for this action"}</p>
        <Input value={config.name || ""} onChange={(event) => setConfig({ ...config, name: event.target.value })} className={`mt-4 h-12 rounded-xl ${isDark ? "bg-black/20 border-white/10" : "bg-white border-black/10"}`} />
      </div>

      <div className="rounded-2xl p-5" style={cardStyle}>
        <div className="mb-4 flex items-start gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary"><Layout className="h-4 w-4" /></span>
          <div>
            <h3 className="text-sm font-medium">{isAr ? "نوع الرسالة" : "Message type"}</h3>
            <p className="mt-1 text-xs" style={{ color: colors.sub }}>{isAr ? "Custom Action يستخدم Components V2 فعلياً" : "Custom Action uses real Components V2"}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl border px-3 py-3 text-xs font-semibold" style={{ borderColor: colors.border, color: colors.text }}><Layout className="h-4 w-4 text-[#7289da]" /> Container V2 <span className="ms-auto rounded-md bg-[#5865F2]/15 px-2 py-1 text-[10px] text-[#7289da]">flags: 32768</span></div>
      </div>

      <div className="rounded-2xl p-3 sm:p-4" style={cardStyle}>
        <ContainerV2Editor
          value={message}
          onChange={updateMessage}
          config={{ isAr, mode: "container-v2", botName: "Drox Bot", showContent: true, showAuthor: true, showImage: true, showThumbnail: true, showFooter: true, showFields: false, showTimestampToggle: true }}
        >
          {(config.buttons?.length || config.selects?.length || config.reactions?.length) ? (
            <div className="space-y-2 rounded-xl border p-3" style={{ borderColor: colors.border, background: isDark ? "rgba(255,255,255,0.025)" : "hsl(var(--secondary) / 0.45)" }}>
              <p className="flex items-center gap-2 text-[10px] font-semibold" style={{ color: colors.sub }}><Type className="h-3.5 w-3.5" />{isAr ? "المكونات التفاعلية — تضاف داخل Container عند الإرسال" : "Interactive components — appended inside the Container on send"}</p>
              {!!config.buttons?.length && <div className="flex flex-wrap gap-1.5">{config.buttons.map((button: any) => <span key={button.id} className="rounded-lg border px-2 py-1 text-[10px]" style={{ borderColor: colors.border, color: colors.text }}>{button.emoji} {button.label || "Button"}</span>)}</div>}
              {!!config.selects?.length && <div className="flex flex-wrap gap-1.5">{config.selects.map((select: any) => <span key={select.id} className="rounded-lg border px-2 py-1 text-[10px]" style={{ borderColor: colors.border, color: colors.text }}>{select.placeholder || "Select menu"}</span>)}</div>}
              {!!config.reactions?.length && <div className="flex flex-wrap gap-1.5">{config.reactions.map((reaction: any) => <span key={reaction.id} className="rounded-full border px-2 py-1 text-xs" style={{ borderColor: colors.border, color: colors.text }}>{reaction.emoji || "•"}</span>)}</div>}
            </div>
          ) : null}
        </ContainerV2Editor>
      </div>
    </div>
  );
}
