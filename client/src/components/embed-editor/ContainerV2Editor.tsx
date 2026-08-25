import React, { useMemo } from "react";
import { Braces, ChevronDown, GripVertical, Image as ImageIcon, Palette, Plus, Trash2 } from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import type {
  ComponentsV2Message,
  V2Container,
  V2MediaGallery,
  V2Section,
  V2TextDisplay,
} from "@shared/config/components-v2";
import { COMPONENTS_V2_FLAG } from "@shared/config/components-v2";
import { EmbedData, EmbedEditorConfig } from "./types";

interface ContainerV2EditorProps {
  value: EmbedData;
  onChange: (value: EmbedData) => void;
  config: EmbedEditorConfig;
  children?: React.ReactNode;
}

const DEFAULT_ACCENT = 0x5865f2;

function toColorInt(raw: string | number | undefined) {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw !== "string") return DEFAULT_ACCENT;
  const parsed = parseInt(raw.replace("#", ""), 16);
  return Number.isFinite(parsed) ? parsed : DEFAULT_ACCENT;
}

function toHex(raw: number | undefined) {
  const value = Number.isFinite(raw) ? Math.max(0, Math.min(0xffffff, raw as number)) : DEFAULT_ACCENT;
  return `#${value.toString(16).padStart(6, "0")}`;
}

function createId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2, 10);
}

function legacyMarkdown(value: EmbedData) {
  const parts: string[] = [];
  if (value.authorName) parts.push(`-# ${value.authorName}`);
  if (value.title) parts.push(`## ${value.title}`);
  if (value.description) parts.push(value.description);
  for (const field of value.fields || []) {
    if (field.name || field.value) parts.push(`**${field.name}**\n${field.value}`);
  }
  return parts.join("\n\n");
}

function buildInitialMessage(value: EmbedData): ComponentsV2Message {
  const text = legacyMarkdown(value) || value.content || "";
  const textComponent: V2TextDisplay = { type: 10, content: text };
  const container: V2Container = {
    type: 17,
    accent_color: toColorInt(value.color),
    components: [textComponent],
  };

  if (value.thumbnailUrl) {
    const section: V2Section = {
      type: 9,
      components: [textComponent],
      accessory: { type: 11, media: { url: value.thumbnailUrl } },
    };
    container.components = [section];
  }
  if (value.imageUrl) {
    const gallery: V2MediaGallery = { type: 12, items: [{ media: { url: value.imageUrl } }] };
    container.components.push(gallery);
  }
  if (value.footerText || value.showTimestamp) {
    container.components.push({ type: 14, divider: true, spacing: 1 });
    container.components.push({
      type: 10,
      content: `-# ${[value.footerText, value.showTimestamp ? "<t:TIMESTAMP:f>" : ""].filter(Boolean).join(" • ")}`,
    });
  }
  return { version: 2, components: [container] };
}

function getContainer(message: ComponentsV2Message): V2Container {
  const existing = message.components.find((component): component is V2Container => component.type === 17);
  return existing || { type: 17, accent_color: DEFAULT_ACCENT, components: [{ type: 10, content: "" }] };
}

function getBodyText(container: V2Container) {
  const first = container.components[0];
  if (first?.type === 10) return first.content;
  if (first?.type === 9) return first.components.map((component) => component.content).join("\n\n");
  return "";
}

function getThumbnailUrl(container: V2Container) {
  const section = container.components.find((component): component is V2Section => component.type === 9);
  return section?.accessory?.type === 11 ? section.accessory.media.url : "";
}

function getImageUrl(container: V2Container) {
  const gallery = container.components.find((component): component is V2MediaGallery => component.type === 12);
  return gallery?.items?.[0]?.media?.url || "";
}

function getFooterText(container: V2Container) {
  const textNodes = container.components.filter((component): component is V2TextDisplay => component.type === 10);
  const footer = textNodes[textNodes.length - 1]?.content || "";
  return footer.startsWith("-# ") && textNodes.length > 1 ? footer.slice(3).replace(/ • <t:TIMESTAMP:f>/g, "") : "";
}

