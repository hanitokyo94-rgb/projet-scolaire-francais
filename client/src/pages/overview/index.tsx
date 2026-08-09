import { Card } from "@/components/ui/card";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { useState, useEffect } from "react";
import { useLocation, useParams } from "wouter";
import OverviewServer from "../overviewserver";
import { useAppTheme } from "@/lib/use-app-theme";
import { Sparkles, Shield, Trophy, Users, CheckCircle, Circle, ArrowRight, ArrowLeft } from "lucide-react";

interface OverviewProps {
  agentData: any;
  serverData: any;
  isDiscordMode: boolean;
  lang: string;
}

const ORANGE = "#E8380D";

export default function Overview({ agentData, serverData, isDiscordMode, lang }: OverviewProps) {
  const [, setLocation] = useLocation();
  const { guildId } = useParams<{ guildId?: string }>();
  const [completedSteps, setCompletedSteps] = useState<string[]>([]);

  useEffect(() => {
    if (!guildId) return;
    try {
      const stored = localStorage.getItem(`dorx_wizard_${guildId}`);
      if (stored) setCompletedSteps(JSON.parse(stored));
    } catch (err) {
      console.error(err);
    }
  }, [guildId]);

  const toggleStep = (stepId: string) => {
    if (!guildId) return;
    const next = completedSteps.includes(stepId)
      ? completedSteps.filter(id => id !== stepId)
      : [...completedSteps, stepId];
    setCompletedSteps(next);
    localStorage.setItem(`dorx_wizard_${guildId}`, JSON.stringify(next));
  };

  const { isDark, colors } = useAppTheme();
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const t = {
    en: {
      messagesAnalyzed: "Messages", commandsGenerated: "Commands",
      successRate: "Success Rate", avgExecution: "Latency",
      usageOverTime: "Usage Analytics", joins: "Joins", leaves: "Leaves",
      messagesToday: "Messages Today",
    },
    ar: {
      messagesAnalyzed: "الرسائل", commandsGenerated: "الأوامر",
      successRate: "نسبة النجاح", avgExecution: "وقت الاستجابة",
      usageOverTime: "تحليلات الاستخدام", joins: "الدخول", leaves: "الخروج",
      messagesToday: "الرسائل اليوم",
    },
    fr: {
      messagesAnalyzed: "Messages", commandsGenerated: "Commandes",
      successRate: "Taux de Réussite", avgExecution: "Latence",
      usageOverTime: "Analyses d'Utilisation", joins: "Arrivées", leaves: "Départs",
      messagesToday: "Messages Aujourd'hui",
    }
  }[(lang as 'en' | 'ar' | 'fr') || 'en'] || {
    messagesAnalyzed: "Messages", commandsGenerated: "Commands",
    successRate: "Success Rate", avgExecution: "Latency",
    usageOverTime: "Usage Analytics", joins: "Joins", leaves: "Leaves",
    messagesToday: "Messages Today",
  };

  const chartData = serverData?.chartData || [];
  const totalActions = chartData.reduce((acc: number, curr: any) => acc + (curr.agent_uses || 0), 0);
  const totalJoins = chartData.reduce((acc: number, curr: any) => acc + (curr.joins || 0), 0);
  const totalLeaves = chartData.reduce((acc: number, curr: any) => acc + (curr.leaves || 0), 0);
  const todaysMessages = serverData?.todaysMessages || 0;

  const chartLineColor = isDark ? "#ffffff" : ORANGE;
  const chartLineColor2 = "#10b981";
  const gridColor = isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.05)";
  const tickColor = isDark ? "rgba(255,255,255,0.3)" : "#888888";
  const tooltipBg = isDark ? "#000" : "#fff";
  const tooltipBorder = isDark ? "rgba(255,255,255,0.1)" : colors.border;
  const tooltipColor = isDark ? "#fff" : colors.text;

  return (
    <div className="space-y-12 pb-20">
      {isDiscordMode && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[
            { label: t.joins, value: totalJoins },
            { label: t.leaves, value: totalLeaves },
            { label: t.messagesToday, value: todaysMessages || totalActions },
            { label: t.messagesAnalyzed, value: totalActions },
          ].map((stat) => (
            <div
              key={stat.label}
              className="glass-card p-6 rounded-3xl"
            >
              <div className={`flex flex-col gap-3 ${lang === 'ar' ? 'text-right' : 'text-left'}`}>
                <p className="text-xs font-medium uppercase tracking-wider" style={{ color: isDark ? "#9AA0A6" : "#5F6368" }}>
                  {stat.label}
                </p>
                <p className="text-3xl font-bold" style={{ color: isDark ? "#E8EAED" : "#202124" }}>{stat.value}</p>
              </div>
            </div>
          ))}
        </div>
      )}
      {isDiscordMode && (
        <div className="glass-card p-6 rounded-3xl space-y-6">
          <div className={`flex flex-col md:flex-row justify-between items-start md:items-center gap-4 ${lang === "ar" ? "text-right" : "text-left"}`}>
            <div>
              <h3 className="text-lg font-bold flex items-center gap-2" style={{ color: isDark ? "#E8EAED" : "#202124" }}>
                <Sparkles className="w-5 h-5 text-orange-500" />
                {lang === "ar" ? "🚀 مرشد الإعداد السريع لسيرفرك" : "🚀 Quick Server Onboarding Wizard"}
              </h3>
              <p className="text-xs mt-1" style={{ color: isDark ? "#9AA0A6" : "#5F6368" }}>
                {lang === "ar"
                  ? "أهلاً بك! دعنا نساعدك في تهيئة البوت وتشغيله في سيرفرك بخطوات بسيطة."
                  : "Welcome! Let's get the bot fully configured and running in your server."}
              </p>
            </div>
            
            {/* Progress bar info */}
            <div className="flex flex-col items-end gap-1.5 w-full md:w-auto">
              <span className="text-xs font-bold text-orange-400">
                {completedSteps.length} / 4 {lang === "ar" ? "خطوات مكتملة" : "steps completed"} ({Math.round((completedSteps.length / 4) * 100)}%)
              </span>
              <div className="w-full md:w-48 h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-orange-600 rounded-full transition-all duration-500 shadow-[0_0_8px_rgba(232,56,13,0.4)]"
                  style={{ width: `${(completedSteps.length / 4) * 100}%` }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              {
                id: "logs",
                titleAr: "إعداد سجلات السيرفر (Server Logs)",
                titleEn: "Setup Server Logs",
                descAr: "تحديد قنوات استقبال سجلات أحداث ديسكورد وحذف الرسائل ودخول الأعضاء.",
                descEn: "Configure log channels for message edits/deletions, member joins etc.",
                url: `/dashboard/${guildId}/server-logs`,
                icon: Shield
              },
              {
                id: "verify",
                titleAr: "لوحة التفعيل والتحقق (Verification Panel)",
                titleEn: "Verification Setup",
                descAr: "إنشاء إمبيد التحقق الذاتي لحماية السيرفر وإعطاء رتبة للعضو المفعل.",
                descEn: "Create self-verification embed, customized button, and select roles.",
                url: `/dashboard/${guildId}/customize-msg`,
                icon: Users
              },
              {
                id: "welcome",
                titleAr: "رسائل الترحيب والوداع (Welcoming)",
                titleEn: "Welcome Settings",
                descAr: "تفعيل رسائل ترحيب منسقة وجميلة في قنوات محددة عند دخول عضو جديد.",
                descEn: "Enable rich welcome & leave embed cards with custom messages.",
                url: `/dashboard/${guildId}/welcome`,
                icon: Trophy
              },
              {
                id: "character",
                titleAr: "شخصية الذكاء الاصطناعي (AI Character)",
                titleEn: "AI Bot Personality",
                descAr: "تخصيص هوية وطبيعة ردود مساعد الذكاء الاصطناعي للبوت في السيرفر.",
                descEn: "Set custom prompts and identity for the bot's AI assistant loop.",
                url: `/dashboard/${guildId}/characterai`,
                icon: Sparkles
              }
            ].map((step) => {
              const done = completedSteps.includes(step.id);
              const StepIcon = step.icon;
              return (
                <div
                  key={step.id}
                  className={`glass-card p-4 rounded-2xl transition-all flex items-start gap-3.5 group relative hover:border-orange-500/30 ${
                    done ? "border-orange-500/10" : ""
                  }`}
                >
                  {/* Checkbox */}
                  <button
                    type="button"
                    onClick={() => toggleStep(step.id)}
                    className="mt-0.5 text-orange-500 hover:scale-115 transition-transform cursor-pointer"
                  >
                    {done ? (
                      <CheckCircle className="w-5 h-5 fill-orange-500 text-[#1a1a1a]" />
                    ) : (
                      <Circle className="w-5 h-5" style={{ color: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)" }} />
                    )}
                  </button>

                  <div className="flex-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => setLocation(step.url)}
                      className="font-bold text-sm text-left hover:underline flex items-center gap-1.5 cursor-pointer group-hover:text-orange-400 transition-colors"
                      style={{ color: isDark ? "#E8EAED" : "#202124", textAlign: lang === "ar" ? "right" : "left" }}
                    >
                      <StepIcon className="w-4 h-4 text-orange-500/80" />
                      <span>{lang === "ar" ? step.titleAr : step.titleEn}</span>
                      {lang === "ar" ? <ArrowLeft className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity ml-1" /> : <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity ml-1" />}
                    </button>
                    <p className="text-[11px] leading-relaxed" style={{ color: isDark ? "#9AA0A6" : "#5F6368" }}>
                      {lang === "ar" ? step.descAr : step.descEn}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {isDiscordMode && (
        <div className="mt-12">
          <OverviewServer serverData={serverData} isDiscordMode={isDiscordMode} lang={lang} />
        </div>
      )}

      {isDiscordMode && (
        <div className="space-y-6">
          <div className={`flex items-center justify-between ${lang === "ar" ? "flex-row-reverse" : ""}`}>
            <h3 className="text-sm font-medium uppercase tracking-widest" style={{ color: colors.sub }}>
              {t.usageOverTime}
            </h3>
            <div className="flex items-center gap-4 text-[10px] font-medium uppercase tracking-wider">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full" style={{ background: chartLineColor }} />
                <span style={{ color: colors.sub }}>{lang === "ar" ? "نجاح" : "Success"}</span>
              </div>
            </div>
          </div>

          <div className="w-full h-[400px] -ml-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={chartLineColor} stopOpacity={0.15} />
                    <stop offset="95%" stopColor={chartLineColor} stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="joinsGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={chartLineColor2} stopOpacity={0.15} />
                    <stop offset="95%" stopColor={chartLineColor2} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={gridColor} strokeDasharray="3 3" />
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  dy={10}
                  tickFormatter={(str) => {
                    const d = new Date(str);
                    return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'short', day: 'numeric' });
                  }}
                />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: tickColor, fontSize: 11 }} />
                <Tooltip
                  cursor={{ stroke: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)', strokeWidth: 1 }}
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    border: `1px solid ${tooltipBorder}`,
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: tooltipColor,
                  }}
                  itemStyle={{ color: tooltipColor }}
                />
                <>
                  <Area type="monotone" dataKey="agent_uses" stroke={chartLineColor} strokeWidth={1.5} fillOpacity={1} fill="url(#chartGradient)" animationDuration={1500} />
                  <Area type="monotone" dataKey="joins" stroke={chartLineColor2} strokeWidth={1.5} fillOpacity={1} fill="url(#joinsGradient)" animationDuration={1500} />
                </>
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
