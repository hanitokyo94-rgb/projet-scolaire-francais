import React, { useState } from "react";
import { ImageIcon, Trash2, ExternalLink, Image as ImageLucide } from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { EmbedData, EmbedEditorConfig } from "./types";
import { useBotProfile } from "./hooks/useBotProfile";
import { EmbedHeader } from "./components/EmbedHeader";
import { ImageUrlOrUpload } from "./components/ImageUrlOrUpload";

/**
 * Image-Only message editor.
 *
 * Renders a clean direct image message without any embed frame, matching
 * standard Discord image messages with optional interactive components underneath.
 */
export function ImageOnlyEditor({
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
  const botProfile = useBotProfile();
  const [popoverOpen, setPopoverOpen] = useState(false);

  const activeBotName = botProfile?.name || config.botName || "";
  const activeBotAvatar = botProfile?.avatarUrl || config.botAvatarUrl;

  const currentImageUrl = value.imageUrl || value.thumbnailUrl || "";

  const handleImageChange = (url: string) => {
    onChange({
      ...value,
      mode: "image_only",
      imageUrl: url,
      isComponentsV2: false,
    });
    setPopoverOpen(false);
  };

  const handleRemoveImage = () => {
    onChange({
      ...value,
      mode: "image_only",
      imageUrl: "",
      thumbnailUrl: "",
      isComponentsV2: false,
    });
  };

  const handleContentChange = (text: string) => {
    onChange({
      ...value,
      mode: "image_only",
      content: text,
      isComponentsV2: false,
    });
  };

  return (
    <div
      className="image-only-editor space-y-4 font-sans text-left w-full min-w-0"
      dir={isAr ? "rtl" : "ltr"}
    >
      <div
        className="rounded-2xl border p-3 select-text sm:p-4"
        style={{ background: colors.card, borderColor: colors.border, color: colors.text }}
      >
        {/* Discord Bot Message Header */}
        <div className="flex items-center justify-between gap-2 mb-3 min-w-0">
          <EmbedHeader avatarUrl={activeBotAvatar} botName={activeBotName} />
          <span
            className="text-[10px] px-2 py-0.5 rounded-md font-bold uppercase tracking-wider shrink-0 flex items-center gap-1"
            style={{
              background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)",
              color: colors.sub,
              border: `1px solid ${colors.border}`,
            }}
          >
            <ImageIcon className="w-3 h-3 text-emerald-500" />
            {isAr ? "صورة فقط" : "Image Only"}
          </span>
        </div>

        {/* Optional text caption above the image — hidden when the sender
            ships no text at all (e.g. the color panel image-only mode) */}
        {config.showContent !== false && (
          <div className="mb-3">
            <input
              type="text"
              value={value.content || ""}
              onChange={(e) => handleContentChange(e.target.value)}
              placeholder={isAr ? "نص اختياري يرافق الصورة (اختياري)..." : "Optional text caption accompanying the image..."}
              className="w-full text-sm outline-none px-3 py-2 rounded-xl border transition-all"
              style={{
                background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
                borderColor: colors.border,
                color: colors.text,
              }}
            />
          </div>
        )}

        {/* Image Preview & Controls */}
        <div className="space-y-3">
          {currentImageUrl ? (
            <div className="relative group max-w-lg rounded-xl overflow-hidden border" style={{ borderColor: colors.border }}>
              <img
                src={currentImageUrl}
                alt="Message attachment"
                className="w-full max-h-[360px] object-contain rounded-xl bg-black/10"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = "none";
                }}
              />
              {/* Overlay controls — hidden when the image is owned elsewhere
                  (lockImage, e.g. the color panel banner from the Showcase) */}
              {!config.lockImage && (
              <div className="absolute top-2 end-2 flex items-center gap-1.5 opacity-90 group-hover:opacity-100 transition-opacity">
                <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      className="px-2.5 py-1 rounded-[10px] text-xs font-bold text-white bg-black/60 backdrop-blur-md hover:bg-black/80 transition-all flex items-center gap-1"
                    >
                      <ImageLucide className="w-3 h-3" />
                      {isAr ? "تغيير" : "Change"}
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="end" className="p-0 border-0 shadow-2xl bg-transparent">
                    <ImageUrlOrUpload
                      value={currentImageUrl}
                      onChange={handleImageChange}
                      placeholder={isAr ? "رابط الصورة الجديد..." : "New Image URL..."}
                      isAr={isAr}
                    />
                  </PopoverContent>
                </Popover>

                <button
                  type="button"
                  onClick={handleRemoveImage}
                  className="p-1.5 rounded-[10px] text-white bg-red-500/80 hover:bg-red-600 backdrop-blur-md transition-all"
                  title={isAr ? "حذف الصورة" : "Remove Image"}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              )}
            </div>
          ) : config.lockImage ? (
            /* Locked flow with no image yet (e.g. the color panel before a
               Showcase export) — a static, non-interactive hint: the image
               comes from another tab, so there is nothing to click here. */
            <div
              className="w-full h-44 rounded-2xl flex flex-col items-center justify-center gap-2.5 border border-dashed select-none"
              style={{
                background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.01)",
                borderColor: colors.border,
                color: colors.sub,
              }}
            >
              <div
                className="w-11 h-11 rounded-full flex items-center justify-center"
                style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)" }}
              >
                <ImageIcon className="w-5 h-5 text-emerald-500" />
              </div>
              <div className="text-center px-6">
                <p className="text-xs font-bold" style={{ color: colors.text }}>
                  {config.emptyLabels?.image || (isAr ? "ولّد صورة المعرض من تاب Showcase أولاً" : "Generate the showcase image from the Showcase tab first")}
                </p>
              </div>
            </div>
          ) : (
            <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="w-full h-44 rounded-[10px] flex flex-col items-center justify-center gap-2.5 border border-dashed transition-all hover:brightness-110 cursor-pointer"
                  style={{
                    background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.01)",
                    borderColor: colors.border,
                    color: colors.sub,
                  }}
                >
                  <div
                    className="w-11 h-11 rounded-full flex items-center justify-center"
                    style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)" }}
                  >
                    <ImageIcon className="w-5 h-5 text-emerald-500" />
                  </div>
                  <div className="text-center px-4">
                    <p className="text-xs font-bold" style={{ color: colors.text }}>
                      {isAr ? "اضغط لرفع صورة أو إدخال رابط" : "Click to upload image or enter URL"}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {isAr ? "تدعم ملفات PNG, JPG, GIF و SVG" : "Supports PNG, JPG, GIF and SVG"}
                    </p>
                  </div>
                </button>
              </PopoverTrigger>
              <PopoverContent align="center" className="p-0 border-0 shadow-2xl bg-transparent">
                <ImageUrlOrUpload
                  value={currentImageUrl}
                  onChange={handleImageChange}
                  placeholder={isAr ? "أدخل رابط الصورة..." : "Enter image URL..."}
                  isAr={isAr}
                />
              </PopoverContent>
            </Popover>
          )}

          {/* Interactive Components (Buttons / Select Menus) */}
          {children && (
            <div className="pt-2">
              {children}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
