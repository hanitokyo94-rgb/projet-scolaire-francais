import { useState, useEffect, useRef } from "react";
import { ChevronDown, Check } from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { useSidebarTheme, ORANGE } from "./theme";

const BOT_INVITE_URL = (guildId: string) =>
  `https://discord.com/oauth2/authorize?client_id=1268503538523181101&permissions=8&integration_type=0&scope=bot&guild_id=${guildId}`;

export function ServerSelector({
  guilds,
  selectedGuildId,
  user,
  lang,
  onSelect,
  theme,
}: {
  guilds: any[];
  selectedGuildId?: string;
  user: any;
  lang: string;
  onSelect: (value: string) => void;
  theme: ReturnType<typeof useSidebarTheme>;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const selected = guilds.find((g) => g.id === selectedGuildId);

  // Sort: guilds with bot on top, guilds without bot at bottom
  const withBot    = guilds.filter(g => g.hasBot !== false);
  const withoutBot = guilds.filter(g => g.hasBot === false);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const getInitials = (name: string) =>
    name
      ?.split(" ")
      .map((n: string) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "?";

  const guildIcon = (g: any) =>
    g.icon
      ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png`
      : undefined;

  const userAvatar =
    user?.avatar && user?.discordId
      ? `https://cdn.discordapp.com/avatars/${user.discordId}/${user.avatar}.png`
      : undefined;

  const currentLabel = selected
    ? selected.name
    : lang === "ar"
      ? "الملف الشخصي"
      : "Personal Profile";
  const currentIcon = selected ? guildIcon(selected) : userAvatar;
  const currentInitials = selected
    ? getInitials(selected.name)
    : user
      ? getInitials(user.username)
      : "?";

  const renderGuildRow = (guild: any, hasBot: boolean) => {
    if (hasBot) {
      return (
        <button
          key={guild.id}
          onClick={() => {
            onSelect(guild.id);
            setOpen(false);
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 transition-all duration-150"
          onMouseEnter={(e) =>
            (e.currentTarget.style.background = theme.hoverBg)
          }
          onMouseLeave={(e) =>
            (e.currentTarget.style.background = "transparent")
          }
        >
          <Avatar className="w-8 h-8 rounded-xl flex-shrink-0">
            {guildIcon(guild) ? (
              <AvatarImage src={guildIcon(guild)!} className="rounded-xl" />
            ) : null}
            <AvatarFallback
              className="rounded-xl text-xs font-bold text-white"
              style={{ background: "#5865F2" }}
            >
              {getInitials(guild.name)}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 text-left min-w-0">
            <p
              className="text-[13px] font-semibold truncate"
              style={{ color: theme.text }}
            >
              {guild.name}
            </p>
          </div>
          {selectedGuildId === guild.id && (
            <span
              className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0"
              style={{ background: ORANGE }}
            >
              <Check className="w-3 h-3 text-white" />
            </span>
          )}
        </button>
      );
    }

    // Guild without bot — grayed out, non-clickable + invite button
    return (
      <div
        key={guild.id}
        className="w-full flex items-center gap-2.5 px-3 py-2"
        style={{ opacity: 0.55 }}
      >
        <Avatar className="w-8 h-8 rounded-xl flex-shrink-0">
          {guildIcon(guild) ? (
            <AvatarImage src={guildIcon(guild)!} className="rounded-xl" />
          ) : null}
          <AvatarFallback
            className="rounded-xl text-xs font-bold text-white"
            style={{ background: "#4e5058" }}
          >
            {getInitials(guild.name)}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 text-left min-w-0">
          <p
            className="text-[13px] font-semibold truncate"
            style={{ color: theme.muted }}
          >
            {guild.name}
          </p>
        </div>
        <a
          href={BOT_INVITE_URL(guild.id)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="flex-shrink-0 px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all duration-150 hover:opacity-80"
          style={{
            background: "hsl(var(--brand) / 0.12)",
            color: "hsl(var(--brand))",
            border: "1px solid hsl(var(--brand) / 0.35)",
            opacity: 1,
          }}
        >
          {lang === "ar" ? "+ دعوة" : "+ Invite"}
        </a>
      </div>
    );
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl transition-all duration-200"
        style={{
          background: open ? theme.surfaceHover : theme.surface,
          border: `1px solid ${theme.border}`,
        }}
        onMouseEnter={(e) => {
          if (!open)
            (e.currentTarget as HTMLElement).style.background =
              theme.surfaceHover;
        }}
        onMouseLeave={(e) => {
          if (!open)
            (e.currentTarget as HTMLElement).style.background = theme.surface;
        }}
      >
        <Avatar
          className="w-7 h-7 rounded-lg flex-shrink-0"
          style={{ border: "1.5px solid hsl(var(--brand) / 0.35)" }}
        >
          {currentIcon ? (
            <AvatarImage
              src={currentIcon}
              className="rounded-lg object-cover"
            />
          ) : null}
          <AvatarFallback
            className="rounded-lg text-[10px] font-bold"
            style={{ background: "hsl(var(--brand))", color: "hsl(var(--brand-foreground))" }}
          >
            {currentInitials}
          </AvatarFallback>
        </Avatar>
        <span
          className="flex-1 text-left text-[13px] font-semibold truncate"
          style={{ color: theme.text }}
        >
          {currentLabel}
        </span>
        <ChevronDown
          className="w-4 h-4 flex-shrink-0 transition-transform duration-300"
          style={{
            color: theme.muted,
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
          }}
        />
      </button>

      {/* Dropdown */}
      <div
        className="absolute left-0 right-0 mt-1.5 rounded-2xl overflow-hidden z-50 transition-all duration-200 origin-top"
        style={{
          background: theme.card,
          border: `1px solid ${theme.border}`,
          boxShadow: "0 8px 32px rgba(0,0,0,0.18)",
          top: "100%",
          opacity: open ? 1 : 0,
          transform: open ? "scaleY(1)" : "scaleY(0.92)",
          pointerEvents: open ? "auto" : "none",
        }}
      >
        <div className="px-3 pt-3 pb-1.5">
          <p
            className="text-[10px] font-bold uppercase tracking-widest"
            style={{ color: theme.muted }}
          >
            {lang === "ar" ? "اختر حساب" : "Switch Account"}
          </p>
        </div>

        {/* Personal profile row */}
        <button
          onClick={() => {
            onSelect("none");
            setOpen(false);
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 transition-all duration-150"
          onMouseEnter={(e) =>
            (e.currentTarget.style.background = theme.hoverBg)
          }
          onMouseLeave={(e) =>
            (e.currentTarget.style.background = "transparent")
          }
        >
          <Avatar className="w-8 h-8 rounded-xl flex-shrink-0">
            {userAvatar ? (
              <AvatarImage src={userAvatar} className="rounded-xl" />
            ) : null}
            <AvatarFallback
              className="rounded-xl text-xs font-bold"
              style={{ background: "hsl(var(--brand))", color: "hsl(var(--brand-foreground))" }}
            >
              {user ? getInitials(user.username) : "?"}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 text-left">
            <p
              className="text-[13px] font-semibold truncate"
              style={{ color: theme.text }}
            >
              {user?.username || "User"}
            </p>
            <p className="text-[10px]" style={{ color: theme.muted }}>
              {lang === "ar" ? "الملف الشخصي" : "Personal Profile"}
            </p>
          </div>
          {!selectedGuildId && (
            <span
              className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0"
              style={{ background: "hsl(var(--brand))", color: "hsl(var(--brand-foreground))" }}
            >
              <Check className="w-3 h-3 text-brand-foreground" />
            </span>
          )}
        </button>

        {guilds.length > 0 && (
          <>
            <div
              className="mx-3 my-1"
              style={{ borderTop: `1px solid ${theme.divider}` }}
            />

            {/* Bot-present guilds */}
            {withBot.length > 0 && (
              <>
                <div className="px-3 pb-1">
                  <p
                    className="text-[10px] font-bold uppercase tracking-widest mb-1"
                    style={{ color: theme.muted }}
                  >
                    {lang === "ar" ? "السيرفرات" : "Servers"}
                  </p>
                </div>
                <div className="max-h-44 overflow-y-auto pb-1">
                  {withBot.map((guild) => renderGuildRow(guild, true))}
                </div>
              </>
            )}

            {/* Guilds without bot — separated section */}
            {withoutBot.length > 0 && (
              <>
                <div
                  className="mx-3 my-1"
                  style={{ borderTop: `1px solid ${theme.divider}` }}
                />
                <div className="px-3 pb-1">
                  <p
                    className="text-[10px] font-bold uppercase tracking-widest mb-1"
                    style={{ color: theme.muted }}
                  >
                    {lang === "ar" ? "سيرفرات بدون البوت" : "Add Bot to Server"}
                  </p>
                </div>
                <div className="max-h-36 overflow-y-auto pb-2">
                  {withoutBot.map((guild) => renderGuildRow(guild, false))}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
