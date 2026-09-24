import React, { useState, useEffect, useMemo } from "react";
import EmojiPicker, { EmojiStyle, Theme, Categories } from "emoji-picker-react";
import { Server } from "lucide-react";
import { api } from "@/lib/api";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";

export interface ServerEmoji {
  id: string;
  name: string;
  animated?: boolean;
}
export interface GuildItem {
  id: string;
  name: string;
  icon?: string | null;
}
/* Legacy type kept for imports stability; the Standard/Server tab split was
   removed — the picker is now a single unified view. */
export type EmojiSourceTab = "standard" | "server";

const SERVER_GROUP = "server";

interface InnerPickerProps {
  onSelect: (emoji: string) => void;
  guildId?: string;
  isAr?: boolean;
}

/**
 * Unified emoji picker (iOS-flavoured):
 *  • ONE view — no "Standard Emojis / Server Emojis" segmented control.
 *  • Server emojis appear as the FIRST category in the nav bar (Server icon),
 *    followed by the standard emoji categories.
 *  • Neutral (non-blue) highlight colors via --epr-* overrides + smooth
 *    category-switch scrolling + press animation (see index.css
 *    .emoji-picker-ios-host rules).
 */
export function EmojiPickerContent({
  onSelect,
  guildId = "",
  isAr = false,
}: InnerPickerProps) {
  const { isDark } = useAppTheme();
  const { lang } = useTranslation();
  const effIsAr = isAr || lang === "ar";
  const [customEmojis, setCustomEmojis] = useState<ServerEmoji[]>([]);
  const [emojisLoaded, setEmojisLoaded] = useState<string>("");

  // Fetch server emojis once per guild — they feed the first category.
  useEffect(() => {
    if (!guildId || emojisLoaded === guildId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get(`/guilds/${guildId}/emojis`);
        if (!cancelled && Array.isArray(res.data)) {
          setCustomEmojis(res.data);
          setEmojisLoaded(guildId);
        }
      } catch (err) {
        console.error("Failed to load server emojis:", err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [guildId, emojisLoaded]);

  // Single category bar: Server emojis first (only when the guild actually
  // has some), then the standard categories. No more two-tab source split.
  const categories = useMemo(() => {
    const list: Array<Categories | { category: Categories; name: string; group: string }> = [];
    if (guildId && customEmojis.length > 0) {
      list.push({
        category: Categories.CUSTOM,
        name: effIsAr ? "السيرفر" : "Server",
        group: SERVER_GROUP,
      });
    }
    list.push(
      Categories.SMILEYS_PEOPLE,
      Categories.ANIMALS_NATURE,
      Categories.FOOD_DRINK,
      Categories.ACTIVITIES,
      Categories.TRAVEL_PLACES,
      Categories.OBJECTS,
      Categories.SYMBOLS,
      Categories.FLAGS,
    );
    return list;
  }, [guildId, customEmojis, effIsAr]);

  const customEmojisPayload = useMemo(
    () =>
      customEmojis.map((e) => ({
        names: [e.name],
        imgUrl: `https://cdn.discordapp.com/emojis/${e.id}.${e.animated ? "gif" : "png"}?size=64&quality=lossless`,
        id: e.id,
        group: SERVER_GROUP,
      })),
    [customEmojis],
  );

  // iOS-flavoured, neutral (never blue) interaction colors.
  const iosVars = {
    "--epr-category-icon-active-color": isDark ? "#dbdee1" : "#3f3f46",
    "--epr-category-icon-inactive-color": isDark ? "#6b7280" : "#a1a1aa",
    "--epr-highlight-color": isDark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.08)",
    "--epr-hover-bg-color": isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.05)",
    "--epr-hover-bg-color-reduced-opacity": isDark
      ? "rgba(255,255,255,0.04)"
      : "rgba(0,0,0,0.03)",
    "--epr-focus-bg-color": isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.07)",
    "--epr-search-input-bg-color": isDark ? "#111214" : "#f4f4f5",
    "--epr-search-input-bg-color-active": isDark ? "#0b0c0e" : "#ececee",
    "--epr-category-label-bg-color": "transparent",
  } as React.CSSProperties;

  return (
    <div
      className="w-[340px] max-w-[calc(100vw-20px)] p-2 rounded-[22px] border shadow-2xl flex flex-col gap-1.5 emoji-picker-ios-host"
      style={{
        background: isDark ? "#1e1f22" : "#ffffff",
        borderColor: isDark ? "rgba(255,255,255,0.08)" : "#e4e4e7",
      }}
      dir={effIsAr ? "rtl" : "ltr"}
    >
      <div className="emoji-picker-react-host [&_.emoji-picker-react]:!bg-transparent [&_.emoji-picker-react]:!border-0 [&_.emoji-picker-react_.emoji-scroll-wrapper::-webkit-scrollbar]:!w-1.5">
        <EmojiPicker
          onEmojiClick={(emojiData) => onSelect(emojiData.emoji)}
          theme={isDark ? Theme.DARK : Theme.LIGHT}
          emojiStyle={EmojiStyle.NATIVE}
          lazyLoadEmojis
          skinTonesDisabled
          searchDisabled={false}
          previewConfig={{ showPreview: false }}
          searchPlaceHolder={effIsAr ? "ابحث عن إيموجي..." : "Search emoji..."}
          width="100%"
          height={340}
          categories={categories as any}
          customEmojis={customEmojisPayload}
          categoryIcons={
            guildId
              ? ({
                  [Categories.CUSTOM]: (
                    <Server className="w-[18px] h-[18px]" strokeWidth={2.2} />
                  ),
                } as any)
              : undefined
          }
          style={iosVars}
        />
      </div>
    </div>
  );
}
