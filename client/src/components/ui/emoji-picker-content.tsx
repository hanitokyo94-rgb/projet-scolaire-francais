import React, { useState, useEffect, useMemo } from "react";
import EmojiPicker, { EmojiStyle, Theme } from "emoji-picker-react";
import { Loader2, Globe, Server } from "lucide-react";
import { Search } from "@/components/ui/glass-icons";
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
export type EmojiSourceTab = "standard" | "server";
interface InnerPickerProps {
  onSelect: (emoji: string) => void;
  guildId?: string;
  isAr?: boolean;
}
export function EmojiPickerContent({
  onSelect,
  guildId = "",
  isAr = false,
}: InnerPickerProps) {
  const { isDark } = useAppTheme();
  const { lang } = useTranslation();
  const effIsAr = isAr || lang === "ar";
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<EmojiSourceTab>("standard");
  const [customEmojis, setCustomEmojis] = useState<ServerEmoji[]>([]);
  const [loadingCustom, setLoadingCustom] = useState(false);
  const [emojisLoaded, setEmojisLoaded] = useState<string>("");

  // Default to the managed guild's emojis when available
  useEffect(() => {
    setActiveTab(guildId ? "standard" : "standard");
  }, [guildId]);

  // Fetch server emojis lazily — only when the server tab opens
  useEffect(() => {
    if (activeTab !== "server" || !guildId) return;
    if (emojisLoaded === guildId) return;
    const fetchEmojis = async () => {
      setLoadingCustom(true);
      try {
        const res = await api.get(`/guilds/${guildId}/emojis`);
        if (Array.isArray(res.data)) {
          setCustomEmojis(res.data);
          setEmojisLoaded(guildId);
        }
      } catch (err) {
        console.error("Failed to load server emojis:", err);
      } finally {
        setLoadingCustom(false);
      }
    };
    fetchEmojis();
  }, [activeTab, guildId, emojisLoaded]);

  const handleSelectEmoji = (emoji: string | ServerEmoji) => {
    if (typeof emoji === "string") {
      onSelect(emoji);
    } else {
      const tag = emoji.animated
        ? `<a:${emoji.name}:${emoji.id}>`
        : `<:${emoji.name}:${emoji.id}>`;
      onSelect(tag);
    }
  };

  const filteredServer = useMemo(
    () =>
      customEmojis.filter(
        (emoji) =>
          !search || emoji.name.toLowerCase().includes(search.toLowerCase()),
      ),
    [customEmojis, search],
  );

  const selectBg = isDark
    ? "bg-[#111214] text-[#dbdee1]"
    : "bg-zinc-100 text-zinc-800";
  const containerBg = isDark
    ? "bg-[#1e1f22] border-white/10"
    : "bg-white border-zinc-200";

  return (
    <div
      className={`w-[340px] max-w-[calc(100vw-20px)] p-3 rounded-2xl border shadow-2xl flex flex-col gap-2.5 ${containerBg}`}
      dir={effIsAr ? "rtl" : "ltr"}
    >
      {/* Source segmented control: Standard (all phone emojis) / Server */}
      <div
        className={`flex rounded-xl p-0.5 gap-0.5 ${isDark ? "bg-white/[0.06]" : "bg-zinc-200/70"}`}
      >
        <button
          type="button"
          onClick={() => setActiveTab("standard")}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-[10px] text-xs font-bold transition-all cursor-pointer ${
            activeTab === "standard"
              ? isDark
                ? "bg-white/10 text-white shadow-sm"
                : "bg-white text-zinc-900 shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          {effIsAr ? "الإيموجيات العامة" : "Standard Emojis"}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("server")}
          disabled={!guildId}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-[10px] text-xs font-bold transition-all ${
            !guildId ? "opacity-40 cursor-not-allowed" : "cursor-pointer"
          } ${
            activeTab === "server"
              ? isDark
                ? "bg-white/10 text-white shadow-sm"
                : "bg-white text-zinc-900 shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Server className="w-3.5 h-3.5" />
          {effIsAr ? "إيموجيات السيرفر" : "Server Emojis"}
        </button>
      </div>

      {activeTab === "standard" ? (
        <>
          <div className="emoji-picker-react-host [&_.emoji-picker-react]:!bg-transparent [&_.emoji-picker-react]:!border-0 [&_.emoji-picker-react_.emoji-scroll-wrapper::-webkit-scrollbar]:!w-1.5">
            <EmojiPicker
              onEmojiClick={(emojiData) => handleSelectEmoji(emojiData.emoji)}
              theme={isDark ? Theme.DARK : Theme.LIGHT}
              emojiStyle={EmojiStyle.NATIVE}
              lazyLoadEmojis
              skinTonesDisabled
              searchDisabled={false}
              previewConfig={{ showPreview: false }}
              searchPlaceHolder={
                effIsAr ? "ابحث عن إيموجي..." : "Search emoji..."
              }
              width="100%"
              height={340}
            />
          </div>
        </>
      ) : (
        <>
          <div
            className={`relative flex items-center border border-transparent rounded-xl px-2.5 py-1.5 ${selectBg}`}
          >
            <Search className="w-3.5 h-3.5 text-[#949ba4] mr-2 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                effIsAr ? "بحث عن إيموجي..." : "Search emojis..."
              }
              className="w-full bg-transparent border-0 outline-none text-xs placeholder-[#949ba4] font-medium"
            />
          </div>
          <div className="h-[340px] overflow-y-auto pr-1">
            {loadingCustom ? (
              <div className="h-full flex flex-col items-center justify-center gap-1.5">
                <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
                <span className="text-[10px] text-[#949ba4]">
                  {effIsAr
                    ? "جاري جلب إيموجيات السيرفر..."
                    : "Loading server emojis..."}
                </span>
              </div>
            ) : filteredServer.length === 0 ? (
              <div className="h-full flex items-center justify-center text-center text-xs text-[#949ba4] px-4">
                {effIsAr
                  ? "لا توجد إيموجيات مخصصة في هذا السيرفر"
                  : "No custom emojis in this server"}
              </div>
            ) : (
              <div className="grid grid-cols-6 gap-2 pt-1 select-none">
                {filteredServer.map((emoji) => (
                  <button
                    key={emoji.id}
                    type="button"
                    onClick={() => handleSelectEmoji(emoji)}
                    title={emoji.name}
                    className="aspect-square flex items-center justify-center p-1 rounded-lg hover:bg-white/[0.08] transition-all cursor-pointer overflow-hidden"
                  >
                    <img
                      src={`https://cdn.discordapp.com/emojis/${emoji.id}.${emoji.animated ? "gif" : "png"}?size=64&quality=lossless`}
                      alt={emoji.name}
                      className="w-7 h-7 object-contain"
                      loading="lazy"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
