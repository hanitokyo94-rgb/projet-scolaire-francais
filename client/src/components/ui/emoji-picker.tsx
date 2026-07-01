import { useState, useEffect, useRef } from "react";
import axios from "axios";
import { Smile, Search, Loader2 } from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";

interface ServerEmoji {
  id: string;
  name: string;
  animated?: boolean;
}

interface EmojiPickerProps {
  guildId: string;
  onSelect: (emoji: string) => void;
  isAr?: boolean;
  triggerClassName?: string;
  placeholderText?: string;
}

const STANDARD_EMOJIS = [
  // Smileys & People
  "😀","😃","😄","😁","😆","😅","😂","🤣","😊","😇","🙂","🙃","😉","😌","😍","🥰","😘","😗","😙","😚","😋","😛","😝","😜","🤪","🤨","🧐","🤓","😎","🤩","🥳","😏","😒","😞","😔","😟","😕","🙁","☹️","😣","😖","😫","😩","🥺","😢","😭","😤","😠","😡","🤬","🤯","😳","🥵","🥶","😱","😨","😰","😥","😓","🤗","🤔","🤭","🤫","🤥","😶","😐","😑","😬","🙄","😯","😦","😧","😮","😲","🥱","😴","🤤","😪","😵","🤐","🥴","🤢","🤮","🤧","😷","🤒","🤕","🤑","🤠",
  // Hands & Gestures
  "👋","🤚","🖐️","✋","🖖","👌","🤏","✌️","🤞","🤟","🤘","🤙","👈","👉","👆","🖕","👇","☝️","👍","👎","✊","👊","🤛","🤜","👏","🙌","👐","🤲","🤝","🙏","✍️","💅","🤳","💪","🦾",
  // Hearts & Emotions
  "❤️","🧡","💛","💚","💙","💜","🖤","🤍","🤎","💔","❣️","💕","💞","💓","💗","💖","💘","💝","💟","💌","💋","💢","💣","💤","💥","💦","💨","💫","💬","👁️‍🗨️","🗨️","💭","🗯️",
  // Activities & Symbols
  "🎉","🎊","🎁","🎈","🎀","🧧","🎆","🎇","🧨","✨","🌟","⭐","👑","🏆","🏅","🥇","🥈","🥉","🎫","🎟️","🎮","🎲","🧩","🎨","🎭","🎬","🎤","🎧","🎼","🎹","🥁","🎷","🎺","🎸","🎻",
  // Objects & Badges
  "🛡️","⚔️","🏹","🔧","🔨","⚙️","⛏️","🔒","🔓","🔏","🔑","🗝️","🔔","🔇","📢","📣","🔋","🔌","💡","🔦","🕯️","💵","💳","💰","✉️","📦","📫","📪","📅","📊","📈","📉","📄","📝",
  // Travel & Nature
  "🚀","🛸","✈️","🚁","🚗","🚕","🚙","🚌","🏎️","🏍️","🛵","🚲","🚨","⛵","🚢","⚓","🗺️","🧭","🏔️","🌍","🌎","🌏","🌐","🪐","🌙","☀️","☁️","🌧️","❄️","⚡","⭐"
];

