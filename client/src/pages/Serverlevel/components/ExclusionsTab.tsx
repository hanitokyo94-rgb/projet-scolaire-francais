import { Hash, Users, Volume2 } from "@/components/ui/glass-icons";
import { useTranslation } from "@/hooks/use-translation";
import { useAppTheme } from "@/lib/use-app-theme";
export function ExclusionsTab({
  settings,
  filteredRoles,
  textChannels,
  voiceChannels,
  toggleExclusion,
  cardStyle,
}: any) {
  const { lang, t } = useTranslation();
  const { isDark, colors } = useAppTheme();
  return (
    <>
      {" "}
      <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
        {" "}
        <div
          className={`flex items-center gap-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}
        >
          {" "}
          <Users className="w-4 h-4" style={{ color: "hsl(var(--foreground))" }} />{" "}
          <span className="font-medium text-sm">{t("excluded_roles")}</span>{" "}
          <span
            className="text-xs px-2 py-0.5 rounded-full"
            style={{
              background: isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB",
              color: colors.sub,
            }}
          >
            {" "}
            {settings.exclusions.roles.length} {t("selected")}{" "}
          </span>{" "}
        </div>{" "}
        <div
          className={`flex flex-wrap gap-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}
        >
          {" "}
          {filteredRoles.map((r: any) => {
            const selected = settings.exclusions.roles.includes(r.id);
            return (
              <button
                key={r.id}
                onClick={() => toggleExclusion("roles", r.id)}
                className="px-3 py-1.5 rounded-[10px] text-xs font-medium transition-all"
                style={{
                  background: selected
                    ? "hsl(var(--foreground))"
                    : isDark
                      ? "rgba(255,255,255,0.06)"
                      : "#EBEBEB",
                  color: selected ? "white" : colors.sub,
                }}
              >
                {" "}
                {r.name}{" "}
              </button>
            );
          })}{" "}
          {filteredRoles.length === 0 && (
            <p className="text-xs" style={{ color: colors.sub }}>
              {t("no_roles")}
            </p>
          )}{" "}
        </div>{" "}
      </div>{" "}
      <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
        {" "}
        <div
          className={`flex items-center gap-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}
        >
          {" "}
          <Hash className="w-4 h-4" style={{ color: "hsl(var(--foreground))" }} />{" "}
          <span className="font-medium text-sm">
            {t("excluded_text_channels")}
          </span>{" "}
          <span
            className="text-xs px-2 py-0.5 rounded-full"
            style={{
              background: isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB",
              color: colors.sub,
            }}
          >
            {" "}
            {settings.exclusions.channels.length} {t("selected")}{" "}
          </span>{" "}
        </div>{" "}
        <div
          className={`flex flex-wrap gap-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}
        >
          {" "}
          {textChannels.map((c: any) => {
            const selected = settings.exclusions.channels.includes(c.id);
            return (
              <button
                key={c.id}
                onClick={() => toggleExclusion("channels", c.id)}
                className="px-3 py-1.5 rounded-[10px] text-xs font-medium transition-all"
                style={{
                  background: selected
                    ? "hsl(var(--foreground))"
                    : isDark
                      ? "rgba(255,255,255,0.06)"
                      : "#EBEBEB",
                  color: selected ? "white" : colors.sub,
                }}
              >
                {" "}
                #{c.name}{" "}
              </button>
            );
          })}{" "}
        </div>{" "}
      </div>{" "}
      <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
        {" "}
        <div
          className={`flex items-center gap-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}
        >
          {" "}
          <Volume2 className="w-4 h-4" style={{ color: "hsl(var(--foreground))" }} />{" "}
          <span className="font-medium text-sm">
            {t("excluded_voice_channels")}
          </span>{" "}
          <span
            className="text-xs px-2 py-0.5 rounded-full"
            style={{
              background: isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB",
              color: colors.sub,
            }}
          >
            {" "}
            {settings.exclusions.voiceChannels.length} {t("selected")}{" "}
          </span>{" "}
        </div>{" "}
        <div
          className={`flex flex-wrap gap-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}
        >
          {" "}
          {voiceChannels.map((c: any) => {
            const selected = settings.exclusions.voiceChannels.includes(c.id);
            return (
              <button
                key={c.id}
                onClick={() => toggleExclusion("voiceChannels", c.id)}
                className="px-3 py-1.5 rounded-[10px] text-xs font-medium transition-all"
                style={{
                  background: selected
                    ? "hsl(var(--foreground))"
                    : isDark
                      ? "rgba(255,255,255,0.06)"
                      : "#EBEBEB",
                  color: selected ? "white" : colors.sub,
                }}
              >
                {" "}
                🔊 {c.name}{" "}
              </button>
            );
          })}{" "}
        </div>{" "}
      </div>{" "}
    </>
  );
}
