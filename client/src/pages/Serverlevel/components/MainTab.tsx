import { Star } from "@/components/ui/glass-icons";
import { BRAND_ORANGE } from "@/lib/brand";
import { useTranslation } from "@/hooks/use-translation";
import { useAppTheme } from "@/lib/use-app-theme";
export function MainTab({
  settings,
  cardStyle,
}: {
  settings: any;
  cardStyle: any;
}) {
  const { lang, t } = useTranslation();
  const { isDark, colors } = useAppTheme();
  return (
    <>
      {" "}
      <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
        {" "}
        <div
          className={`flex items-center gap-2 mb-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}
        >
          {" "}
          <Star className="w-4 h-4" style={{ color: BRAND_ORANGE }} />{" "}
          <span className="font-medium text-sm">{t("quick_stats")}</span>{" "}
        </div>{" "}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {" "}
          {[
            { label: t("reward_roles"), value: settings.rewardRoles.length },
            {
              label: t("exclusions"),
              value:
                settings.exclusions.roles.length +
                settings.exclusions.channels.length,
            },
            {
              label: t("multipliers"),
              value:
                settings.roleMultipliers.length +
                settings.channelMultipliers.length,
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="p-3 rounded-xl text-center"
              style={{
                background: isDark ? "rgba(255,255,255,0.04)" : "#F5F5F5",
              }}
            >
              {" "}
              <div
                className="text-xl font-bold"
                style={{ color: BRAND_ORANGE }}
              >
                {stat.value}
              </div>{" "}
              <div className="text-[10px]" style={{ color: colors.sub }}>
                {stat.label}
              </div>{" "}
            </div>
          ))}{" "}
        </div>{" "}
      </div>{" "}
      <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
        {" "}
        <p className="text-xs font-medium" style={{ color: colors.sub }}>
          {t("level_formula")}
        </p>{" "}
        <p className="text-xs" style={{ color: colors.sub }}>
          {" "}
          {t("xp_required_for_level")}{" "}
          <span style={{ color: colors.text, fontWeight: 600 }}>
            5 × N² + 50 × N + 100
          </span>{" "}
        </p>{" "}
        <p className="text-xs" style={{ color: colors.sub }}>
          {" "}
          {t("the_bot_awards_xp")}{" "}
        </p>{" "}
      </div>{" "}
    </>
  );
}
