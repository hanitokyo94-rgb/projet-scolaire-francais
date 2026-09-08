import React, { useState, useEffect } from "react";
import { Loader2, ChevronDown } from "lucide-react";
import { Search } from "@/components/ui/glass-icons";
import { api } from "@/lib/api";
import { useAppTheme } from "@/lib/use-app-theme";
import { EMOJI_CATEGORIES } from "./emoji-data";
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
  const [search, setSearch] = useState("");
  const [guildsList, setGuildsList] = useState<GuildItem[]>([]);
  const [selectedGuild, setSelectedGuild] = useState<string>("standard");
  const [customEmojis, setCustomEmojis] = useState<ServerEmoji[]>([]);
  const [loadingCustom, setLoadingCustom] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("smileys");
  useEffect(() => {
    const fetchGuilds = async () => {
      try {
        const res = await api.get("/guilds");
        if (Array.isArray(res.data)) {
          setGuildsList(res.data);
        }
      } catch (err) {
        console.error("Failed to fetch guilds in EmojiPicker:", err);
      }
    };
    fetchGuilds();
  }, []);
  useEffect(() => {
    if (guildId) {
      setSelectedGuild(guildId);
    } else {
      setSelectedGuild("standard");
    }
  }, [guildId]);
  useEffect(() => {
    if (selectedGuild === "standard" || !selectedGuild) {
      setCustomEmojis([]);
      return;
    }
    const fetchEmojis = async () => {
      setLoadingCustom(true);
      try {
        const res = await api.get(`/guilds/${selectedGuild}/emojis`);
        if (Array.isArray(res.data)) {
          setCustomEmojis(res.data);
        }
      } catch (err) {
        console.error("Failed to load server emojis:", err);
      } finally {
        setLoadingCustom(false);
      }
    };
    fetchEmojis();
  }, [selectedGuild]);
  const handleSelectEmoji = (emoji: string | ServerEmoji) => {
    if (typeof emoji === "string") {
      onSelect(emoji);
    } else {
      const tag = emoji.animated
        ? `<a:${emoji.name}:${emoji.id}>`
        : `<:${emoji.name}:${emoji.id}>`;
      onSelect(tag);
    }
    setSearch("");
  };
  const standardCategory = EMOJI_CATEGORIES.find((c) => c.id === activeTab);
  const standardEmojisFiltered = standardCategory
    ? standardCategory.emojis.filter(
        (emoji) => !search || emoji.includes(search),
      )
    : [];
  const filteredServer = customEmojis.filter(
    (emoji) =>
      !search || emoji.name.toLowerCase().includes(search.toLowerCase()),
  );
  const selectBg = isDark
    ? "bg-[#111214] text-[#dbdee1]"
    : "bg-zinc-100 text-zinc-800";
  const containerBg = isDark
    ? "bg-[#1e1f22] border-white/10"
    : "bg-white border-zinc-200";
  return (
    <div
      className={`w-80 p-4 rounded-2xl border shadow-2xl flex flex-col gap-3 ${containerBg}`}
      dir={isAr ? "rtl" : "ltr"}
    >
      {" "}
      <div className="flex flex-col gap-1.5">
        {" "}
        <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
          {" "}
          {isAr ? "مصدر الإيموجي" : "Emoji Source"}{" "}
        </label>{" "}
        <div className="relative">
          {" "}
          <select
            value={selectedGuild}
            onChange={(e) => setSelectedGuild(e.target.value)}
            className={`w-full py-1.5 px-2.5 pr-8 rounded-xl text-xs font-bold outline-none cursor-pointer appearance-none border border-transparent ${selectBg}`}
          >
            {" "}
            <option value="standard">
              {isAr ? "الإيموجيات العامة" : "Standard Emojis"}
            </option>{" "}
            {guildsList.map((g) => (
              <option key={g.id} value={g.id}>
                {" "}
                {g.name}{" "}
              </option>
            ))}{" "}
          </select>{" "}
          <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-2.5 pointer-events-none text-muted-foreground" />{" "}
        </div>{" "}
      </div>{" "}
      <div
        className={`relative flex items-center border border-transparent rounded-xl px-2.5 py-1.5 ${selectBg}`}
      >
        {" "}
        <Search className="w-3.5 h-3.5 text-[#949ba4] mr-2 shrink-0" />{" "}
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={isAr ? "بحث عن إيموجي..." : "Search emojis..."}
          className="w-full bg-transparent border-0 outline-none text-xs placeholder-[#949ba4] font-medium"
        />{" "}
      </div>{" "}
      {selectedGuild === "standard" ? (
        <>
          {" "}
          <div className="flex gap-1 overflow-x-auto py-1 border-b border-white/5 scrollbar-thin">
            {" "}
            {EMOJI_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveTab(cat.id)}
                title={isAr ? cat.labelAr : cat.labelEn}
                className={`text-base p-1.5 rounded-lg transition-all hover:bg-white/10 shrink-0 ${activeTab === cat.id ? "bg-orange-500/20 border-b-2 border-orange-500" : ""}`}
              >
                {" "}
                {cat.icon}{" "}
              </button>
            ))}{" "}
          </div>{" "}
          <div className="h-44 overflow-y-auto pr-1">
            {" "}
            {standardEmojisFiltered.length === 0 ? (
              <div className="h-full flex items-center justify-center text-center text-xs text-[#949ba4]">
                {" "}
                {isAr ? "لا توجد نتائج" : "No results found"}{" "}
              </div>
            ) : (
              <div className="grid grid-cols-8 gap-1.5 pt-1 select-none">
                {" "}
                {standardEmojisFiltered.map((emoji, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => handleSelectEmoji(emoji)}
                    className="aspect-square text-lg flex items-center justify-center rounded-lg hover:bg-white/[0.08] transition-all cursor-pointer"
                  >
                    {" "}
                    {emoji}{" "}
                  </button>
                ))}{" "}
              </div>
            )}{" "}
          </div>{" "}
        </>
      ) : (
        <div className="h-56 overflow-y-auto pr-1">
          {" "}
          {loadingCustom ? (
            <div className="h-full flex flex-col items-center justify-center gap-1.5">
              {" "}
              <Loader2 className="w-4 h-4 animate-spin text-orange-500" />{" "}
              <span className="text-[10px] text-[#949ba4]">
                {isAr
                  ? "جاري جلب إيموجيات السيرفر..."
                  : "Loading server emojis..."}
              </span>{" "}
            </div>
          ) : filteredServer.length === 0 ? (
            <div className="h-full flex items-center justify-center text-center text-xs text-[#949ba4] px-4">
              {" "}
              {isAr
                ? "لا توجد إيموجيات مخصصة في هذا السيرفر"
                : "No custom emojis in this server"}{" "}
            </div>
          ) : (
            <div className="grid grid-cols-6 gap-2 pt-1 select-none">
              {" "}
              {filteredServer.map((emoji) => (
                <button
                  key={emoji.id}
                  type="button"
                  onClick={() => handleSelectEmoji(emoji)}
                  title={emoji.name}
                  className="aspect-square flex items-center justify-center p-1 rounded-lg hover:bg-white/[0.08] transition-all cursor-pointer overflow-hidden"
                >
                  {" "}
                  <img
                    src={`https://cdn.discordapp.com/emojis/${emoji.id}.${emoji.animated ? "gif" : "png"}`}
                    alt={emoji.name}
                    className="w-7 h-7 object-contain"
                  />{" "}
                </button>
              ))}{" "}
            </div>
          )}{" "}
        </div>
      )}{" "}
    </div>
  );
}
