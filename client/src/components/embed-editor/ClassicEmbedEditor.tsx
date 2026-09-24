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

/**
 * The traditional Discord embed editor (title / description / fields / footer).
 *
 * Every commit force-marks the data as classic (`isComponentsV2: false`,
 * `componentsV2` removed) so the bot's flat-embed path always matches what
 * this editor shows — no stale V2 tree can shadow it.
 */
export function ClassicEmbedEditor({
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
  const botProfile = useBotProfile();

  // Force classic-mode consistency on every change: no leftover V2 tree.
  const setClassic = (patch: Partial<EmbedData>) =>
    onChange({ ...value, ...patch, isComponentsV2: false, componentsV2: undefined });

  const {
    activeTarget,
    registerFocus,
    handlePickPlaceholder,
    addField,
    updateField,
    removeField,
    calculateTotalSize,
  } = useEmbedEditor(value, setClassic, maxFields);

  const activeBotName = botProfile?.name || config.botName || "";
  const activeBotAvatar = botProfile?.avatarUrl || config.botAvatarUrl;

  return (
    <div
      className="embed-editor space-y-4 font-sans text-left w-full min-w-0"
      dir={isAr ? "rtl" : "ltr"}
    >
      <EmbedToolbar
        isAr={isAr}
        placeholders={config.placeholders}
        onPickPlaceholder={handlePickPlaceholder}
      />
      <div
        className="rounded-2xl border p-3 select-text sm:p-4"
        style={{ background: colors.card, borderColor: colors.border, color: colors.text }}
      >
        <div className="flex items-center justify-between gap-2 mb-3 min-w-0">
          <EmbedHeader avatarUrl={activeBotAvatar} botName={activeBotName} />
          <span
            className="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider shrink-0"
            style={{ background: "#5865F2", color: "#fff" }}
            title={isAr ? "إيمبيد كلاسيكي" : "Classic embed"}
          >
            Classic
          </span>
        </div>
        {config.showContent && (
          <EmbedContent
            value={value.content || ""}
            onChange={(v) => setClassic({ content: v })}
            registerFocus={registerFocus}
            activeTarget={activeTarget}
            max={limits.content}
            isAr={isAr}
          />
        )}
        <div className="ps-12 space-y-3">
          <div className="flex items-start gap-3">
            <EmbedColor
              color={value.color}
              onChange={(c) => setClassic({ color: c })}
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
                        onChange={(url) => setClassic({ thumbnailUrl: url })}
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
                    onChange={(updates) => setClassic(updates)}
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
                  onChange={(updates) => setClassic(updates)}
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
                  onChange={(v) => setClassic({ description: v })}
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
                  updateField={(id, patch) => updateField(id, patch)}
                  removeField={removeField}
                  registerFocus={registerFocus}
                  activeTarget={activeTarget}
                  maxFields={maxFields}
                  limits={limits}
                  isAr={isAr}
                  config={config}
                />
              )}
              {/* Bot send path: a manual image URL wins the embed image slot;
                  otherwise the rendered welcome card is attached and referenced
                  as embed.image (attachment://welcome.png) — so the card
                  previews INSIDE the embed frame, in the image slot itself. */}
              {config.showImage && (!children || value.imageUrl) ? (
                <EmbedImage
                  imageUrl={value.imageUrl}
                  onChange={(url) => setClassic({ imageUrl: url })}
                  isAr={isAr}
                />
              ) : (
                children && <div className="min-w-0">{children}</div>
              )}
              {config.showFooter && (
                <EmbedFooter
                  value={{
                    text: value.footerText,
                    iconUrl: value.footerIconUrl,
                    showTimestamp: value.showTimestamp,
                  }}
                  onChange={(updates) => setClassic(updates)}
                  registerFocus={registerFocus}
                  activeTarget={activeTarget}
                  max={limits.footerText}
                  isAr={isAr}
                  config={config}
                />
              )}
            </div>
          </div>

          {/* Standalone attachment mirror: when a manual embed image URL
              occupies the embed slot, the welcome card file is sent
              unreferenced and Discord renders it below the message — keep the
              card below the frame only in that case. */}
          {children && config.showImage && !!value.imageUrl && (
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
