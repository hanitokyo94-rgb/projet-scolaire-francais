import React, { useMemo, useRef, useState } from "react";
import { ChevronDown, GripVertical } from "lucide-react";
import { Braces, Eye, EyeOff, ImageIcon } from "@/components/ui/glass-icons";
import { useAppTheme } from "@/lib/use-app-theme";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type {
  ComponentsV2Message,
  V2Container,
  V2MediaGallery,
  V2Section,
  V2TextDisplay,
} from "@shared/config/components-v2";
import { COMPONENTS_V2_FLAG } from "@shared/config/components-v2";
import { EmbedData, EmbedEditorConfig, EmbedEditorLimits, DEFAULT_LIMITS } from "./types";
import { useBotProfile } from "./hooks/useBotProfile";
import { insertAtCursor } from "./utils";
import { ImageUrlOrUpload } from "./components/ImageUrlOrUpload";
import { EmbedToolbar } from "./components/EmbedToolbar";
import { EmbedHeader } from "./components/EmbedHeader";
import { EmbedColor } from "./components/EmbedColor";
import { EmbedDescription } from "./components/EmbedDescription";
import { EmbedImage } from "./components/EmbedImage";
import { EmbedStats } from "./components/EmbedStats";
import { CharCounter } from "./components/CharCounter";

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

