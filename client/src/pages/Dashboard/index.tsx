import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { getSession } from "@/lib/auth";
import { api } from "@/lib/api";
import { useTranslation } from "@/hooks/use-translation";
import UserOverview from "../UserOverview";
import ServerWelcome from "../../ServerWelcome";
import Overview from "../overview";
import Credits from "../subscriptions";
import Settings from "../Settings";
import ProModal, { isProModalSkipped } from "../pro-page";

export default function DashboardPage() {
  const { guildId } = useParams<{ guildId?: string }>();
  const [location] = useLocation();
  const { lang } = useTranslation();
  const [agentData, setAgentData] = useState<any>(null);
  const [serverData, setServerData] = useState<any>(null);
  const [showProModal, setShowProModal] = useState(false);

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
        if (!session?.token) {
          window.location.href = "/login";
          return;
        }

        const agentRes = await api.get('/agent-overview');
        setAgentData(agentRes.data);

        if (guildId) {
          const serverRes = await api.get(`/server-overview/${guildId}`);
          setServerData(serverRes.data);
        }
      } catch (err) {
        console.error("Failed to fetch overview data", err);
      }
    };
    fetchData();
  }, [guildId]);

  const normalizedPath = location.replace(/\/+$/, "") || "/";
  const isSettingsPage = normalizedPath === "/dashboard/settings" || normalizedPath === "/settings" || normalizedPath === "/notifications";
  const isCreditsPage = normalizedPath === "/dashboard/membership" || normalizedPath === "/membership";
  const isServerOverviewPage = guildId ? normalizedPath === `/dashboard/${guildId}/overview` : false;

  return (
    <>
      {showProModal && (
        <ProModal lang={lang} onClose={() => setShowProModal(false)} />
      )}
      <div
        className="flex flex-col gap-8 px-4 pb-8 pt-3 w-full md:px-6 md:pb-10 md:pt-4"
        dir={lang === "ar" ? "rtl" : "ltr"}
      >
        <div className="space-y-12">
          {isSettingsPage ? (
            <Settings lang={lang} />
          ) : isCreditsPage ? (
            <Credits agentData={agentData} lang={lang} />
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
