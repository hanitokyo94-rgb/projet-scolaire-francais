import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

interface SidebarHeaderProps {
  user: any;
  selectedGuild: any;
  isDiscordMode: boolean;
  lang: string;
  theme: any;
  setShowSettings: (v: boolean) => void;
}
const getInitials = (name: string) =>
  name
    ?.split(" ")
    .map((n: string) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) || "?";
export function SidebarHeader({
  user,
  selectedGuild,
  isDiscordMode,
  lang,
  theme,
  setShowSettings,
}: SidebarHeaderProps) {
  const avatarSrc =
    user?.avatar && user?.discordId
      ? `https://cdn.discordapp.com/avatars/${user.discordId}/${user.avatar}.png`
      : undefined;
  const userBanner =
    user?.banner && user?.discordId
      ? `https://cdn.discordapp.com/banners/${user.discordId}/${user.banner}${user.banner.startsWith("a_") ? ".gif" : ".png"}?size=600`
      : undefined;
  const selectedGuildBanner =
    isDiscordMode && selectedGuild?.banner
      ? `https://cdn.discordapp.com/banners/${selectedGuild.id}/${selectedGuild.banner}${selectedGuild.banner.startsWith("a_") ? ".gif" : ".png"}?size=600`
      : undefined;
  const bannerGuildIcon =
    isDiscordMode && selectedGuild?.icon
      ? `https://cdn.discordapp.com/icons/${selectedGuild.id}/${selectedGuild.icon}.png`
      : undefined;
  const displayBanner = isDiscordMode
    ? selectedGuildBanner || bannerGuildIcon
    : userBanner;
  const displayAvatar = isDiscordMode ? bannerGuildIcon : avatarSrc;
  const displayName =
    isDiscordMode && selectedGuild
      ? selectedGuild.name
      : user?.username || "User";
  const displayTag =
    isDiscordMode && selectedGuild
      ? lang === "ar"
        ? "سيرفر Discord"
        : "Discord Server"
      : lang === "ar"
        ? "حسابك الشخصي"
        : "Personal Account";
  return (
    <>
      {" "}
      <div className="relative flex-shrink-0">
        {" "}
        <div className="h-20 w-full overflow-hidden relative">
          {" "}
          {displayBanner ? (
            <img
              src={displayBanner}
              alt=""
              className="w-full h-full object-cover"
            />
          ) : displayAvatar ? (
            <>
              {" "}
              <img
                src={displayAvatar}
                alt=""
                className="w-full h-full object-cover scale-150 blur-sm"
              />{" "}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(0,0,0,0.35), rgba(0,0,0,0.65))",
                }}
              />{" "}
            </>
          ) : (
            <div
              className="h-full w-full"
              style={{
                background: `linear-gradient(135deg, hsl(var(--foreground) / 0.13) 0%, transparent 100%)`,
              }}
            />
          )}{" "}
          {displayBanner && (
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.45) 100%)",
              }}
            />
          )}{" "}
          {/* Top-right utilities */}{" "}
          <div className="absolute top-2 right-2 flex gap-1 z-20 items-center">
            {" "}
            <button
              onClick={() => setShowSettings(true)}
              className="w-7 h-7 rounded-full flex items-center justify-center transition-all hover:bg-black/20"
              title="Settings"
            >
              {" "}
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="w-4 h-4"
                stroke="white"
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {" "}
                <line x1="4" y1="7" x2="20" y2="7" />{" "}
                <line x1="4" y1="12" x2="20" y2="12" />{" "}
                <line x1="4" y1="17" x2="20" y2="17" />{" "}
                <circle cx="9" cy="7" r="1.5" />{" "}
                <circle cx="14" cy="12" r="1.5" />{" "}
                <circle cx="7" cy="17" r="1.5" />{" "}
              </svg>{" "}
            </button>{" "}
          </div>{" "}
        </div>{" "}
        {/* Avatar */}{" "}
        <div className="absolute -bottom-8 left-4">
          {" "}
          <div
            className="rounded-2xl p-[3px] transition-colors duration-300"
            style={{
              background: theme.bg,
              boxShadow: "0 4px 20px rgba(0,0,0,0.16)",
            }}
          >
            {" "}
            <Avatar className="w-14 h-14 rounded-xl">
              {" "}
              {displayAvatar ? (
                <AvatarImage src={displayAvatar} className="rounded-xl" />
              ) : null}{" "}
              <AvatarFallback
                className="rounded-xl text-base font-bold text-white"
                style={{
                  background: isDiscordMode ? "#5865F2" : "hsl(var(--foreground))",
                  color: isDiscordMode ? "#ffffff" : "hsl(var(--background))",
                }}
              >
                {" "}
                {isDiscordMode && selectedGuild
                  ? getInitials(selectedGuild.name)
                  : user
                    ? getInitials(user.username)
                    : "?"}{" "}
              </AvatarFallback>{" "}
            </Avatar>{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
      {/* ── User Info ── */}{" "}
      <div className="pt-10 px-4 pb-3">
        {" "}
        <p
          className="text-sm font-bold truncate transition-colors duration-300"
          style={{ color: theme.text }}
        >
          {" "}
          {displayName}{" "}
        </p>{" "}
        <p
          className="text-[11px] mt-0.5 transition-colors duration-300"
          style={{ color: theme.muted }}
        >
          {" "}
          {displayTag}{" "}
        </p>{" "}
      </div>{" "}
    </>
  );
}