export function EmojiPicker({
  guildId,
  onSelect,
  isAr = false,
  triggerClassName = "",
  placeholderText
}: EmojiPickerProps) {
  const { colors, isDark } = useAppTheme();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [serverEmojis, setServerEmojis] = useState<ServerEmoji[]>([]);
  const [isLoadingServer, setIsLoadingServer] = useState(false);
  const [activeTab, setActiveTab] = useState<"standard" | "server">("standard");

  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Load guild custom emojis when the popover opens
  useEffect(() => {
    if (!open || !guildId || guildId === "default_server") return;

    const fetchServerEmojis = async () => {
      setIsLoadingServer(true);
      try {
        const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
        const headers = session.token ? { Authorization: `Bearer ${session.token}` } : {};
        const res = await axios.get(`/api/guilds/${guildId}/emojis`, { headers });
        if (Array.isArray(res.data)) {
          setServerEmojis(res.data);
          if (res.data.length > 0) {
            setActiveTab("server"); // default to server emojis first if they exist
          }
        }
      } catch (err) {
        console.error("Failed to load server emojis:", err);
      } finally {
        setIsLoadingServer(false);
      }
    };

    fetchServerEmojis();
  }, [open, guildId]);

  // Click outside to close picker
  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (
        buttonRef.current?.contains(e.target as Node) ||
        popoverRef.current?.contains(e.target as Node)
      ) {
        return;
      }
      setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  // Filtering emojis
  const filteredStandard = STANDARD_EMOJIS.filter(() => {
    // Standard emojis don't have metadata names here easily, but we can search or list them
    return true; // standard list shows all or standard emojis search fallback
  });

  const filteredServer = serverEmojis.filter((e) =>
    e.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleSelectEmoji = (emoji: string | ServerEmoji) => {
    if (typeof emoji === "string") {
      onSelect(emoji);
    } else {
      // Discord custom emoji syntax: <:name:id> or <a:name:id> for animated
      const tag = emoji.animated ? `<a:${emoji.name}:${emoji.id}>` : `<:${emoji.name}:${emoji.id}>`;
      onSelect(tag);
    }
    setOpen(false);
    setSearch("");
  };

  return (
    <div className="relative inline-block text-right">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(!open)}
        className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-white font-medium text-xs border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] transition-all cursor-pointer ${triggerClassName}`}
      >
        <Smile className="w-4 h-4 text-orange-500" />
        <span>{placeholderText || (isAr ? "ايموجي" : "Emoji")}</span>
      </button>

      {open && (
        <div
          ref={popoverRef}
          className="absolute z-50 mt-2 w-80 rounded-2xl border border-white/10 bg-[#1e1f22] p-4 shadow-2xl space-y-3"
          style={{
            right: isAr ? 0 : "auto",
            left: isAr ? "auto" : 0,
          }}
          dir={isAr ? "rtl" : "ltr"}
        >
          {/* Search bar */}
          <div className="relative flex items-center bg-[#111214] border border-white/5 rounded-xl px-2.5 py-1.5">
            <Search className="w-4 h-4 text-[#949ba4] mr-2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isAr ? "بحث عن إيموجي..." : "Search emojis..."}
              className="w-full bg-transparent border-0 outline-none text-xs text-[#dbdee1] placeholder-[#949ba4] font-medium"
            />
          </div>

          {/* Tabs */}
          <div className="flex gap-1.5 p-1 rounded-xl bg-[#111214] border border-white/5">
            <button
              type="button"
              onClick={() => setActiveTab("server")}
              className={`flex-1 text-center py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === "server"
                  ? "bg-[#313338] text-white"
                  : "text-[#949ba4] hover:text-white"
              }`}
            >
              {isAr ? "إيموجيات السيرفر" : "Server Emojis"}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("standard")}
              className={`flex-1 text-center py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === "standard"
                  ? "bg-[#313338] text-white"
                  : "text-[#949ba4] hover:text-white"
              }`}
            >
              {isAr ? "العامة" : "Standard"}
            </button>
          </div>

          {/* Emojis Grid Container */}
          <div className="h-48 overflow-y-auto pr-1">
            {activeTab === "server" ? (
              isLoadingServer ? (
                <div className="h-full flex items-center justify-center gap-1.5">
                  <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
                  <span className="text-[11px] text-[#949ba4]">{isAr ? "جاري التحميل..." : "Loading..."}</span>
                </div>
              ) : filteredServer.length === 0 ? (
                <div className="h-full flex items-center justify-center text-center text-xs text-[#949ba4]">
                  {isAr ? "لا توجد إيموجيات مخصصة" : "No custom emojis found"}
                </div>
              ) : (
                <div className="grid grid-cols-6 gap-2 pt-1">
                  {filteredServer.map((emoji) => (
                    <button
                      key={emoji.id}
                      type="button"
                      onClick={() => handleSelectEmoji(emoji)}
                      title={emoji.name}
                      className="aspect-square flex items-center justify-center p-1 rounded-lg hover:bg-white/[0.08] transition-all cursor-pointer overflow-hidden"
                    >
                      <img
                        src={`https://cdn.discordapp.com/emojis/${emoji.id}.${emoji.animated ? "gif" : "png"}`}
                        alt={emoji.name}
                        className="w-7 h-7 object-contain"
                      />
                    </button>
                  ))}
                </div>
              )
            ) : (
              <div className="grid grid-cols-8 gap-1.5 pt-1">
                {filteredStandard.map((emoji, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => handleSelectEmoji(emoji)}
                    className="aspect-square text-lg flex items-center justify-center rounded-lg hover:bg-white/[0.08] transition-all cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