export function ContainerV2Editor({ value, onChange, config, children }: ContainerV2EditorProps) {
  const { isDark, colors } = useAppTheme();
  const { isAr } = config;
  const dir = isAr ? "rtl" : "ltr";
  const embedSurface = isDark ? "#2b2d31" : "#f1f1f3";
  const limits: EmbedEditorLimits = { ...DEFAULT_LIMITS, ...config.limits };
  const botProfile = useBotProfile();
  const activeBotName = botProfile?.name || config.botName || "Vetox";
  const activeBotAvatar = botProfile?.avatarUrl || config.botAvatarUrl;
  const [payloadOpen, setPayloadOpen] = useState(false);

  const message = value.componentsV2 || buildInitialMessage(value);
  const container = getContainer(message);
  const bodyText = getBodyText(container);
  const thumbnailUrl = getThumbnailUrl(container);
  const imageUrl = getImageUrl(container);
  const footerText = getFooterText(container);
  const showTimestamp = getTimestamp(container);
  const accent = toHex(container.accent_color ?? toColorInt(value.color));
  const bodyLimit = limits.description;
  const footerLimit = limits.footerText;

  // Mirrors the classic editor's focus-tracking so the placeholder picker in
  // EmbedToolbar can insert into whichever field (body or footer) was last focused.
  const activeTarget = useRef<{
    el: HTMLTextAreaElement | HTMLInputElement;
    setter: (v: string) => void;
  } | null>(null);
  const registerFocus = (el: HTMLTextAreaElement | HTMLInputElement, setter: (v: string) => void) => {
    activeTarget.current = { el, setter };
  };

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
      components: message.components.map((component) => (component.type === 17 ? nextContainer : component)),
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

  const handlePickPlaceholder = (val: string) => {
    const target = activeTarget.current;
    if (target) {
      insertAtCursor(target.el, target.el.value, target.setter, val);
    } else {
      updateBody(bodyText + val);
    }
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
    const components = container.components.filter(
      (component, index) => !(component.type === 10 && index > 0 && component.content.startsWith("-# ")) && component.type !== 14,
    );
    if (text || timestamp) {
      components.push({ type: 14, divider: true, spacing: 1 });
      components.push({ type: 10, content: `-# ${[text, timestamp ? "<t:TIMESTAMP:f>" : ""].filter(Boolean).join(" • ")}` });
    }
    commitContainer({ ...container, components }, { footerText: text, showTimestamp: timestamp });
  };

  const payload = useMemo(() => ({ flags: COMPONENTS_V2_FLAG, components: message.components }), [message]);
  const calculateTotalSize = () => bodyText.length + footerText.length;

  return (
    <div className="embed-editor space-y-4 font-sans text-left w-full min-w-0" dir={dir}>
      <EmbedToolbar
        isV2
        isAr={isAr}
        placeholders={config.placeholders}
        onSetV2={() => { }}
        onPickPlaceholder={handlePickPlaceholder}
      />
      <div
        className="rounded-2xl border p-3 select-text sm:p-4"
        style={{ background: colors.card, borderColor: colors.border, color: colors.text }}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <EmbedHeader avatarUrl={activeBotAvatar} botName={activeBotName} />
          <span
            className="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider shrink-0"
            style={{ background: "#5865F2", color: "#fff" }}
            title={isAr ? "Components V2" : "Components V2"}
          >
            V2
          </span>
        </div>
        <div className="pl-12 space-y-3">
          <div className="flex items-start gap-3">
            <EmbedColor
              color={accent}
              onChange={(c) => commitContainer({ ...container, accent_color: toColorInt(c) }, { color: c })}
              isAr={isAr}
            />
            <div
              className="relative flex-1 min-w-0 rounded-r-lg px-3 py-3.5 space-y-3 border-l-[4px] max-w-[520px] w-full sm:px-4"
              style={{ background: embedSurface, borderColor: accent }}
            >
              {config.showThumbnail && (
                <div className="absolute top-3.5 right-4 z-10">
                  <Popover>
                    <PopoverTrigger asChild>
                      <div
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl border-2 border-dashed flex items-center justify-center cursor-pointer overflow-hidden group transition-none select-none"
                        style={{ borderColor: colors.border, background: isDark ? "rgba(0,0,0,0.15)" : "rgba(0,0,0,0.04)" }}
                      >
                        {thumbnailUrl ? (
                          <img src={thumbnailUrl} className="w-full h-full object-cover" alt="thumbnail" />
                        ) : (
                          <div className="flex flex-col items-center justify-center" style={{ color: colors.sub }}>
                            <ImageIcon className="w-5 h-5" />
                            <span className="text-[8px] font-bold mt-1 uppercase">Thumb</span>
                          </div>
                        )}
                      </div>
                    </PopoverTrigger>
                    <PopoverContent className="p-0 border-0 bg-transparent shadow-none" align="end">
                      <ImageUrlOrUpload
                        value={thumbnailUrl}
                        onChange={updateThumbnail}
                        placeholder={isAr ? "رابط صورة مصغرة" : "Thumbnail URL..."}
                        isAr={isAr}
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              )}
              <div className={config.showThumbnail ? "pr-20 sm:pr-24 space-y-3" : "space-y-3"}>
                <EmbedDescription
                  value={bodyText}
                  onChange={updateBody}
                  registerFocus={registerFocus}
                  activeTarget={activeTarget}
                  max={bodyLimit}
                  isAr={isAr}
                  placeholder={isAr ? "## عنوان\nاكتب محتوى الحاوية هنا..." : "## Title\nWrite the container content here..."}
                />
              </div>
              {config.showImage && <EmbedImage imageUrl={imageUrl} onChange={updateImage} isAr={isAr} />}
              {config.showFooter && (
                <div className="space-y-1.5 border-t border-white/5 pt-3.5 mt-2 flex flex-col gap-2">
                  <div className="flex items-center gap-2 group/footer">
                    <input
                      type="text"
                      value={footerText}
                      onChange={(e) => updateFooter(e.target.value)}
                      onFocus={(e) => registerFocus(e.target, (v) => updateFooter(v))}
                      placeholder={config.emptyLabels?.footer || (isAr ? "نص الفوتر" : "Footer text")}
                      className="flex-1 bg-transparent outline-none text-[11px] text-[#949BA4] placeholder:text-white/20 font-medium"
                    />
                    <div className="opacity-0 group-focus-within/footer:opacity-100 group-hover/footer:opacity-100 transition-opacity flex items-center gap-1.5 select-none">
                      <CharCounter value={footerText} max={footerLimit} />
                      {config.showTimestampToggle && (
                        <button
                          type="button"
                          onClick={() => updateFooter(footerText, !showTimestamp)}
                          className={`p-1 rounded hover:bg-white/5 transition-all ${showTimestamp ? "text-orange-500" : "text-white/30"}`}
                          title={isAr ? "إظهار/إخفاء التوقيت" : "Toggle timestamp"}
                        >
                          {showTimestamp ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                      )}
                    </div>
                  </div>
                  {showTimestamp && (
                    <div className="text-[10px] text-zinc-500 font-semibold pl-7 select-none">
                      {isAr ? "اليوم في 5:56 م" : "Today at 5:56 PM"}
                    </div>
                  )}
                </div>
              )}
              {config.showFields && (
                <div className="rounded-xl border border-white/5 bg-black/10 p-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#F2F3F5]">
                    <GripVertical className="h-3.5 w-3.5 text-white/30" />
                    {isAr ? "الحقول ليست Embed fields" : "Fields are not Embed fields"}
                  </div>
                  <p className="mt-1.5 text-[10px] leading-5 text-white/40">
                    {isAr
                      ? "في Components V2 استخدم Markdown داخل النص أعلاه بدل الحقول. تُرحَّل الحقول القديمة كنص Markdown تلقائياً."
                      : "Components V2 has no Embed fields — use Markdown in the text above instead. Legacy fields are migrated into Markdown automatically."}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Same `flex items-start gap-3` + `w-8` spacer as the colour-swatch row
              above, so `children` lines up with the container's left edge instead of
              hanging outside it — and so it still flips correctly under RTL. */}
          {children && (
            <div className="flex items-start gap-3 mt-3">
              <div className="w-8 shrink-0" aria-hidden />
              <div className="max-w-[520px] w-full min-w-0">{children}</div>
            </div>
          )}
        </div>
        <EmbedStats calculateTotalSize={calculateTotalSize} />

        <details
          className="mt-3 rounded-xl border"
          style={{ borderColor: colors.border }}
          onToggle={(e) => setPayloadOpen((e.target as HTMLDetailsElement).open)}
        >
          <summary
            className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-[11px] font-semibold"
            style={{ color: colors.text }}
          >
            <span className="flex items-center gap-2">
              <Braces className="h-3.5 w-3.5" style={{ color: accent }} />
              {isAr ? "معاينة Payload Discord" : "Discord payload preview"}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${payloadOpen ? "rotate-180" : ""}`}
              style={{ color: colors.sub }}
            />
          </summary>
          <pre
            dir="ltr"
            className="max-h-64 overflow-auto border-t px-3 py-3 text-[10px] leading-5"
            style={{ borderColor: colors.border, color: colors.sub }}
          >
            {JSON.stringify(payload, null, 2)}
          </pre>
        </details>
        <p className="mt-2 pl-1 text-[10px]" style={{ color: colors.sub }}>
          {isAr
            ? "يُحفظ هذا النموذج كشجرة Components V2 حقيقية وتُرسل بدون content أو embeds."
            : "This form is saved as a real Components V2 tree and sent without content or embeds."}
        </p>
      </div>
    </div>
  );
}