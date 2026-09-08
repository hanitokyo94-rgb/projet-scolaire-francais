import React, { useState } from "react";
import { ImageIcon } from "@/components/ui/glass-icons";
import { useAppTheme } from "@/lib/use-app-theme";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  EmbedData,
  EmbedEditorConfig,
  EmbedEditorLimits,
  DEFAULT_LIMITS,
  ORANGE,
} from "./types";
import { useBotProfile } from "./hooks/useBotProfile";
import { useEmbedEditor } from "./hooks/useEmbedEditor";
import { ImageUrlOrUpload } from "./components/ImageUrlOrUpload";
import { EmbedToolbar } from "./components/EmbedToolbar";
import { EmbedHeader } from "./components/EmbedHeader";
import { EmbedColor } from "./components/EmbedColor";
import { EmbedContent } from "./components/EmbedContent";
import { EmbedAuthor } from "./components/EmbedAuthor";
import { EmbedTitle } from "./components/EmbedTitle";
import { EmbedDescription } from "./components/EmbedDescription";
import { EmbedFields } from "./components/EmbedFields";
import { EmbedImage } from "./components/EmbedImage";
import { EmbedFooter } from "./components/EmbedFooter";
import { EmbedStats } from "./components/EmbedStats";
import { ContainerV2Editor } from "./ContainerV2Editor"; // Re-export utils for compatibility
export * from "./types";
export * from "./utils";
export function EmbedEditor(props: {
  value: EmbedData;
  onChange: (v: EmbedData) => void;
  config: EmbedEditorConfig;
  children?: React.ReactNode;
}) {
  const supportsContainer =
    props.config.mode === "container-v2" ||
    (props.config.mode === "both" && props.value.isComponentsV2 === true) ||
    (props.config.mode === undefined && props.value.isComponentsV2 === true);
  if (supportsContainer) {
    return <ContainerV2Editor {...props} />;
  }
  return <ClassicEmbedEditor {...props} />;
}

