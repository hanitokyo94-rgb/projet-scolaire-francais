import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { getSession } from "@/lib/auth";
import axios from "axios";
import UserOverview from "../UserOverview";
import ServerWelcome from "../../ServerWelcome";
import Overview from "../overview";
import Credits from "../subscriptions";
import Settings from "../Settings";
import RollbackServer from "../RollbackServer";
import ProModal, { isProModalSkipped } from "../pro";

const ORANGE = "#E8380D";
const BG = "#FFFFFF";
const LIGHT = "#F5F5F5";
const DARK = "#1A1A1A";
const MUTED = "#888888";

export default function DashboardPage() {
  const { guildId } = useParams<{ guildId?: string }>();
  const [location] = useLocation();
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const [agentData, setAgentData] = useState<any>(null);
  const [serverData, setServerData] = useState<any>(null);
  const [showProModal, setShowProModal] = useState(false);
  const [pageBg, setPageBg] = useState(() =>
    localStorage.getItem("app-theme") === "dark" ? "#111111" : LIGHT
  );
  const [pageText, setPageText] = useState(() =>
    localStorage.getItem("app-theme") === "dark" ? "#F5F5F5" : DARK
  );

  useEffect(() => {
    const handler = (e: any) => {
      if (e.detail?.theme === "dark") { setPageBg("#111111"); setPageText("#F5F5F5"); }
      else { setPageBg(LIGHT); setPageText(DARK); }
    };
    window.addEventListener("app-theme-change", handler as EventListener);
    return () => window.removeEventListener("app-theme-change", handler as EventListener);
  }, []);

  useEffect(() => {
    const handleLangChange = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", handleLangChange as EventListener);
    return () => window.removeEventListener("lang-change", handleLangChange as EventListener);
  }, []);

  useEffect(() => {
    const session = getSession();
    const userId = session?.user?.id || "guest";
    const isTourFinished = localStorage.getItem(`flyt_tour_done_${userId}`) === "1";

    if (isTourFinished && !isProModalSkipped()) {
      const timer = setTimeout(() => setShowProModal(true), 600);
      return () => clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const session = getSession();
        if (!session?.token) return;

        const headers = { Authorization: `Bearer ${session.token}` };
        const agentRes = await axios.get('/api/agent-overview', { headers });
        setAgentData(agentRes.data);
        
        if (guildId) {
          const serverRes = await axios.get(`/api/server-overview/${guildId}`, { headers });
          setServerData(serverRes.data);
        }
      } catch (err) {
        console.error("Failed to fetch overview data", err);
      }
    };
    fetchData();
  }, [guildId]);

  const isSettingsPage = location.includes("/settings") || location.includes("/notifications");
  const isCreditsPage = location.includes("/membership");
  const isRollbackPage = location.includes("/rollbackserver");
  const isServerOverviewPage = location.includes("/overview");

  return (
    <>
      {showProModal && (
        <ProModal lang={lang} onClose={() => setShowProModal(false)} />
      )}
      <div
        className="flex flex-col gap-8 p-6 md:p-12 min-h-screen w-full transition-colors duration-700"
        dir={lang === "ar" ? "rtl" : "ltr"}
        style={{ background: pageBg, color: pageText }}
      >
        <div className="space-y-12">
          {isSettingsPage ? (
            <Settings lang={lang} />
          ) : isCreditsPage ? (
            <Credits agentData={agentData} lang={lang} />
          ) : isRollbackPage ? (
            <RollbackServer />
          ) : guildId && isServerOverviewPage ? (
            <ServerWelcome serverData={serverData} lang={lang} />
          ) : guildId ? (
            <Overview agentData={agentData} serverData={serverData} isDiscordMode={true} lang={lang} />
          ) : (
            <UserOverview lang={lang} />
          )}
        </div>
      </div>
    </>
  );
}
