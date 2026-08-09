import { useState, useEffect, useRef } from "react";
import { useParams } from "wouter";
import { useVirtualizer } from "@tanstack/react-virtual";
import { api } from "@/lib/api";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { getSession } from "@/lib/auth";
import { SectionCard } from "@/components/ui/section-card";
import {
  PageShell,
  PageHeader,
  LoadingState,
  EmptyState,
  ErrorState,
} from "@/components/dashboard";
import {
  Shield,
  Settings,
  User,
  Users,
  Compass,
  Trash2,
  PlusCircle,
  RefreshCw,
  MessageSquare,
  Sparkles,
  FileText,
  Clock,
} from "lucide-react";
interface AuditLogEntry {
  _id: string;
  guildId: string;
  actorType: string;
  actorId: string;
  actorUsername: string;
  actorAvatar: string | null;
  action: string;
  timestamp: string;
  detail?: any;
}
export default function LogsPage() {
  const { guildId } = useParams<{ guildId?: string }>();
  const { colors, isDark } = useAppTheme();
  const { isAr, t } = useTranslation();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const rowVirtualizer = useVirtualizer({
    count: logs.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 73,
    overscan: 10,
  });
  useEffect(() => {
    const fetchLogs = async () => {
      if (!guildId) return;
      setIsLoading(true);
      try {
        const session = getSession();
        if (!session?.token) throw new Error("No token");
        const response = await api.get(`/guilds/${guildId}/logs`);
        setLogs(response.data || []);
      } catch (err) {
        console.error("Error fetching guild logs:", err);
        setError(t("failed_to_load_activity"));
      } finally {
        setIsLoading(false);
      }
    };
    fetchLogs();
  }, [guildId]);
  const getActionIcon = (action: string) => {
    const act = action.toLowerCase();
    if (act.includes("protection"))
      return <Shield className="w-[18px] h-[18px] text-emerald-500 shrink-0" />;
    if (act.includes("welcome"))
      return <Users className="w-[18px] h-[18px] text-gray-500 shrink-0" />;
    if (act.includes("character"))
      return (
        <Sparkles className="w-[18px] h-[18px] text-purple-500 shrink-0" />
      );
    if (act.includes("botprofile"))
      return <User className="w-[18px] h-[18px] text-pink-500 shrink-0" />;
    if (act.includes("level"))
      return <Compass className="w-[18px] h-[18px] text-amber-500 shrink-0" />;
    if (act.includes("ticket"))
      return (
        <MessageSquare className="w-[18px] h-[18px] text-teal-500 shrink-0" />
      );
    if (act.includes("autorole"))
      return <User className="w-[18px] h-[18px] text-indigo-500 shrink-0" />;
    if (
      act.includes("backup") ||
      act.includes("rollback") ||
      act.includes("restore")
    )
      return (
        <RefreshCw className="w-[18px] h-[18px] text-orange-500 shrink-0" />
      );
    if (act.includes("create") || act.includes("added"))
      return (
        <PlusCircle className="w-[18px] h-[18px] text-green-500 shrink-0" />
      );
    if (act.includes("delete") || act.includes("remove"))
      return <Trash2 className="w-[18px] h-[18px] text-red-500 shrink-0" />;
    return <Settings className="w-[18px] h-[18px] text-orange-500 shrink-0" />;
  };
  const getAvatarUrl = (entry: AuditLogEntry) => {
    if (entry.actorAvatar && entry.actorId) {
      return `https://cdn.discordapp.com/avatars/${entry.actorId}/${entry.actorAvatar}.png`;
    }
    return `https://cdn.discordapp.com/embed/avatars/${parseInt(entry.actorId || "0") % 5}.png`;
  };
  const formatDate = (dateString: string) => {
    try {
      const d = new Date(dateString);
      if (isNaN(d.getTime())) return dateString;
      return d.toLocaleString(isAr ? "ar-EG" : "en-US", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      });
    } catch {
      return dateString;
    }
  };
  if (isLoading) return <PageShell loading />;
  return (
    <PageShell>
      {" "}
      <PageHeader
        icon={<FileText className="w-5 h-5" />}
        title={t("dashboard_action_log")}
        description={t("a_complete_list_of")}
      />{" "}
      {error ? (
        <ErrorState description={error} />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={<Clock className="w-8 h-8" />}
          title={t("no_actions_have_been")}
        />
      ) : (
        <div
          className="rounded-2xl border overflow-hidden transition-all duration-300"
          style={{
            background: colors.card,
            borderColor: colors.border,
            boxShadow: "0 4px 30px rgba(0, 0, 0, 0.03)",
          }}
        >
          {" "}
          {/* Header row */}{" "}
          <div
            className={`grid grid-cols-[1.5fr_1.5fr_1fr] border-b text-xs font-bold uppercase tracking-wider ${isAr ? "text-right" : "text-left"}`}
            style={{
              borderColor: colors.border,
              background: isDark
                ? "rgba(255, 255, 255, 0.01)"
                : "rgba(0, 0, 0, 0.01)",
              color: colors.sub,
            }}
          >
            {" "}
            <div className="px-6 py-4">{t("user")}</div>{" "}
            <div className="px-6 py-4">{t("action")}</div>{" "}
            <div className="px-6 py-4">{t("date")}</div>{" "}
          </div>{" "}
          {/* Virtualized rows */}{" "}
          <div
            ref={scrollRef}
            className="overflow-y-auto"
            style={{ maxHeight: "calc(100vh - 320px)" }}
          >
            {" "}
            <div
              style={{
                height: `${rowVirtualizer.getTotalSize()}px`,
                position: "relative",
                width: "100%",
              }}
            >
              {" "}
              {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                const entry = logs[virtualRow.index];
                return (
                  <div
                    key={entry._id || virtualRow.index}
                    className={`grid grid-cols-[1.5fr_1.5fr_1fr] items-center border-b hover:bg-black/5 dark:hover:bg-white/5 transition-colors text-sm ${isAr ? "text-right" : "text-left"}`}
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: "100%",
                      transform: `translateY(${virtualRow.start}px)`,
                      borderColor: colors.border,
                    }}
                  >
                    {" "}
                    {/* User Column */}{" "}
                    <div className="px-6 py-4">
                      {" "}
                      <div
                        className={`flex items-center gap-3 ${isAr ? "flex-row-reverse justify-start" : "flex-row justify-start"}`}
                      >
                        {" "}
                        <img
                          src={getAvatarUrl(entry)}
                          alt={entry.actorUsername}
                          loading="lazy"
                          className="w-10 h-10 rounded-full object-cover shrink-0 border shadow-sm"
                          style={{ borderColor: colors.border }}
                          onError={(e) => {
                            (e.target as HTMLImageElement).src =
                              `https://cdn.discordapp.com/embed/avatars/0.png`;
                          }}
                        />{" "}
                        <div
                          className={`flex flex-col min-w-0 ${isAr ? "text-right" : "text-left"}`}
                        >
                          {" "}
                          <span
                            className="font-semibold truncate"
                            style={{ color: colors.text }}
                          >
                            {" "}
                            {entry.actorUsername}{" "}
                          </span>{" "}
                          <span
                            className="text-[11px] font-mono mt-0.5 truncate"
                            style={{ color: colors.sub }}
                          >
                            {" "}
                            {entry.actorId}{" "}
                          </span>{" "}
                        </div>{" "}
                      </div>{" "}
                    </div>{" "}
                    {/* Action Column */}{" "}
                    <div className="px-6 py-4">
                      {" "}
                      <div
                        className={`flex items-center gap-2.5 ${isAr ? "flex-row-reverse justify-start" : "flex-row justify-start"}`}
                      >
                        {" "}
                        {getActionIcon(entry.action)}{" "}
                        <span
                          className="font-medium truncate"
                          style={{ color: colors.text }}
                        >
                          {" "}
                          {entry.action}{" "}
                        </span>{" "}
                      </div>{" "}
                    </div>{" "}
                    {/* Date Column */}{" "}
                    <div
                      className="px-6 py-4 text-xs font-semibold"
                      style={{ color: colors.sub }}
                    >
                      {" "}
                      {formatDate(entry.timestamp)}{" "}
                    </div>{" "}
                  </div>
                );
              })}{" "}
            </div>{" "}
          </div>{" "}
        </div>
      )}{" "}
    </PageShell>
  );
}