function ClassicEmbedEditor({
  value,
  onChange,
  config,
  children,
}: {
  value: EmbedData;
  onChange: (v: EmbedData) => void;
  config: EmbedEditorConfig;
  children?: React.ReactNode;
}) {
  const { isAr } = config;
  const { isDark, colors } = useAppTheme();
  const embedSurface = isDark ? "#2b2d31" : "#f1f1f3";
  const limits: EmbedEditorLimits = { ...DEFAULT_LIMITS, ...config.limits };
  const maxFields = config.maxFields ?? 25;
  const [showAuthorUrl, setShowAuthorUrl] = useState(!!value.authorUrl);
  const [showTitleUrl, setShowTitleUrl] = useState(!!value.titleUrl);
  const botProfile = useBotProfile();
  const {
    activeTarget,
    registerFocus,
    set,
    handlePickPlaceholder,
    addField,
    updateField,
    removeField,
    calculateTotalSize,
  } = useEmbedEditor(value, onChange, maxFields);

  const isV2 = config.mode === "both" && value.isComponentsV2 === true;
  const activeBotName = botProfile?.name || config.botName || "Vetox";
  const activeBotAvatar = botProfile?.avatarUrl || config.botAvatarUrl;

  return (
    <div
      className="embed-editor space-y-4 font-sans text-left w-full min-w-0"
      dir={isAr ? "rtl" : "ltr"}
    >
      <EmbedToolbar
        isV2={isV2}
        isAr={isAr}
        placeholders={config.placeholders}
        onSetV2={(v) => set({ isComponentsV2: v })}
        onPickPlaceholder={handlePickPlaceholder}
      />
      <div
        className="rounded-2xl border p-3 select-text sm:p-4"
        style={{ background: colors.card, borderColor: colors.border, color: colors.text }}
      >
        <EmbedHeader avatarUrl={activeBotAvatar} botName={activeBotName} />
        {config.showContent && (
          <EmbedContent
            value={value.content || ""}
            onChange={(v) => set({ content: v })}
            registerFocus={registerFocus}
            activeTarget={activeTarget}
            max={limits.content}
            isAr={isAr}
          />
        )}
        <div className="pl-12 space-y-3">
          <div className="flex items-start gap-3">
            <EmbedColor
              color={value.color}
              onChange={(c) => set({ color: c })}
              isAr={isAr}
            />
            <div
              className="relative flex-1 min-w-0 rounded-r-lg px-3 py-3.5 space-y-3 border-l-[4px] max-w-[520px] w-full sm:px-4"
              style={{ background: embedSurface, borderColor: value.color }}
            >
              {config.showThumbnail && (
                <div className="absolute top-3.5 right-4 z-10">
                  <Popover>
                    <PopoverTrigger asChild>
                      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl border-2 border-dashed flex items-center justify-center cursor-pointer overflow-hidden group transition-none select-none"
                      style={{ borderColor: colors.border, background: isDark ? "rgba(0,0,0,0.15)" : "rgba(0,0,0,0.04)" }}>
                        {value.thumbnailUrl ? (
                          <img
                            src={value.thumbnailUrl}
                            className="w-full h-full object-cover"
                            alt="thumbnail"
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center" style={{ color: colors.sub }}>
                            <ImageIcon className="w-5 h-5" />
                            <span className="text-[8px] font-bold mt-1 uppercase">
                              Thumb
                            </span>
                          </div>
                        )}
                      </div>
                    </PopoverTrigger>
                    <PopoverContent
                      className="p-0 border-0 bg-transparent shadow-none"
                      align="end"
                    >
                      <ImageUrlOrUpload
                        value={value.thumbnailUrl || ""}
                        onChange={(url) => set({ thumbnailUrl: url })}
                        placeholder={
                          isAr ? "رابط صورة مصغرة" : "Thumbnail URL..."
                        }
                        isAr={isAr}
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              )}
              <div
                className={config.showThumbnail ? "pr-20 sm:pr-24 space-y-3" : "space-y-3"}
              >
                {config.showAuthor && (
                  <EmbedAuthor
                    value={{
                      name: value.authorName || "",
                      url: value.authorUrl,
                      iconUrl: value.authorIconUrl,
                    }}
                    onChange={(updates) => set(updates)}
                    registerFocus={registerFocus}
                    activeTarget={activeTarget}
                    max={limits.authorName}
                    isAr={isAr}
                    placeholder={
                      config.emptyLabels?.author ||
                      (isAr ? "اسم المؤلف" : "Author name")
                    }
                  />
                )}
                <EmbedTitle
                  value={{ title: value.title || "", url: value.titleUrl }}
                  onChange={(updates) => set(updates)}
                  registerFocus={registerFocus}
                  activeTarget={activeTarget}
                  max={limits.title}
                  isAr={isAr}
                  placeholder={
                    config.emptyLabels?.title || (isAr ? "العنوان" : "Title")
                  }
                />
                <EmbedDescription
                  value={value.description || ""}
                  onChange={(v) => set({ description: v })}
                  registerFocus={registerFocus}
                  activeTarget={activeTarget}
                  max={limits.description}
                  isAr={isAr}
                  placeholder={
                    config.emptyLabels?.description ||
                    (isAr ? "الوصف..." : "Description...")
                  }
                />
              </div>
              {config.showFields && (
                <EmbedFields
                  fields={value.fields}
                  addField={addField}
                  updateField={updateField}
                  removeField={removeField}
                  registerFocus={registerFocus}
                  activeTarget={activeTarget}
                  maxFields={maxFields}
                  limits={limits}
                  isAr={isAr}
                  config={config}
                />
              )}
              {config.showImage && (
                <EmbedImage
                  imageUrl={value.imageUrl}
                  onChange={(url) => set({ imageUrl: url })}
                  isAr={isAr}
                />
              )}
              {config.showFooter && (
                <EmbedFooter
                  value={{
                    text: value.footerText,
                    iconUrl: value.footerIconUrl,
                    showTimestamp: value.showTimestamp,
                  }}
                  onChange={(updates) => set(updates)}
                  registerFocus={registerFocus}
                  activeTarget={activeTarget}
                  max={limits.footerText}
                  isAr={isAr}
                  config={config}
                />
              )}
            </div>
          </div>

          {/* Same `flex items-start gap-3` + `w-8` spacer as the colour-swatch row
              above, so `children` lines up with the embed's left edge instead of
              hanging outside it — and so it still flips correctly under RTL. */}
          {children && (
            <div className="flex items-start gap-3 mt-3">
              <div className="w-8 shrink-0" aria-hidden />
              <div className="max-w-[520px] w-full min-w-0">{children}</div>
            </div>
          )}
        </div>
        <EmbedStats calculateTotalSize={calculateTotalSize} />
      </div>
    </div>
  );
}