function getTimestamp(container: V2Container) {
  return container.components.some(
    (component) => component.type === 10 && component.content.includes("<t:TIMESTAMP:f>"),
  );
}

function FieldShell({
  label,
  counter,
  children,
  colors,
}: {
  label: string;
  counter?: string;
  children: React.ReactNode;
  colors: { sub: string };
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-[0.08em]" style={{ color: colors.sub }}>
        <span>{label}</span>
        {counter ? <span dir="ltr" className="tabular-nums text-[9px] font-medium opacity-70">{counter}</span> : null}
      </span>
      {children}
    </label>
  );
}

export function ContainerV2Editor({ value, onChange, config, children }: ContainerV2EditorProps) {
  const { isDark, colors } = useAppTheme();
  const isAr = config.isAr;
  const dir = isAr ? "rtl" : "ltr";
  const message = value.componentsV2 || buildInitialMessage(value);
  const container = getContainer(message);
  const bodyText = getBodyText(container);
  const thumbnailUrl = getThumbnailUrl(container);
  const imageUrl = getImageUrl(container);
  const footerText = getFooterText(container);
  const showTimestamp = getTimestamp(container);
  const accent = toHex(container.accent_color ?? toColorInt(value.color));
  const editorSurface = isDark ? "#17181c" : "#f5f5f7";
  const previewSurface = isDark ? "#23252b" : "#ffffff";
  const controlSurface = isDark ? "rgba(0,0,0,0.2)" : "rgba(0,0,0,0.035)";
  const controlStyle: React.CSSProperties = {
    background: controlSurface,
    borderColor: colors.border,
    color: colors.text,
  };
  const bodyLimit = config.limits?.description || 4000;

  const commitMessage = (nextMessage: ComponentsV2Message, legacyPatch: Partial<EmbedData> = {}) => {
    onChange({
      ...value,
      ...legacyPatch,
      isComponentsV2: true,
      componentsV2: nextMessage,
    });
  };

  const commitContainer = (nextContainer: V2Container, legacyPatch: Partial<EmbedData> = {}) => {
    const nextMessage: ComponentsV2Message = {
      ...message,
      version: 2,
      components: message.components.map((component) => component.type === 17 ? nextContainer : component),
    };
    if (!nextMessage.components.some((component) => component.type === 17)) nextMessage.components.unshift(nextContainer);
    commitMessage(nextMessage, legacyPatch);
  };

  const updateBody = (content: string) => {
    const first = container.components[0];
    const components = [...container.components];
    if (first?.type === 9) {
      components[0] = { ...first, components: [{ type: 10, content }] };
    } else if (first?.type === 10) {
      components[0] = { ...first, content };
    } else {
      components.unshift({ type: 10, content });
    }
    commitContainer({ ...container, components }, { content, title: "", description: content });
  };

  const updateThumbnail = (url: string) => {
    const components = [...container.components];
    const first = components[0];
    if (!url) {
      if (first?.type === 9) components[0] = { type: 10, content: getBodyText(container) };
    } else if (first?.type === 9) {
      components[0] = { ...first, accessory: { type: 11, media: { url } } };
    } else {
      components[0] = { type: 9, components: [{ type: 10, content: getBodyText(container) }], accessory: { type: 11, media: { url } } };
    }
    commitContainer({ ...container, components }, { thumbnailUrl: url });
  };

  const updateImage = (url: string) => {
    const components: V2Container["components"] = container.components.filter((component) => component.type !== 12);
    if (url) components.push({ type: 12, items: [{ media: { url } }] });
    commitContainer({ ...container, components }, { imageUrl: url });
  };

  const updateFooter = (text: string, timestamp = showTimestamp) => {
    const components = container.components.filter((component, index) => !(component.type === 10 && index > 0 && component.content.startsWith("-# ")) && component.type !== 14);
    if (text || timestamp) {
      components.push({ type: 14, divider: true, spacing: 1 });
      components.push({ type: 10, content: `-# ${[text, timestamp ? "<t:TIMESTAMP:f>" : ""].filter(Boolean).join(" • ")}` });
    }
    commitContainer({ ...container, components }, { footerText: text, showTimestamp: timestamp });
  };

  const payload = useMemo(() => ({ flags: COMPONENTS_V2_FLAG, components: message.components }), [message]);

  return (
    <div className="container-v2-editor w-full min-w-0 space-y-3 font-sans" dir={dir}>
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card/80 px-3 py-2.5 sm:px-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#5865F2] shadow-[0_0_0_4px_rgba(88,101,242,0.12)]" />
            <p className="truncate text-sm font-semibold text-foreground">{isAr ? "محرر Discord Container V2" : "Discord Container V2 editor"}</p>
          </div>
          <p className="mt-0.5 text-[11px] text-muted-foreground">{isAr ? "مكونات حقيقية تُحفظ وتُرسل مع flag 32768" : "Real components saved and sent with flag 32768"}</p>
        </div>
        <FieldShell label={isAr ? "Accent" : "Accent"} colors={{ sub: colors.sub }}>
          <span className="sr-only">{isAr ? "لون الحاوية" : "Container color"}</span>
          <input type="color" value={accent} onChange={(event) => commitContainer({ ...container, accent_color: toColorInt(event.target.value) }, { color: event.target.value })} className="h-8 w-10 cursor-pointer rounded-lg border-0 bg-transparent p-0" aria-label={isAr ? "لون الحاوية" : "Container color"} />
        </FieldShell>
      </div>

      <div className="rounded-2xl border border-border/70 p-2.5 shadow-sm sm:p-3" style={{ background: editorSurface }}>
        <div className="mb-3 flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
            <span className="rounded-md bg-[#5865F2]/15 px-2 py-1 text-[#7289da]">V2</span>
            <span>{isAr ? "مكوّنات الرسالة" : "Message components"}</span>
          </div>
          <span className="text-[10px] text-muted-foreground">{isAr ? "معاينة حقيقية" : "API-shaped preview"}</span>
        </div>

        <div className="rounded-2xl border p-3 sm:p-4" style={{ background: previewSurface, borderColor: colors.border }}>
          <div className="mb-3 flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#5865F2]/15 text-[11px] font-bold text-[#7289da]">DX</div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold" style={{ color: colors.text }}>{config.botName || "Drox Bot"}</p>
              <p className="text-[10px]" style={{ color: colors.sub }}>{isAr ? "الآن" : "Just now"}</p>
            </div>
          </div>

          <div className="rounded-xl border p-3.5 sm:p-4" style={{ background: controlSurface, borderColor: colors.border, borderInlineStartColor: accent, borderInlineStartWidth: 3 }}>
            <FieldShell label={isAr ? "Text Display · Markdown" : "Text Display · Markdown"} counter={`${bodyText.length}/${bodyLimit}`} colors={{ sub: colors.sub }}>
              <textarea value={bodyText} onChange={(event) => updateBody(event.target.value)} rows={6} maxLength={bodyLimit} dir={dir} placeholder={isAr ? "## عنوان\nاكتب محتوى الحاوية هنا..." : "## Title\nWrite the container content here..."} className="w-full resize-y rounded-xl border px-3 py-3 text-sm leading-6 outline-none transition-colors focus:border-[#5865F2]/60" style={controlStyle} />
            </FieldShell>

            {config.showThumbnail && (
              <div className="mt-3 rounded-xl border p-3" style={{ borderColor: colors.border }}>
                <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.08em]" style={{ color: colors.sub }}><ImageIcon className="h-3.5 w-3.5" />{isAr ? "Thumbnail accessory" : "Thumbnail accessory"}</div>
                <input value={thumbnailUrl} onChange={(event) => updateThumbnail(event.target.value)} dir="ltr" placeholder="https://..." className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus:border-[#5865F2]/60" style={controlStyle} />
                <p className="mt-1.5 text-[10px]" style={{ color: colors.sub }}>{isAr ? "يستخدم Section حقيقياً مع Thumbnail كـ accessory." : "Uses a real Section with a Thumbnail accessory."}</p>
              </div>
            )}

            {config.showImage && (
              <div className="mt-3 rounded-xl border p-3" style={{ borderColor: colors.border }}>
                <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.08em]" style={{ color: colors.sub }}><ImageIcon className="h-3.5 w-3.5" />{isAr ? "Media Gallery" : "Media Gallery"}</div>
                <input value={imageUrl} onChange={(event) => updateImage(event.target.value)} dir="ltr" placeholder="https://..." className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus:border-[#5865F2]/60" style={controlStyle} />
                <p className="mt-1.5 text-[10px]" style={{ color: colors.sub }}>{isAr ? "صورة واحدة الآن، ويمكن توسيعها إلى 10 عناصر لاحقاً." : "One image for now; the API supports up to 10 gallery items."}</p>
              </div>
            )}

            {config.showFooter && (
              <div className="mt-3 grid gap-3 rounded-xl border p-3 sm:grid-cols-[1fr_auto] sm:items-end" style={{ borderColor: colors.border }}>
                <FieldShell label={isAr ? "Footer Text Display" : "Footer Text Display"} counter={`${footerText.length}/${config.limits?.footerText || 2048}`} colors={{ sub: colors.sub }}>
                  <input value={footerText} onChange={(event) => updateFooter(event.target.value)} dir={dir} placeholder={isAr ? "نص صغير أسفل الحاوية" : "Small text below the container"} className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus:border-[#5865F2]/60" style={controlStyle} />
                </FieldShell>
                {config.showTimestampToggle && (
                  <label className="flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs" style={{ borderColor: colors.border, color: colors.text }}><input type="checkbox" checked={showTimestamp} onChange={(event) => updateFooter(footerText, event.target.checked)} className="h-4 w-4 accent-[#5865F2]" />{isAr ? "وقت" : "Time"}</label>
                )}
              </div>
            )}

            {config.showFields && (
              <div className="mt-3 rounded-xl border p-3" style={{ borderColor: colors.border }}>
                <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: colors.text }}><GripVertical className="h-3.5 w-3.5" />{isAr ? "الحقول ليست Embed fields" : "Fields are not Embed fields"}</div>
                <p className="mt-1.5 text-[10px] leading-5" style={{ color: colors.sub }}>{isAr ? "في Components V2 استخدم Markdown داخل Text Display أو Section. لذلك يتم الحفاظ على الحقول القديمة كنص Markdown أثناء الترحيل." : "Components V2 has no Embed fields. Use Markdown inside Text Display or Section; legacy fields are migrated into Markdown."}</p>
              </div>
            )}

            {children ? <div className="mt-3">{children}</div> : null}
          </div>
        </div>

        <details className="mt-3 rounded-xl border" style={{ borderColor: colors.border }}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-[11px] font-semibold" style={{ color: colors.text }}><span className="flex items-center gap-2"><Braces className="h-3.5 w-3.5 text-[#7289da]" />{isAr ? "معاينة Payload Discord" : "Discord payload preview"}</span><ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /></summary>
          <pre dir="ltr" className="max-h-64 overflow-auto border-t px-3 py-3 text-[10px] leading-5" style={{ borderColor: colors.border, color: colors.sub }}>{JSON.stringify(payload, null, 2)}</pre>
        </details>

        <p className="mt-2 px-1 text-[10px] text-muted-foreground">{isAr ? "يُحفظ هذا النموذج كشجرة Components V2، ثم يحوله البوت إلى Builders ويرسله بدون content أو embeds." : "This is saved as a Components V2 tree, then rendered by the bot with Builders without content or embeds."}</p>
      </div>
    </div>
  );
}
