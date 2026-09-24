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

/** 1×1 transparent gif — keeps the Server tab visible when the guild has no
 *  custom emojis yet (the library hides empty categories). The placeholder
 *  is hidden via CSS and replaced by an empty-state message. */
const EMPTY_PLACEHOLDER_IMG =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const EMPTY_PLACEHOLDER_ID = "dz-empty-slot";

interface InnerPickerProps {
  onSelect: (emoji: string) => void;
  guildId?: string;
  isAr?: boolean;
  /** Desired total picker height (px). The emoji grid adapts so the whole
   *  picker fits the space under (or above) its trigger button. */
  height?: number;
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
  height,
}: InnerPickerProps) {
  const { isDark } = useAppTheme();
  const { lang } = useTranslation();
  const effIsAr = isAr || lang === "ar";
  // Grid height = total minus search bar + category nav + wrapper padding.
  const gridHeight = Math.max(180, Math.round(height ?? 430) - 96);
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

  // Single category bar: Server emojis ALWAYS first (even when the guild
  // has none — an empty-state message shows instead), then the standard
  // categories. No more two-tab source split.
  const categories = useMemo(() => {
    const list: Array<Categories | { category: Categories; name: string; group: string }> = [];
    if (guildId) {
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
  }, [guildId, effIsAr]);

  const customEmojisPayload = useMemo(() => {
    const mapped = customEmojis.map((e) => ({
      names: [e.name],
      imgUrl: `https://cdn.discordapp.com/emojis/${e.id}.${e.animated ? "gif" : "png"}?size=64&quality=lossless`,
      id: e.id,
      group: SERVER_GROUP,
    }));
    // Keep the Server section alive when the guild has no emojis — the
    // library hides empty categories, so feed it an invisible placeholder.
    if (guildId && mapped.length === 0) {
      mapped.push({
        names: ["\u200B"],
        imgUrl: EMPTY_PLACEHOLDER_IMG,
        id: EMPTY_PLACEHOLDER_ID,
        group: SERVER_GROUP,
      });
    }
    return mapped;
  }, [customEmojis, guildId]);

  // iOS-flavoured, neutral (never blue) interaction colors. The library
  // paints its OWN bg + border on its root (.EmojiPickerReact) — force them
  // transparent so the wrapper below is the single frame (no box-in-box).
  const iosVars = {
    "--epr-bg-color": "transparent",
    "--epr-picker-border-color": "transparent",
    "--epr-search-border-color": "transparent",
    "--epr-search-border-color-active": "transparent",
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
        ...(guildId && customEmojis.length === 0
          ? {
              "--epr-server-empty-msg": `"${
                effIsAr
                  ? "ماكو ايموجيات مخصصة بهذا السيرفر"
                  : "No custom emojis in this server"
              }"`,
            }
          : {}),
      } as React.CSSProperties}
      dir={effIsAr ? "rtl" : "ltr"}
    >
      <div className="emoji-picker-react-host [&_.EmojiPickerReact]:!bg-transparent [&_.EmojiPickerReact]:!border-0 [&_.EmojiPickerReact_.epr-body::-webkit-scrollbar]:!w-1.5">
        <EmojiPicker
          onEmojiClick={(emojiData) => {
            // Custom (server) emojis only carry their snowflake id in
            // `emojiData.emoji` — rebuild the canonical Discord tag
            // `<a?:name:id>` the whole dashboard stores and renders.
            // Saving the bare id would break rendering everywhere.
            if (emojiData.isCustom) {
              if (emojiData.unified === EMPTY_PLACEHOLDER_ID) return;
              const src = customEmojis.find((e) => e.id === emojiData.unified);
              const name =
                (src?.name || emojiData.names?.[0] || "emoji").replace(/[^\w]/g, "_") ||
                "emoji";
              const animated =
                src?.animated ?? /\.gif(\?|$)/.test(emojiData.imageUrl || "");
              onSelect(`${animated ? "<a" : "<"}:${name}:${emojiData.unified}>`);
              return;
            }
            onSelect(emojiData.emoji);
          }}
          theme={isDark ? Theme.DARK : Theme.LIGHT}
          emojiStyle={EmojiStyle.NATIVE}
          lazyLoadEmojis
          skinTonesDisabled
          searchDisabled={false}
          previewConfig={{ showPreview: false }}
          searchPlaceHolder={effIsAr ? "ابحث عن إيموجي..." : "Search emoji..."}
          width="100%"
          height={gridHeight}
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
