import { useAppTheme } from "@/lib/use-app-theme";
interface OverviewServerProps {
  serverData: any;
  isDiscordMode: boolean;
  lang: string;
}
export default function OverviewServer({
  serverData,
  isDiscordMode,
  lang,
}: OverviewServerProps) {
  const { isDark, colors } = useAppTheme();
  const t = {
    en: { recentLogs: "Recent Activity" },
    ar: { recentLogs: "النشاط الأخير" },
    fr: { recentLogs: "Activité Récente" },
  }[(lang as "en" | "ar" | "fr") || "en"] || { recentLogs: "Recent Activity" };
  return (
    <div className="space-y-6">
      {" "}
      <div className="space-y-3">
        {" "}
        <p
          className={`text-[10px] font-bold uppercase tracking-widest px-1 ${lang === "ar" ? "text-right" : "text-left"}`}
          style={{ color: colors.sub }}
        >
          {" "}
          {t.recentLogs}{" "}
        </p>{" "}
        <div className="space-y-2">
          {" "}
          {serverData?.logs?.length === 0 || !serverData?.logs ? (
            <div
              className="text-center py-16 rounded-2xl"
              style={{ border: `1px solid ${colors.border}` }}
            >
              {" "}
              <p className="text-sm" style={{ color: colors.sub }}>
                {" "}
                {lang === "ar" ? "لا يوجد نشاط بعد." : "No activity yet."}{" "}
              </p>{" "}
            </div>
          ) : (
            serverData?.logs?.map((log: any, i: number) => (
              <div
                key={i}
                className="rounded-2xl overflow-hidden transition-all"
                style={{
                  background: colors.card,
                  border: `1px solid ${colors.border}`,
                }}
              >
                {" "}
                <div
                  className={`p-5 ${lang === "ar" ? "text-right" : "text-left"}`}
                >
                  {" "}
                  <p
                    className="text-sm font-medium"
                    style={{ color: colors.text }}
                  >
                    {log.detail}
                  </p>{" "}
                  <div
                    className={`flex items-center gap-2 mt-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}
                  >
                    {" "}
                    <span
                      className="text-[10px] uppercase font-bold tracking-wider"
                      style={{ color: colors.sub }}
                    >
                      {log.action}
                    </span>{" "}
                    <span
                      className="text-[10px]"
                      style={{ color: colors.border }}
                    >
                      •
                    </span>{" "}
                    <span className="text-[10px]" style={{ color: colors.sub }}>
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </span>{" "}
                  </div>{" "}
                </div>{" "}
              </div>
            ))
          )}{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
