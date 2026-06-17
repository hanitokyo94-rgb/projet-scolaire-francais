import { useState, useEffect } from "react";
import { useParams } from "wouter";
import axios from "axios";
import { motion } from "framer-motion";
import { useAppTheme } from "@/lib/use-app-theme";
import { getSession } from "@/lib/auth";
import {
  Shield,
  Settings,
  User,
  Users,
  Compass,
  FileText,
  Trash2,
  PlusCircle,
  HelpCircle,
  RefreshCw,
  MessageSquare,
  Sparkles,
  Loader2,
  Clock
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

const translations = {
  ar: {
    title: "سجل لوحة التحكم",
    subtitle: "سجل كامل للعمليات والتغييرات التي تمت عبر لوحة التحكم من قبل الإداريين.",
    userHeader: "المستخدم",
    actionHeader: "إجراء",
    dateHeader: "التاريخ",
    noLogs: "لا توجد سجلات عمل بعد في هذا السيرفر.",
    failedLoad: "فشل تحميل سجلات النشاط.",
    unknownAction: "إجراء غير معروف",
    loading: "جاري تحميل السجلات..."
  },
  en: {
    title: "Dashboard Action Log",
    subtitle: "A complete list of settings updates and actions performed in the guild dashboard.",
    userHeader: "User",
    actionHeader: "Action",
    dateHeader: "Date",
    noLogs: "No actions have been logged in this server yet.",
    failedLoad: "Failed to load activity logs.",
    unknownAction: "Unknown Action",
    loading: "Loading logs..."
  },
  fr: {
    title: "Journal des Actions du Tableau de Bord",
    subtitle: "Une liste complète des mises à jour des paramètres et des actions effectuées dans le tableau de bord du serveur.",
    userHeader: "Utilisateur",
    actionHeader: "Action",
    dateHeader: "Date",
    noLogs: "Aucune action n'a encore été enregistrée sur ce serveur.",
    failedLoad: "Échec du chargement des journaux d'activité.",
    unknownAction: "Action Inconnue",
    loading: "Chargement des journaux..."
  }
};


export default function LogsPage() {
  const { guildId } = useParams<{ guildId?: string }>();
  const { colors, isDark } = useAppTheme();
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isAr = lang === "ar";

  useEffect(() => {
    const handleLangChange = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", handleLangChange as EventListener);
    return () => window.removeEventListener("lang-change", handleLangChange as EventListener);
  }, []);

  const t = translations[lang as "ar" | "en" | "fr"] ?? translations.en;

  useEffect(() => {
    const fetchLogs = async () => {
      if (!guildId) return;
      setIsLoading(true);
      try {
        const session = getSession();
        if (!session?.token) throw new Error("No token");
        
        const response = await axios.get(`/api/guilds/${guildId}/logs`, {
          headers: { Authorization: `Bearer ${session.token}` }
        });
        setLogs(response.data || []);
      } catch (err) {
        console.error("Error fetching guild logs:", err);
        setError(t.failedLoad);
      } finally {
        setIsLoading(false);
      }
    };
    fetchLogs();
  }, [guildId, lang]);

  const getActionIcon = (action: string) => {
    const act = action.toLowerCase();
    if (act.includes("protection")) return <Shield className="w-[18px] h-[18px] text-emerald-500 shrink-0" />;
    if (act.includes("welcome")) return <Users className="w-[18px] h-[18px] text-blue-500 shrink-0" />;
    if (act.includes("character")) return <Sparkles className="w-[18px] h-[18px] text-purple-500 shrink-0" />;
    if (act.includes("botprofile")) return <User className="w-[18px] h-[18px] text-pink-500 shrink-0" />;
    if (act.includes("level")) return <Compass className="w-[18px] h-[18px] text-amber-500 shrink-0" />;
    if (act.includes("ticket")) return <MessageSquare className="w-[18px] h-[18px] text-teal-500 shrink-0" />;
    if (act.includes("autorole")) return <User className="w-[18px] h-[18px] text-indigo-500 shrink-0" />;
    if (act.includes("backup") || act.includes("rollback") || act.includes("restore")) return <RefreshCw className="w-[18px] h-[18px] text-orange-500 shrink-0" />;
    if (act.includes("create") || act.includes("added")) return <PlusCircle className="w-[18px] h-[18px] text-green-500 shrink-0" />;
    if (act.includes("delete") || act.includes("remove")) return <Trash2 className="w-[18px] h-[18px] text-red-500 shrink-0" />;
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
      
      return d.toLocaleString(lang === "ar" ? "ar-EG" : "en-US", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true
      });
    } catch {
      return dateString;
    }
  };

  return (
    <div
      className="w-full min-h-screen font-sans transition-colors duration-300"
      style={{ background: colors.bg, color: colors.text }}
      dir={isAr ? "rtl" : "ltr"}
    >
      {/* Sticky top header with backdrop blur */}
      <div className="sticky top-0 z-10 px-4 md:px-8 py-4 backdrop-blur-xl" style={{ background: isDark ? "rgba(17,17,17,0.75)" : "rgba(255,255,255,0.75)", borderBottom: `1px solid ${colors.border}` }}>
        <div className={`max-w-5xl mx-auto flex flex-col gap-1.5 ${isAr ? "text-right" : "text-left"}`}>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight" style={{ color: colors.text }}>
            {t.title}
          </h1>
          <p className="text-xs md:text-sm" style={{ color: colors.sub }}>
            {t.subtitle}
          </p>
        </div>
      </div>

      <div className="p-4 md:p-8 pb-32">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Content Section */}
          <div
            className="rounded-2xl border overflow-hidden transition-all duration-300"
            style={{
              background: colors.card,
              borderColor: colors.border,
              boxShadow: "0 4px 30px rgba(0, 0, 0, 0.03)"
            }}
          >
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-4">
                <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
                <p className="text-sm font-medium" style={{ color: colors.sub }}>
                  {t.loading}
                </p>
              </div>
            ) : error ? (
              <div className="flex items-center justify-center py-20">
                <p className="text-red-500 font-semibold">{error}</p>
              </div>
            ) : logs.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 gap-3">
                <Clock className="w-10 h-10 animate-pulse" style={{ color: colors.sub }} />
                <p className="text-sm font-medium" style={{ color: colors.sub }}>
                  {t.noLogs}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr
                      className={`border-b text-xs font-bold uppercase tracking-wider ${isAr ? "text-right" : "text-left"}`}
                      style={{
                        borderColor: colors.border,
                        background: isDark ? "rgba(255, 255, 255, 0.01)" : "rgba(0, 0, 0, 0.01)",
                        color: colors.sub
                      }}
                    >
                      <th className="px-6 py-4">{t.userHeader}</th>
                      <th className="px-6 py-4">{t.actionHeader}</th>
                      <th className="px-6 py-4">{t.dateHeader}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((entry, idx) => (
                      <motion.tr
                        key={entry._id || idx}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.02, duration: 0.2 }}
                        className={`border-b hover:bg-black/5 dark:hover:bg-white/5 transition-all text-sm align-middle ${isAr ? "text-right" : "text-left"}`}
                        style={{ borderColor: colors.border }}
                      >
                        {/* User Column */}
                        <td className="px-6 py-4">
                          <div className={`flex items-center gap-3 ${isAr ? "flex-row-reverse justify-start" : "flex-row justify-start"}`}>
                            <img
                              src={getAvatarUrl(entry)}
                              alt={entry.actorUsername}
                              className="w-10 h-10 rounded-full object-cover shrink-0 border shadow-sm"
                              style={{ borderColor: colors.border }}
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = `https://cdn.discordapp.com/embed/avatars/0.png`;
                              }}
                            />
                            <div className={`flex flex-col ${isAr ? "text-right" : "text-left"}`}>
                              <span className="font-semibold" style={{ color: colors.text }}>
                                {entry.actorUsername}
                              </span>
                              <span className="text-[11px] font-mono mt-0.5" style={{ color: colors.sub }}>
                                {entry.actorId}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Action Column */}
                        <td className="px-6 py-4">
                          <div className={`flex items-center gap-2.5 ${isAr ? "flex-row-reverse justify-start" : "flex-row justify-start"}`}>
                            {getActionIcon(entry.action)}
                            <span className="font-medium" style={{ color: colors.text }}>
                              {entry.action}
                            </span>
                          </div>
                        </td>

                        {/* Date Column */}
                        <td className="px-6 py-4 text-xs font-semibold" style={{ color: colors.sub }}>
                          {formatDate(entry.timestamp)}
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
