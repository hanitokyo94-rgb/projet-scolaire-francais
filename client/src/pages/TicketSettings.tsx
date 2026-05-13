import { useState, useEffect } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Plus, Trash2, Image as ImageIcon, Layout, Hash,
  ImagePlus, Settings, Ticket, PlusCircle, Loader2,
  Zap, Sparkles, ChevronLeft, ChevronRight, Type, Star,
  MessageSquare, Trophy, Shield, Award, Radio, Lock,
  SlidersHorizontal, List, Clock, PowerOff, ChevronDown,
  BarChart3, FileText
} from "lucide-react";
import axios from "axios";
import Picker from '@emoji-mart/react';
import data from '@emoji-mart/data';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

const STEPS = [
  { id: 1, label: "المظهر",      labelEn: "Appearance" },
  { id: 2, label: "الخيارات",    labelEn: "Options" },
  { id: 3, label: "الصلاحيات",   labelEn: "Permissions" },
  { id: 4, label: "النقاط",      labelEn: "Points" },
  { id: 5, label: "المميزات",    labelEn: "Features" },
  { id: 6, label: "الوجهة",      labelEn: "Destination" },
];

export default function TicketSettings() {
  const { isDark, colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const { toast } = useToast();
  const [view, setView] = useState<"list" | "edit" | "overview">("list");
  const [stats, setStats] = useState<any>(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [subscription, setSubscription] = useState<any>(null);
  const [panels, setPanels] = useState<any[]>([]);
  const [step, setStep] = useState(1);
  const [roles, setRoles] = useState<any[]>([]);
  const [channels, setChannels] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [serverEmojis, setServerEmojis] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [openEmojiPicker, setOpenEmojiPicker] = useState<number | null>(null);
  const [ratingEmojiPicker, setRatingEmojiPicker] = useState<number | null>(null);
  const [expandedOption, setExpandedOption] = useState<number | null>(null);
  const [buttonEmojiPicker, setButtonEmojiPicker] = useState<string | null>(null);
  const [featureEmojiPicker, setFeatureEmojiPicker] = useState<number | null>(null);
  const [showGlobalWelcome, setShowGlobalWelcome] = useState(false);
  const [showTicketButtons, setShowTicketButtons] = useState(false);
  const [showFeaturesMenu, setShowFeaturesMenu] = useState(false);
  const [showSupportHours, setShowSupportHours] = useState(false);

  const defaultConfig = () => ({
    name: `Ticket Panel #${panels.length + 1}`,
    type: "embed",
    buttonStyle: "Primary",
    embeds: [{ author: { name: "", icon_url: "" }, title: "Contact Support", description: "Click below to open a ticket", thumbnail: "", image: "", footer: { text: "", icon_url: "" }, color: "" }],
    mode: "button",
    options: [],
    features: ["transcript", "member_manage"],
    targetChannel: "",
    claimRoles: [],
    feedbackChannel: "",
    requireRatingFeedback: false,
    ratingReactions: { 1: "😔", 2: "😐", 3: "🙂", 4: "😄", 5: "🌟" },
    pointsSystem: { enabled: false, claimPoints: 1, rewards: [] },
    welcomeEmbed: {
      title: "",
      description: "",
      color: "#5865f2",
      thumbnail: "",
      image: "",
      footer: "",
      footerIconUrl: ""
    },
    ticketButtons: {
      claim:   { label: "استلام",          emoji: "🙋‍♂️", style: "Success" },
      unclaim: { label: "إلغاء الاستلام", emoji: "↩️",   style: "Secondary" },
      close:   { label: "إغلاق",           emoji: "🔒",   style: "Danger" }
    },
    featuresMenu: {
      placeholder: "⚙️ Features",
      options: [
        { label: "إضافة عضو",       value: "add_member",    emoji: "👤" },
        { label: "إزالة عضو",       value: "remove_member", emoji: "❌" },
        { label: "إغلاق التذكرة",   value: "close_ticket",  emoji: "🔒" },
        { label: "ترانسكريبت",      value: "transcript",    emoji: "📄" },
        { label: "نداء عضو (Come)", value: "come",          emoji: "📣" }
      ]
    },
    logChannel: "",
    disabled: false,
    supportHours: {
      enabled: false,
      timezone: "Asia/Riyadh",
      days: {
        Sun: { active: false, start: "09:00", end: "22:00" },
        Mon: { active: true,  start: "09:00", end: "22:00" },
        Tue: { active: true,  start: "09:00", end: "22:00" },
        Wed: { active: true,  start: "09:00", end: "22:00" },
        Thu: { active: true,  start: "09:00", end: "22:00" },
        Fri: { active: false, start: "09:00", end: "22:00" },
        Sat: { active: false, start: "09:00", end: "22:00" },
      }
    }
  });

  const [config, setConfig] = useState<any>(defaultConfig());
  const [draftRestored, setDraftRestored] = useState(false);
  const [autoSaveLabel, setAutoSaveLabel] = useState<string | null>(null);
  const isAr = lang === "ar";

  const DRAFT_KEY = `ticket_draft_${guildId}`;

  const cardStyle = { background: colors.card, border: `1px solid ${colors.border}` };
  const subColor = { color: colors.sub };
  const inputClass = `h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`;

  useEffect(() => {
    const handleLangChange = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", handleLangChange as EventListener);
    return () => window.removeEventListener("lang-change", handleLangChange as EventListener);
  }, []);

  // ── Auto-save to localStorage whenever config/step changes in edit view ──
  useEffect(() => {
    if (view !== "edit" || !guildId) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ config, step, savedAt: Date.now() }));
      setAutoSaveLabel(isAr ? "💾 تم الحفظ التلقائي" : "💾 Auto-saved");
      const t = setTimeout(() => setAutoSaveLabel(null), 1800);
      return () => clearTimeout(t);
    } catch {}
  }, [config, step]);

  // ── Hide draft-restored badge after 4 seconds ──
  useEffect(() => {
    if (!draftRestored) return;
    const t = setTimeout(() => setDraftRestored(false), 4000);
    return () => clearTimeout(t);
  }, [draftRestored]);

  useEffect(() => {
    const fetchData = async () => {
      if (!guildId) return;
      try {
        const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
        const h = { Authorization: `Bearer ${session.token}` };
        const [rolesRes, channelsRes, panelsRes, emojisRes, subRes] = await Promise.all([
          axios.get(`/api/guilds/${guildId}/roles`, { headers: h }),
          axios.get(`/api/guilds/${guildId}/channels`, { headers: h }),
          axios.get(`/api/tickets/${guildId}`, { headers: h }),
          axios.get(`/api/guilds/${guildId}/emojis`, { headers: h }).catch(() => ({ data: [] })),
          axios.get(`/api/subscriptions/${guildId}`, { headers: h }).catch(() => ({ data: { subscription: null } }))
        ]);
        setRoles(rolesRes.data || []);
        const allCh = channelsRes.data || [];
        setChannels(allCh.filter((c: any) => c.type === 0));
        setCategories(allCh.filter((c: any) => c.type === 4));
        setPanels(panelsRes.data || []);
        setServerEmojis(emojisRes.data || []);
        setSubscription(subRes.data?.subscription || null);

        // ── Restore draft if exists ──
        const draftKey = `ticket_draft_${guildId}`;
        const draftStr = localStorage.getItem(draftKey);
        if (draftStr) {
          try {
            const draft = JSON.parse(draftStr);
            if (draft.config && draft.step) {
              setConfig(draft.config);
              setStep(draft.step);
              setView("edit");
              setDraftRestored(true);
            }
          } catch {}
        }
      } catch (err) { console.error(err); }
    };
    fetchData();
  }, [guildId]);

  const handleFinish = async () => {
    if (!guildId) return;
    setIsSaving(true);
    try {
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      await axios.post(`/api/tickets/${guildId}`, { config }, {
        headers: { Authorization: `Bearer ${session.token}` }
      });
      const panelsRes = await axios.get(`/api/tickets/${guildId}`, {
        headers: { Authorization: `Bearer ${session.token}` }
      });
      setPanels(panelsRes.data || []);
      localStorage.removeItem(DRAFT_KEY);
      toast({ title: isAr ? "تم الحفظ بنجاح!" : "Saved successfully!" });
      setView("list");
      setStep(1);
    } catch (err) {
      toast({ variant: "destructive", title: "Error" });
    } finally {
      setIsSaving(false);
    }
  };

  const updateEmbed = (index: number, field: string, value: any) => {
    const newEmbeds = [...config.embeds];
    if (field.includes('.')) {
      const [parent, child] = field.split('.');
      newEmbeds[index][parent] = { ...newEmbeds[index][parent], [child]: value };
    } else {
      newEmbeds[index][field] = value;
    }
    setConfig({ ...config, embeds: newEmbeds });
  };

  const deletePanel = async (id: string) => {
    try {
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      await axios.delete(`/api/tickets/${guildId}/${id}`, {
        headers: { Authorization: `Bearer ${session.token}` }
      });
      setPanels(panels.filter(p => p.id !== id));
      toast({ title: isAr ? "تم الحذف" : "Deleted" });
    } catch { toast({ variant: "destructive", title: "Error" }); }
  };

  const uploadFile = async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append("file", file);
    const res = await axios.post("/api/upload", formData);
    const url = res.data.url;
    return url.startsWith('http') ? url : window.location.origin + url;
  };

  const customEmojis = serverEmojis.length > 0 ? [{
    id: "server",
    name: isAr ? "إيموجي السيرفر" : "Server Emojis",
    emojis: serverEmojis.map((e: any) => ({
      id: e.id,
      name: e.name,
      keywords: [e.name, "server", "custom"],
      skins: [{ src: `https://cdn.discordapp.com/emojis/${e.id}.${e.animated ? "gif" : "png"}?size=64` }]
    }))
  }] : [];

  const resolveEmoji = (emoji: any) => {
    if (emoji.src) {
      const se = serverEmojis.find((e: any) => e.id === emoji.id);
      return `<${se?.animated ? "a" : ""}:${emoji.name}:${emoji.id}>`;
    }
    return emoji.native;
  };

  const updateOption = (i: number, field: string, value: any) => {
    const o = [...config.options];
    if (field.includes('.')) {
      const parts = field.split('.');
      if (parts.length === 2) {
        o[i][parts[0]] = { ...o[i][parts[0]], [parts[1]]: value };
      }
    } else {
      o[i][field] = value;
    }
    setConfig({ ...config, options: o });
  };

  const updateQuestion = (optIdx: number, qIdx: number, field: string, value: any) => {
    const o = [...config.options];
    if (!o[optIdx].modal) o[optIdx].modal = { enabled: true, questions: [] };
    if (!o[optIdx].modal.questions) o[optIdx].modal.questions = [];
    o[optIdx].modal.questions[qIdx] = { ...o[optIdx].modal.questions[qIdx], [field]: value };
    setConfig({ ...config, options: o });
  };

  const addQuestion = (optIdx: number) => {
    const o = [...config.options];
    if (!o[optIdx].modal) o[optIdx].modal = { enabled: true, questions: [] };
    if (!o[optIdx].modal.questions) o[optIdx].modal.questions = [];
    if (o[optIdx].modal.questions.length >= 3) return;
    o[optIdx].modal.questions.push({ label: "", placeholder: "", required: true, long: false });
    setConfig({ ...config, options: o });
  };

  const removeQuestion = (optIdx: number, qIdx: number) => {
    const o = [...config.options];
    o[optIdx].modal.questions.splice(qIdx, 1);
    setConfig({ ...config, options: o });
  };

  const addReward = () => {
    const ps = config.pointsSystem || { enabled: false, claimPoints: 1, rewards: [] };
    setConfig({ ...config, pointsSystem: { ...ps, rewards: [...(ps.rewards || []), { points: 10, roleId: "" }] } });
  };

  const removeReward = (i: number) => {
    const ps = { ...config.pointsSystem };
    ps.rewards = ps.rewards.filter((_: any, idx: number) => idx !== i);
    setConfig({ ...config, pointsSystem: ps });
  };

  const updateReward = (i: number, field: string, value: any) => {
    const ps = { ...config.pointsSystem };
    ps.rewards = ps.rewards.map((r: any, idx: number) => idx === i ? { ...r, [field]: value } : r);
    setConfig({ ...config, pointsSystem: ps });
  };

  const isMaxActive = subscription?.status === 'active' && subscription?.plan === 'max_monthly';

  const loadStats = async () => {
    if (!guildId) return;
    setLoadingStats(true);
    try {
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      const res = await axios.get(`/api/tickets/${guildId}/stats`, { headers: { Authorization: `Bearer ${session.token}` } });
      setStats(res.data);
    } catch { setStats(null); } finally { setLoadingStats(false); }
  };

  /* ─── OVERVIEW VIEW ─── */
  if (view === "overview") {
    const barData = (stats?.topStaff || []).slice(0, 8).map((s: any) => ({ name: s.username?.split(' ')[0] || `#${s.userId.slice(-4)}`, points: s.points, userId: s.userId, avatar: s.avatar, fullName: s.username }));
    const COLORS = ["#f97316", "#fb923c", "#fdba74", "#e2e8f0", "#cbd5e1", "#94a3b8", "#64748b", "#475569"];
    return (
      <div className="min-h-screen font-sans" style={{ background: colors.bg, color: colors.text }} dir={isAr ? "rtl" : "ltr"}>
        <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="max-w-xl mx-auto p-4 md:p-8 pb-32 space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <Button variant="ghost" size="icon" onClick={() => setView("list")} className="rounded-full shrink-0" style={{ color: colors.text }}>
              <ChevronLeft className={isAr ? "rotate-180" : ""} />
            </Button>
            <h2 className="font-semibold text-sm">{isAr ? "نظرة عامة" : "Overview"}</h2>
          </div>

          {loadingStats ? (
            <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 animate-spin" style={{ color: colors.sub }} /></div>
          ) : (
            <>
              {/* Stat Cards */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  { icon: <Ticket className="w-5 h-5" />, label: isAr ? "التذاكر المفتوحة" : "Open Tickets", value: stats?.totalOpen ?? 0, color: "#f97316" },
                  { icon: <BarChart3 className="w-5 h-5" />, label: isAr ? "اللوحات" : "Panels", value: stats?.panelCount ?? 0, color: "#3b82f6" },
                ].map((item, i) => (
                  <div key={i} className="p-5 rounded-2xl space-y-3" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${item.color}18`, color: item.color }}>
                      {item.icon}
                    </div>
                    <div className={isAr ? "text-right" : "text-left"}>
                      <p className="text-2xl font-bold">{item.value}</p>
                      <p className="text-[11px]" style={{ color: colors.sub }}>{item.label}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Chart */}
              {barData.length > 0 && (
                <div className="p-5 rounded-2xl space-y-4" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
                  <div className={isAr ? "text-right" : "text-left"}>
                    <h3 className="font-semibold text-sm">{isAr ? "أداء فريق الدعم" : "Support Team Performance"}</h3>
                    <p className="text-[11px]" style={{ color: colors.sub }}>{isAr ? "النقاط المكتسبة من استلام التذاكر" : "Points earned from claiming tickets"}</p>
                  </div>
                  <ResponsiveContainer width="100%" height={180}>
                    <BarChart data={barData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: colors.sub }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: colors.sub }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{ background: colors.card, border: `1px solid ${colors.border}`, borderRadius: 12, color: colors.text, fontSize: 12 }}
                        labelStyle={{ color: colors.text }}
                        cursor={{ fill: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)" }}
                      />
                      <Bar dataKey="points" radius={[6, 6, 0, 0]}>
                        {barData.map((_: any, index: number) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Top Staff */}
              {(stats?.topStaff || []).length > 0 ? (
                <div className="p-5 rounded-2xl space-y-4" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
                  <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : ""}`}>
                    <Trophy className="w-4 h-4" style={{ color: "#f97316" }} />
                    <h3 className="font-semibold text-sm">{isAr ? "أكثر فريق دعم استلاماً" : "Top Support Staff"}</h3>
                  </div>
                  <div className="space-y-3">
                    {(stats.topStaff as any[]).map((staff: any, idx: number) => (
                      <div key={staff.userId} className={`flex items-center gap-3 ${isAr ? "flex-row-reverse" : ""}`}>
                        <div className="relative shrink-0">
                          <img src={staff.avatar} alt={staff.username} className="w-9 h-9 rounded-full object-cover" onError={(e) => { (e.target as any).src = `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(staff.userId) % BigInt(5))}.png`; }} />
                          {idx < 3 && (
                            <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold"
                              style={{ background: idx === 0 ? "#f59e0b" : idx === 1 ? "#94a3b8" : "#b45309", color: "#fff" }}>
                              {idx + 1}
                            </div>
                          )}
                        </div>
                        <div className={`flex-1 min-w-0 ${isAr ? "text-right" : "text-left"}`}>
                          <p className="text-sm font-medium truncate">{staff.username}</p>
                          <p className="text-[10px]" style={{ color: colors.sub }}>{staff.userId}</p>
                        </div>
                        <div className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold" style={{ background: "rgba(249,115,22,0.12)", color: "#f97316" }}>
                          <Trophy className="w-3 h-3" />
                          {staff.points}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-center py-10 rounded-2xl" style={{ border: `1px solid ${colors.border}` }}>
                  <Trophy className="w-8 h-8 mx-auto mb-2" style={{ color: colors.sub }} />
                  <p className="text-sm" style={{ color: colors.sub }}>{isAr ? "لا يوجد بيانات نقاط بعد" : "No points data yet"}</p>
                </div>
              )}
            </>
          )}
        </motion.div>
      </div>
    );
  }

  /* ─── LIST VIEW ─── */
  if (view === "list") {
    return (
      <div className="min-h-screen font-sans" style={{ background: colors.bg, color: colors.text }} dir={isAr ? "rtl" : "ltr"}>
          <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="max-w-xl mx-auto p-4 md:p-8 pb-32">
          <div className="flex justify-between items-center mb-4">
            <Button
              variant="outline"
              onClick={() => { loadStats(); setView("overview"); }}
              className="rounded-full px-4 h-9 gap-2 text-xs"
              style={{ borderColor: colors.border, color: colors.sub }}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              {isAr ? "إحصائيات" : "Overview"}
            </Button>
            <Button
              onClick={() => {
                if (!isMaxActive && panels.length >= 1) {
                  toast({ variant: "destructive", title: isAr ? "تحتاج اشتراك MAX" : "MAX Required", description: isAr ? "إنشاء أكثر من لوحة يتطلب اشتراك MAX." : "Creating multiple panels requires a MAX subscription." });
                  return;
                }
                setConfig(defaultConfig());
                setView("edit");
                setStep(1);
              }}
              className="rounded-full px-6 h-11 gap-2"
              style={{ background: colors.text, color: colors.bg }}
            >
              <PlusCircle className="w-4 h-4" />
              {isAr ? "إنشاء لوحة" : "New Panel"}
            </Button>
          </div>
          <div className="space-y-3">
            {panels.length === 0 ? (
              <div className="text-center py-24 rounded-3xl" style={{ border: `1px solid ${colors.border}` }}>
                <Ticket className="w-10 h-10 mx-auto mb-3" style={subColor} />
                <p className="text-sm" style={subColor}>{isAr ? "لم يتم إنشاء لوحات بعد." : "No panels created yet."}</p>
              </div>
            ) : (
              panels.map((panel) => (
                <div key={panel.id} className="p-5 rounded-2xl flex items-center justify-between transition-all" style={cardStyle}>
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: colors.border }}>
                      <Ticket className="w-4 h-4" style={subColor} />
                    </div>
                    <div className={isAr ? "text-right" : "text-left"}>
                      <h3 className="font-medium text-sm">{panel.name || "Untitled"}</h3>
                      <p className="text-[10px]" style={subColor}>{panel.options?.length || 0} {isAr ? "خيارات" : "options"}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="icon" className="text-red-500/60 hover:text-red-500 h-8 w-8 hover:bg-red-500/10" onClick={() => deletePanel(panel.id)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="outline" className="rounded-xl h-8 text-xs gap-1.5" style={{ borderColor: colors.border, color: colors.text }} onClick={() => {
                      const def = defaultConfig();
                      setConfig({
                        ...def,
                        ...panel,
                        id: panel.id,
                        welcomeEmbed:  panel.welcomeEmbed  || def.welcomeEmbed,
                        ticketButtons: panel.ticketButtons || def.ticketButtons,
                        featuresMenu:  panel.featuresMenu  || def.featuresMenu,
                        disabled:      panel.disabled      ?? def.disabled,
                        supportHours:  panel.supportHours  || def.supportHours,
                        logChannel:    panel.logChannel    || def.logChannel,
                      });
                      setView("edit");
                      setStep(1);
                    }}>
                      <Settings className="w-3 h-3" />
                      {isAr ? "تعديل" : "Edit"}
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </motion.div>
      </div>
    );
  }

  /* ─── EDIT VIEW ─── */
  return (
    <div className="min-h-screen font-sans" style={{ background: colors.bg, color: colors.text }} dir={isAr ? "rtl" : "ltr"}>
      <div className="p-4 md:p-8 pb-32">
        <div className="max-w-xl mx-auto flex items-center gap-2 mb-4">
          <Button variant="ghost" size="icon" onClick={() => { localStorage.removeItem(DRAFT_KEY); setView("list"); }} className="rounded-full shrink-0" style={{ color: colors.text }}>
            <ChevronLeft className={isAr ? "rotate-180" : ""} />
          </Button>
          {autoSaveLabel && (
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full transition-all" style={{ background: isDark ? "rgba(74,222,128,0.12)" : "rgba(22,163,74,0.10)", color: "#4ade80" }}>{autoSaveLabel}</span>
          )}
          {draftRestored && (
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full" style={{ background: isDark ? "rgba(250,204,21,0.12)" : "rgba(234,179,8,0.10)", color: "#facc15" }}>
              {isAr ? "📂 تم استرجاع المسودة" : "📂 Draft restored"}
            </span>
          )}
        </div>
        <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="max-w-xl mx-auto space-y-10">

          {/* Step Tabs */}
          <div className="flex gap-1 p-1 rounded-2xl" style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.04)", border: `1px solid ${colors.border}` }}>
            {STEPS.map(s => (
              <button
                key={s.id}
                onClick={() => setStep(s.id)}
                className="flex-1 py-2 text-[10px] font-semibold rounded-xl transition-all"
                style={step === s.id
                  ? { background: colors.text, color: colors.bg }
                  : step > s.id
                  ? { color: "#4ade80" }
                  : { color: colors.sub }
                }
              >
                {isAr ? s.label : s.labelEn}
              </button>
            ))}
          </div>

          {/* Steps Content */}
          <AnimatePresence mode="wait">
            <motion.div key={step} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }} className="space-y-4">

              {/* ── STEP 1: Appearance ── */}
              {step === 1 && (
                <>
                  {/* Panel Name */}
                  <div className="p-6 rounded-2xl space-y-4 transition-all" style={cardStyle}>
                    <div className={isAr ? "text-right" : "text-left"}>
                      <h3 className="font-medium text-sm">{isAr ? "اسم اللوحة" : "Panel Name"}</h3>
                      <p className="text-xs" style={subColor}>{isAr ? "الاسم الذي يظهر في القائمة" : "Name shown in the list"}</p>
                    </div>
                    <Input value={config.name} onChange={(e) => setConfig({ ...config, name: e.target.value })} className={`h-12 rounded-xl ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`} />
                  </div>

                  {/* Message Type */}
                  <div className="p-6 rounded-2xl space-y-4 transition-all" style={cardStyle}>
                    <div className={isAr ? "text-right" : "text-left"}>
                      <h3 className="font-medium text-sm">{isAr ? "نوع الرسالة" : "Message Type"}</h3>
                      <p className="text-xs" style={subColor}>{isAr ? "كيف تظهر رسالة اللوحة" : "How the panel message appears"}</p>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        { id: 'embed', icon: <Layout className="w-5 h-5" />, label: 'Container V2' },
                        { id: 'image', icon: <ImageIcon className="w-5 h-5" />, label: 'Image' },
                        { id: 'text', icon: <Type className="w-5 h-5" />, label: 'Text' }
                      ].map(type => (
                        <button key={type.id} onClick={() => setConfig({ ...config, type: type.id })}
                          className="h-20 rounded-2xl flex flex-col items-center justify-center gap-2 transition-all text-xs font-semibold"
                          style={config.type === type.id
                            ? { border: `1px solid ${isDark ? "rgba(255,255,255,0.3)" : colors.text}`, background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)", color: colors.text }
                            : { border: `1px solid ${colors.border}`, background: isDark ? "rgba(0,0,0,0.2)" : "rgba(0,0,0,0.02)", color: colors.sub }
                          }>
                          {type.icon}
                          {type.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Selection Mode */}
                  <div className="p-6 rounded-2xl space-y-4 transition-all" style={cardStyle}>
                    <div className="flex items-center justify-between">
                      <div className="flex p-1 rounded-xl h-10" style={{ background: isDark ? "rgba(0,0,0,0.4)" : "rgba(0,0,0,0.06)", border: `1px solid ${colors.border}` }}>
                        {[
                          { id: 'button', label: isAr ? "أزرار" : "Buttons" },
                          { id: 'select', label: isAr ? "قائمة" : "Menu" }
                        ].map(m => (
                          <button key={m.id} onClick={() => setConfig({ ...config, mode: m.id })}
                            className="rounded-lg text-xs font-semibold px-4 h-full transition-all"
                            style={config.mode === m.id ? { background: colors.text, color: colors.bg } : { color: colors.sub }}>
                            {m.label}
                          </button>
                        ))}
                      </div>
                      <div className={isAr ? "text-right" : "text-left"}>
                        <h3 className="font-medium text-sm">{isAr ? "نمط الاختيار" : "Selection Mode"}</h3>
                        <p className="text-xs" style={subColor}>{isAr ? "أزرار أو قائمة منسدلة" : "Buttons or dropdown menu"}</p>
                      </div>
                    </div>
                  </div>

                  {/* Image URL */}
                  {config.type === 'image' && (
                    <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
                      <h3 className={`font-medium text-sm ${isAr ? "text-right" : "text-left"}`}>{isAr ? "رابط الصورة" : "Image URL"}</h3>
                      <div className="flex gap-2">
                        <Input value={config.imageUrl || ""} onChange={(e) => setConfig({ ...config, imageUrl: e.target.value })} className={`h-11 rounded-xl ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`} />
                        <div className="relative shrink-0">
                          <input type="file" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (file) { try { setConfig({ ...config, imageUrl: await uploadFile(file) }); toast({ title: "Uploaded" }); } catch { toast({ variant: "destructive", title: "Error" }); } }
                          }} />
                          <Button variant="outline" className="h-11 px-4 rounded-xl" style={{ borderColor: colors.border }}><ImagePlus className="w-4 h-4" /></Button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Text Content */}
                  {config.type === 'text' && (
                    <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
                      <h3 className={`font-medium text-sm ${isAr ? "text-right" : "text-left"}`}>{isAr ? "محتوى الرسالة" : "Message Content"}</h3>
                      <textarea value={config.content || ""} onChange={(e) => setConfig({ ...config, content: e.target.value })}
                        className="w-full min-h-[100px] rounded-xl p-4 text-sm focus:outline-none resize-none"
                        style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#f9f9f9", border: `1px solid ${colors.border}`, color: colors.text }} />
                    </div>
                  )}

                  {/* Embeds */}
                  {config.type === 'embed' && config.embeds.map((emb: any, i: number) => (
                    <div key={i} className="p-6 rounded-2xl space-y-5" style={cardStyle}>
                      <div className="flex items-center justify-between">
                        <div>
                          {i > 0 && (
                            <Button variant="ghost" size="icon" className="text-red-500/60 hover:text-red-500 h-8 w-8" onClick={() => {
                              const e = [...config.embeds]; e.splice(i, 1); setConfig({ ...config, embeds: e });
                            }}><Trash2 className="w-3.5 h-3.5" /></Button>
                          )}
                        </div>
                        <span className={`text-[10px] font-bold uppercase tracking-widest ${isAr ? "text-right" : "text-left"}`} style={subColor}>
                          {isAr ? `كونتينر #${i + 1}` : `Container #${i + 1}`}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label className="text-[10px]" style={subColor}>{isAr ? "العنوان" : "Title"}</Label>
                          <Input value={emb.title || ""} onChange={(e) => updateEmbed(i, 'title', e.target.value)} className={inputClass} />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-[10px]" style={subColor}>{isAr ? "اللون" : "Color"}</Label>
                          <div className="flex gap-2">
                            <Input type="color" value={emb.color || "#5865f2"} onChange={(e) => updateEmbed(i, 'color', e.target.value)} className="h-10 w-10 p-1 rounded-lg cursor-pointer" style={{ border: `1px solid ${colors.border}` }} />
                            <Input value={emb.color || ""} onChange={(e) => updateEmbed(i, 'color', e.target.value)} placeholder="#5865f2" className={inputClass + " flex-1"} />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label className="text-[10px]" style={subColor}>{isAr ? "الوصف" : "Description"}</Label>
                        <textarea value={emb.description || ""} onChange={(e) => updateEmbed(i, 'description', e.target.value)}
                          className="w-full min-h-[80px] rounded-xl p-3 text-xs focus:outline-none resize-none"
                          style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#f9f9f9", border: `1px solid ${colors.border}`, color: colors.text }} />
                      </div>

                      {[
                        { label: isAr ? "المؤلف" : "Author", nameField: "author.name", fileField: "author.icon_url" },
                        { label: isAr ? "الفوتر" : "Footer", nameField: "footer.text", fileField: "footer.icon_url" },
                      ].map(row => (
                        <div key={row.label} className="space-y-2">
                          <Label className="text-[10px]" style={subColor}>{row.label}</Label>
                          <div className="flex gap-2">
                            <Input value={(row.nameField.includes("author") ? emb.author?.name : emb.footer?.text) || ""}
                              onChange={(e) => updateEmbed(i, row.nameField, e.target.value)} className={inputClass + " flex-1 h-9"} />
                            <div className="relative shrink-0">
                              <input type="file" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (file) { try { updateEmbed(i, row.fileField, await uploadFile(file)); } catch { toast({ variant: "destructive", title: "Error" }); } }
                              }} />
                              <Button variant="outline" size="icon" className="h-9 w-9" style={{ borderColor: colors.border }}><ImagePlus className="w-3 h-3" /></Button>
                            </div>
                          </div>
                        </div>
                      ))}

                      <div className="grid grid-cols-2 gap-4">
                        {[
                          { label: isAr ? "صورة كبيرة" : "Large Image", field: "image" },
                          { label: isAr ? "صورة مصغرة" : "Thumbnail", field: "thumbnail" },
                        ].map(img => (
                          <div key={img.field} className="space-y-2">
                            <Label className="text-[10px]" style={subColor}>{img.label}</Label>
                            <div className="flex gap-1.5">
                              <Input value={emb[img.field] || ""} onChange={(e) => updateEmbed(i, img.field, e.target.value)} className={inputClass + " flex-1 h-9"} />
                              <div className="relative shrink-0">
                                <input type="file" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (file) { try { updateEmbed(i, img.field, await uploadFile(file)); } catch { toast({ variant: "destructive", title: "Error" }); } }
                                }} />
                                <Button variant="outline" size="icon" className="h-9 w-9" style={{ borderColor: colors.border }}><ImagePlus className="w-3 h-3" /></Button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}

                  {config.type === 'embed' && config.embeds.length < 3 && (
                    <button onClick={() => setConfig({ ...config, embeds: [...config.embeds, { title: "", description: "", color: "", author: { name: "", icon_url: "" }, footer: { text: "", icon_url: "" }, thumbnail: "", image: "" }] })}
                      className="w-full h-12 rounded-2xl flex items-center justify-center gap-2 text-sm transition-all"
                      style={{ border: `1px dashed ${colors.border}`, color: colors.sub }}>
                      <Plus className="w-4 h-4" />
                      {isAr ? "إضافة Container (أقصى 3)" : "Add Container (Max 3)"}
                    </button>
                  )}

                  {/* ─── Panel Disabled ─── */}
                  <div className="p-5 rounded-2xl transition-all" style={cardStyle}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: config.disabled ? "rgba(239,68,68,0.12)" : (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)") }}>
                          <PowerOff className="w-4 h-4" style={{ color: config.disabled ? "#ef4444" : colors.sub }} />
                        </div>
                        <div>
                          <p className="text-sm font-medium" style={{ color: colors.text }}>{isAr ? "تعطيل اللوحة" : "Disable Panel"}</p>
                          <p className="text-[10px]" style={subColor}>{isAr ? "منع فتح تذاكر جديدة مؤقتاً" : "Temporarily block new tickets"}</p>
                        </div>
                      </div>
                      <Switch
                        checked={!!config.disabled}
                        onCheckedChange={(v) => setConfig({ ...config, disabled: v })}
                        data-testid="switch-panel-disabled"
                      />
                    </div>
                    {config.disabled && (
                      <div className="mt-3 px-3 py-2 rounded-xl text-xs font-medium" style={{ background: "rgba(239,68,68,0.10)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.2)" }}>
                        ⛔ {isAr ? "اللوحة معطلة — لن يتمكن الأعضاء من فتح تذاكر جديدة." : "Panel is disabled — members cannot open new tickets."}
                      </div>
                    )}
                  </div>

                  {/* ─── Support Hours ─── */}
                  <div className="rounded-2xl overflow-hidden transition-all" style={cardStyle}>
                    <div className="p-5 flex items-center justify-between cursor-pointer" onClick={() => setShowSupportHours(!showSupportHours)}>
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)" }}>
                          <Clock className="w-4 h-4" style={subColor} />
                        </div>
                        <div>
                          <p className="text-sm font-medium" style={{ color: colors.text }}>{isAr ? "ساعات الدعم" : "Support Hours"}</p>
                          <p className="text-[10px]" style={subColor}>{isAr ? "قيّد الأوقات التي يمكن فيها فتح تذاكر" : "Restrict when tickets can be opened"}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={!!config.supportHours?.enabled}
                          onCheckedChange={(v) => setConfig({ ...config, supportHours: { ...(config.supportHours || {}), enabled: v } })}
                          data-testid="switch-support-hours"
                          onClick={(e) => e.stopPropagation()}
                        />
                        <ChevronDown className="w-4 h-4 transition-transform" style={{ color: colors.sub, transform: showSupportHours ? "rotate(180deg)" : "rotate(0deg)" }} />
                      </div>
                    </div>

                    {showSupportHours && (
                      <div className="px-5 pb-5 space-y-4" style={{ borderTop: `1px solid ${colors.border}` }}>
                        <div className="h-2" />

                        {/* Timezone */}
                        <div className="space-y-1.5">
                          <Label className="text-[10px]" style={subColor}>{isAr ? "المنطقة الزمنية" : "Timezone"}</Label>
                          <Input
                            value={config.supportHours?.timezone || "Asia/Riyadh"}
                            onChange={(e) => setConfig({ ...config, supportHours: { ...(config.supportHours || {}), timezone: e.target.value } })}
                            placeholder="Asia/Riyadh"
                            className={inputClass}
                            data-testid="input-timezone"
                          />
                          <p className="text-[9px]" style={subColor}>{isAr ? "مثال: Asia/Riyadh أو Europe/London" : "Example: Asia/Riyadh or Europe/London"}</p>
                        </div>

                        {/* Days */}
                        {!config.supportHours?.enabled ? (
                          <p className="text-xs text-center py-4" style={subColor}>{isAr ? "فعّل ساعات الدعم أولاً" : "Enable support hours first"}</p>
                        ) : (
                          <div className="space-y-2">
                            <Label className="text-[10px]" style={subColor}>{isAr ? "أيام وأوقات الدعم" : "Days & Hours"}</Label>
                            {([
                              { key: "Sun", ar: "الأحد",    en: "Sunday" },
                              { key: "Mon", ar: "الاثنين",  en: "Monday" },
                              { key: "Tue", ar: "الثلاثاء", en: "Tuesday" },
                              { key: "Wed", ar: "الأربعاء", en: "Wednesday" },
                              { key: "Thu", ar: "الخميس",   en: "Thursday" },
                              { key: "Fri", ar: "الجمعة",   en: "Friday" },
                              { key: "Sat", ar: "السبت",    en: "Saturday" },
                            ] as { key: string; ar: string; en: string }[]).map(({ key, ar, en }) => {
                              const dayData = config.supportHours?.days?.[key] || { active: false, start: "09:00", end: "22:00" };
                              const updateDay = (field: string, val: any) => {
                                const days = { ...(config.supportHours?.days || {}) };
                                days[key] = { ...dayData, [field]: val };
                                setConfig({ ...config, supportHours: { ...(config.supportHours || {}), days } });
                              };
                              return (
                                <div key={key} className="p-3 rounded-xl space-y-2" style={{ background: isDark ? "rgba(0,0,0,0.15)" : "rgba(0,0,0,0.03)", border: `1px solid ${dayData.active ? colors.text + "30" : colors.border}` }}>
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs font-semibold" style={{ color: dayData.active ? colors.text : colors.sub }}>{isAr ? ar : en}</span>
                                    <Switch
                                      checked={!!dayData.active}
                                      onCheckedChange={(v) => updateDay("active", v)}
                                      data-testid={`switch-day-${key}`}
                                    />
                                  </div>
                                  {dayData.active && (
                                    <div className="flex items-center gap-2">
                                      <div className="flex-1 space-y-1">
                                        <Label className="text-[9px]" style={subColor}>{isAr ? "من" : "From"}</Label>
                                        <Input
                                          type="time"
                                          value={dayData.start || "09:00"}
                                          onChange={(e) => updateDay("start", e.target.value)}
                                          className={inputClass + " h-8 text-xs"}
                                          data-testid={`input-start-${key}`}
                                        />
                                      </div>
                                      <div className="flex-1 space-y-1">
                                        <Label className="text-[9px]" style={subColor}>{isAr ? "إلى" : "To"}</Label>
                                        <Input
                                          type="time"
                                          value={dayData.end || "22:00"}
                                          onChange={(e) => updateDay("end", e.target.value)}
                                          className={inputClass + " h-8 text-xs"}
                                          data-testid={`input-end-${key}`}
                                        />
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                </>
              )}

              {/* ── STEP 2: Options with Modal ── */}
              {step === 2 && (
                <>
                  <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
                    <div className="flex items-center justify-between">
                      <Button size="sm" onClick={() => setConfig({ ...config, options: [...config.options, { label: isAr ? "خيار جديد" : "New Option", description: "", role: "", category: "", emoji: "🎫", buttonStyle: "Primary", nameFormat: "ticket-{user}", welcomeEmbed: { title: "", description: "", color: "#5865f2", image: "", thumbnail: "", footer: "" }, modal: { enabled: false, questions: [] } }] })}
                        className="text-xs rounded-xl gap-1.5"
                        style={{ background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.06)", color: colors.text }}>
                        <Plus className="w-3 h-3" />
                        {isAr ? "إضافة خيار" : "Add Option"}
                      </Button>
                      <div className={isAr ? "text-right" : "text-left"}>
                        <h3 className="font-medium text-sm">{isAr ? "خيارات التذكرة" : "Ticket Options"}</h3>
                        <p className="text-xs" style={subColor}>{isAr ? "أنواع التذاكر مع أسئلة مخصصة" : "Ticket types with custom questions"}</p>
                      </div>
                    </div>

                    {config.options.length === 0 && (
                      <p className="text-center text-xs py-6" style={subColor}>{isAr ? "لا توجد خيارات بعد." : "No options yet. Click Add."}</p>
                    )}

                    <div className="space-y-3">
                      {config.options.map((opt: any, i: number) => (
                        <div key={i} className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
                          {/* Option Header */}
                          <div className="p-4 flex items-center justify-between cursor-pointer"
                            style={{ background: isDark ? "rgba(0,0,0,0.2)" : "rgba(0,0,0,0.02)" }}
                            onClick={() => setExpandedOption(expandedOption === i ? null : i)}>
                            <div className="flex items-center gap-2">
                              <Button variant="ghost" size="icon" className="text-red-500/50 hover:text-red-500 h-7 w-7" onClick={(e) => {
                                e.stopPropagation();
                                const o = [...config.options]; o.splice(i, 1); setConfig({ ...config, options: o });
                              }}><Trash2 className="w-3 h-3" /></Button>
                              {opt.emoji && opt.emoji.includes(":") ? (
                                <img src={`https://cdn.discordapp.com/emojis/${opt.emoji.split(":")[2]?.replace(">", "")}.${opt.emoji.startsWith("<a:") ? "gif" : "png"}?size=32`} className="w-5 h-5" alt="emoji" />
                              ) : (
                                <span className="text-base">{opt.emoji || "🎫"}</span>
                              )}
                              <span className="font-medium text-sm">{opt.label || (isAr ? `خيار ${i + 1}` : `Option ${i + 1}`)}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              {config.mode === 'button' && (
                                <div className={`w-3 h-3 rounded-full ${{
                                  Primary: 'bg-[#5865f2]',
                                  Secondary: 'bg-[#4e5058]',
                                  Success: 'bg-[#248046]',
                                  Danger: 'bg-[#da373c]'
                                }[opt.buttonStyle || 'Primary']}`} />
                              )}
                              {opt.modal?.enabled && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold" style={{ background: isDark ? "rgba(88,101,242,0.2)" : "rgba(88,101,242,0.1)", color: "#5865f2" }}>
                                  {opt.modal.questions?.length || 0} {isAr ? "أسئلة" : "Q"}
                                </span>
                              )}
                              <ChevronRight className={`w-4 h-4 transition-transform ${expandedOption === i ? "rotate-90" : ""}`} style={subColor} />
                            </div>
                          </div>

                          {/* Option Body */}
                          {expandedOption === i && (
                            <div className="p-4 space-y-4" style={{ borderTop: `1px solid ${colors.border}` }}>
                              <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                  <Label className="text-[10px]" style={subColor}>{isAr ? "اسم الزر/القائمة" : "Label"}</Label>
                                  <Input value={opt.label} onChange={(e) => updateOption(i, 'label', e.target.value)} className={inputClass} />
                                </div>
                                <div className="space-y-1.5">
                                  <Label className="text-[10px]" style={subColor}>{isAr ? "رتبة الدعم" : "Support Role"}</Label>
                                  <Select value={opt.role || ""} onValueChange={(v) => updateOption(i, 'role', v)}>
                                    <SelectTrigger className={`h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`}>
                                      <SelectValue placeholder={isAr ? "اختر" : "Select"} />
                                    </SelectTrigger>
                                    <SelectContent style={{ background: colors.card, border: `1px solid ${colors.border}`, color: colors.text }}>
                                      {roles.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                                    </SelectContent>
                                  </Select>
                                </div>
                              </div>

                              {/* اسم قناة التذكرة */}
                              <div className="space-y-1.5">
                                <Label className="text-[10px]" style={subColor}>{isAr ? "اسم قناة التذكرة" : "Ticket Channel Name"}</Label>
                                <Input
                                  value={opt.nameFormat || "ticket-{user}"}
                                  onChange={(e) => updateOption(i, 'nameFormat', e.target.value)}
                                  placeholder="ticket-{user}"
                                  className={inputClass}
                                />
                                <p className="text-[10px]" style={subColor}>{isAr ? "متغيرات: {user} {username} {label}" : "Variables: {user} {username} {label}"}</p>
                              </div>

                              {/* وصف في القائمة المنسدلة */}
                              {config.mode === 'select' && (
                                <div className="space-y-1.5">
                                  <Label className="text-[10px]" style={subColor}>{isAr ? "الوصف (القائمة)" : "Description (select menu)"}</Label>
                                  <Input
                                    value={opt.description || ""}
                                    onChange={(e) => updateOption(i, 'description', e.target.value)}
                                    placeholder={isAr ? "وصف يظهر في القائمة..." : "Description shown in menu..."}
                                    maxLength={100}
                                    className={inputClass}
                                  />
                                </div>
                              )}

                              {/* Button Style per option — only in button mode */}
                              {config.mode === 'button' && (
                                <div className="space-y-1.5">
                                  <Label className="text-[10px]" style={subColor}>{isAr ? "لون الزر" : "Button Color"}</Label>
                                  <div className="grid grid-cols-4 gap-2">
                                    {[
                                      { id: 'Primary',   color: 'bg-[#5865f2]', hex: '#5865f2' },
                                      { id: 'Secondary', color: 'bg-[#4e5058]', hex: '#4e5058' },
                                      { id: 'Success',   color: 'bg-[#248046]', hex: '#248046' },
                                      { id: 'Danger',    color: 'bg-[#da373c]', hex: '#da373c' },
                                    ].map(s => {
                                      const current = opt.buttonStyle || 'Primary';
                                      return (
                                        <button key={s.id} onClick={() => updateOption(i, 'buttonStyle', s.id)}
                                          className="h-9 rounded-xl text-[10px] font-bold transition-all"
                                          style={current === s.id
                                            ? { border: `2px solid ${s.hex}`, background: s.hex + '22', color: colors.text }
                                            : { border: `1px solid ${colors.border}`, background: isDark ? "rgba(0,0,0,0.2)" : "transparent", color: colors.sub }
                                          }>
                                          <div className="flex items-center justify-center gap-1.5">
                                            <div className={`w-2 h-2 rounded-full ${s.color}`} />
                                            {s.id}
                                          </div>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              <div className="space-y-1.5">
                                <Label className="text-[10px]" style={subColor}>{isAr ? "الفئة (Category)" : "Category"}</Label>
                                <Select value={opt.category || ""} onValueChange={(v) => updateOption(i, 'category', v)}>
                                  <SelectTrigger className={`h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`}>
                                    <SelectValue placeholder={isAr ? "اختر فئة" : "Select category"} />
                                  </SelectTrigger>
                                  <SelectContent style={{ background: colors.card, border: `1px solid ${colors.border}`, color: colors.text }}>
                                    {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                                  </SelectContent>
                                </Select>
                              </div>

                              {/* Emoji */}
                              <div className="space-y-1.5">
                                <Label className="text-[10px]" style={subColor}>{isAr ? "الإيموجي" : "Emoji"}</Label>
                                <button type="button" onClick={() => setOpenEmojiPicker(openEmojiPicker === i ? null : i)}
                                  className="w-full h-10 rounded-xl flex items-center justify-between px-3 transition-all"
                                  style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#f9f9f9", border: `1px solid ${colors.border}` }}>
                                  <ChevronRight className={`w-3 h-3 transition-transform ${openEmojiPicker === i ? 'rotate-90' : ''}`} style={subColor} />
                                  {opt.emoji && opt.emoji.includes(":") ? (
                                    <img src={`https://cdn.discordapp.com/emojis/${opt.emoji.split(":")[2]?.replace(">", "")}.${opt.emoji.startsWith("<a:") ? "gif" : "png"}?size=32`} className="w-5 h-5" alt="emoji" />
                                  ) : (
                                    <span className="text-lg">{opt.emoji || "🎫"}</span>
                                  )}
                                </button>
                              </div>

                              {/* ── Modal Questions ── */}
                              <div className="space-y-3 pt-2" style={{ borderTop: `1px solid ${colors.border}` }}>
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <Switch
                                      checked={opt.modal?.enabled || false}
                                      onCheckedChange={(c) => {
                                        const o = [...config.options];
                                        if (!o[i].modal) o[i].modal = { enabled: false, questions: [] };
                                        o[i].modal.enabled = c;
                                        setConfig({ ...config, options: o });
                                      }}
                                    />
                                  </div>
                                  <div className={`flex items-center gap-2 ${isAr ? "" : "flex-row-reverse"}`}>
                                    <div className={isAr ? "text-right" : "text-left"}>
                                      <p className="font-medium text-sm">{isAr ? "مودال الأسئلة" : "Questions Modal"}</p>
                                      <p className="text-[10px]" style={subColor}>{isAr ? "يظهر عند فتح التذكرة (أقصى 3 أسئلة)" : "Shown when opening ticket (max 3)"}</p>
                                    </div>
                                    <MessageSquare className="w-4 h-4" style={subColor} />
                                  </div>
                                </div>

                                {opt.modal?.enabled && (
                                  <div className="space-y-2">
                                    {(opt.modal.questions || []).map((q: any, qi: number) => (
                                      <div key={qi} className="p-3 rounded-xl space-y-2" style={{ background: isDark ? "rgba(0,0,0,0.15)" : "rgba(0,0,0,0.03)", border: `1px solid ${colors.border}` }}>
                                        <div className="flex items-center justify-between">
                                          <Button variant="ghost" size="icon" className="text-red-500/50 hover:text-red-500 h-6 w-6" onClick={() => removeQuestion(i, qi)}>
                                            <Trash2 className="w-3 h-3" />
                                          </Button>
                                          <span className="text-[10px] font-bold" style={subColor}>{isAr ? `سؤال ${qi + 1}` : `Question ${qi + 1}`}</span>
                                        </div>
                                        <Input
                                          placeholder={isAr ? "نص السؤال..." : "Question label..."}
                                          value={q.label || ""}
                                          onChange={(e) => updateQuestion(i, qi, 'label', e.target.value)}
                                          className={inputClass}
                                        />
                                        <Input
                                          placeholder={isAr ? "placeholder (اختياري)" : "Placeholder (optional)"}
                                          value={q.placeholder || ""}
                                          onChange={(e) => updateQuestion(i, qi, 'placeholder', e.target.value)}
                                          className={inputClass}
                                        />
                                        <div className="flex items-center justify-between">
                                          <div className="flex items-center gap-2">
                                            <Switch
                                              checked={q.long || false}
                                              onCheckedChange={(c) => updateQuestion(i, qi, 'long', c)}
                                            />
                                            <span className="text-[10px]" style={subColor}>{isAr ? "إجابة طويلة" : "Long answer"}</span>
                                          </div>
                                          <div className="flex items-center gap-2">
                                            <Switch
                                              checked={q.required !== false}
                                              onCheckedChange={(c) => updateQuestion(i, qi, 'required', c)}
                                            />
                                            <span className="text-[10px]" style={subColor}>{isAr ? "إلزامي" : "Required"}</span>
                                          </div>
                                        </div>
                                      </div>
                                    ))}
                                    {(!opt.modal.questions || opt.modal.questions.length < 3) && (
                                      <button onClick={() => addQuestion(i)}
                                        className="w-full h-9 rounded-xl flex items-center justify-center gap-1.5 text-xs transition-all"
                                        style={{ border: `1px dashed ${colors.border}`, color: colors.sub }}>
                                        <Plus className="w-3 h-3" />
                                        {isAr ? "إضافة سؤال" : "Add Question"}
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>

                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* ── Global Welcome Embed ── */}
                  <div className="rounded-2xl overflow-hidden" style={cardStyle}>
                    <div className="flex items-center justify-between p-5 cursor-pointer" onClick={() => setShowGlobalWelcome(!showGlobalWelcome)}>
                      <ChevronRight className={`w-4 h-4 transition-transform ${showGlobalWelcome ? "rotate-90" : ""}`} style={subColor} />
                      <div className={`flex items-center gap-3 ${isAr ? "" : "flex-row-reverse"}`}>
                        <div className={isAr ? "text-right" : "text-left"}>
                          <p className="font-medium text-sm">{isAr ? "رسالة الترحيب (Container V2)" : "Welcome Container V2 (Global)"}</p>
                          <p className="text-[10px]" style={subColor}>{isAr ? "تصميم واحد يُرسل لجميع الخيارات عند فتح التذكرة" : "One design sent for all options when ticket opens"}</p>
                        </div>
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)" }}>
                          <Sparkles className="w-4 h-4" style={subColor} />
                        </div>
                      </div>
                    </div>

                    {showGlobalWelcome && (
                      <div className="px-5 pb-5 space-y-4" style={{ borderTop: `1px solid ${colors.border}` }}>
                        <div className="h-3" />
                        {/* Title + Color */}
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <Label className="text-[10px]" style={subColor}>{isAr ? "العنوان" : "Title"}</Label>
                            <Input
                              value={config.welcomeEmbed?.title || ""}
                              onChange={(e) => setConfig({ ...config, welcomeEmbed: { ...(config.welcomeEmbed || {}), title: e.target.value } })}
                              placeholder="🎫 تذكرة جديدة"
                              className={inputClass}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-[10px]" style={subColor}>{isAr ? "اللون" : "Color"}</Label>
                            <div className="flex gap-2">
                              <input type="color"
                                value={config.welcomeEmbed?.color || "#5865f2"}
                                onChange={(e) => setConfig({ ...config, welcomeEmbed: { ...(config.welcomeEmbed || {}), color: e.target.value } })}
                                className="h-10 w-10 p-1 rounded-lg cursor-pointer"
                                style={{ border: `1px solid ${colors.border}` }}
                              />
                              <Input
                                value={config.welcomeEmbed?.color || "#5865f2"}
                                onChange={(e) => setConfig({ ...config, welcomeEmbed: { ...(config.welcomeEmbed || {}), color: e.target.value } })}
                                className={inputClass + " flex-1"}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Description */}
                        <div className="space-y-1.5">
                          <Label className="text-[10px]" style={subColor}>{isAr ? "النص (متغيرات: {user} {username} {label})" : "Text (vars: {user} {username} {label})"}</Label>
                          <textarea
                            value={config.welcomeEmbed?.description || ""}
                            onChange={(e) => setConfig({ ...config, welcomeEmbed: { ...(config.welcomeEmbed || {}), description: e.target.value } })}
                            placeholder={isAr ? "مرحباً بك {user} في تذكرتك..." : "Welcome {user} to your ticket..."}
                            className="w-full min-h-[70px] rounded-xl p-3 text-xs focus:outline-none resize-none"
                            style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#f9f9f9", border: `1px solid ${colors.border}`, color: colors.text }}
                          />
                        </div>

                        {/* Thumbnail + Image */}
                        {[
                          { labelAr: "صورة مصغرة (Thumbnail)", labelEn: "Thumbnail", field: "thumbnail" },
                          { labelAr: "صورة كبيرة (Image)",     labelEn: "Image",     field: "image" },
                        ].map(img => (
                          <div key={img.field} className="space-y-1.5">
                            <Label className="text-[10px]" style={subColor}>{isAr ? img.labelAr : img.labelEn}</Label>
                            <div className="flex gap-2">
                              <Input
                                value={config.welcomeEmbed?.[img.field] || ""}
                                onChange={(e) => setConfig({ ...config, welcomeEmbed: { ...(config.welcomeEmbed || {}), [img.field]: e.target.value } })}
                                placeholder="https://..."
                                className={inputClass + " flex-1 h-9"}
                              />
                              <div className="relative shrink-0">
                                <input type="file" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    try {
                                      const url = await uploadFile(file);
                                      setConfig({ ...config, welcomeEmbed: { ...(config.welcomeEmbed || {}), [img.field]: url } });
                                      toast({ title: "Uploaded" });
                                    } catch { toast({ variant: "destructive", title: "Error" }); }
                                  }
                                }} />
                                <Button variant="outline" size="icon" className="h-9 w-9" style={{ borderColor: colors.border }}><ImagePlus className="w-3 h-3" /></Button>
                              </div>
                            </div>
                          </div>
                        ))}

                        {/* Footer text + footer image */}
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <Label className="text-[10px]" style={subColor}>{isAr ? "نص الفوتر" : "Footer Text"}</Label>
                            <Input
                              value={config.welcomeEmbed?.footer || ""}
                              onChange={(e) => setConfig({ ...config, welcomeEmbed: { ...(config.welcomeEmbed || {}), footer: e.target.value } })}
                              placeholder={isAr ? "نص الفوتر..." : "Footer text..."}
                              className={inputClass}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-[10px]" style={subColor}>{isAr ? "صورة الفوتر" : "Footer Image"}</Label>
                            <div className="flex gap-2">
                              <Input
                                value={config.welcomeEmbed?.footerIconUrl || ""}
                                onChange={(e) => setConfig({ ...config, welcomeEmbed: { ...(config.welcomeEmbed || {}), footerIconUrl: e.target.value } })}
                                placeholder="https://..."
                                className={inputClass + " flex-1 h-9"}
                              />
                              <div className="relative shrink-0">
                                <input type="file" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    try {
                                      const url = await uploadFile(file);
                                      setConfig({ ...config, welcomeEmbed: { ...(config.welcomeEmbed || {}), footerIconUrl: url } });
                                      toast({ title: "Uploaded" });
                                    } catch { toast({ variant: "destructive", title: "Error" }); }
                                  }
                                }} />
                                <Button variant="outline" size="icon" className="h-9 w-9" style={{ borderColor: colors.border }}><ImagePlus className="w-3 h-3" /></Button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* ── Ticket Buttons ── */}
                  <div className="rounded-2xl overflow-hidden" style={cardStyle}>
                    <div className="flex items-center justify-between p-5 cursor-pointer" onClick={() => setShowTicketButtons(!showTicketButtons)}>
                      <ChevronRight className={`w-4 h-4 transition-transform ${showTicketButtons ? "rotate-90" : ""}`} style={subColor} />
                      <div className={`flex items-center gap-3 ${isAr ? "" : "flex-row-reverse"}`}>
                        <div className={isAr ? "text-right" : "text-left"}>
                          <p className="font-medium text-sm">{isAr ? "أزرار التذكرة" : "Ticket Buttons"}</p>
                          <p className="text-[10px]" style={subColor}>{isAr ? "تخصيص أزرار الاستلام والإلغاء والإغلاق داخل التذكرة" : "Customize claim, unclaim & close buttons"}</p>
                        </div>
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)" }}>
                          <SlidersHorizontal className="w-4 h-4" style={subColor} />
                        </div>
                      </div>
                    </div>

                    {showTicketButtons && (
                      <div className="px-5 pb-5 space-y-4" style={{ borderTop: `1px solid ${colors.border}` }}>
                        <div className="h-3" />
                        {([
                          { key: "claim",   labelAr: "زر الاستلام",        labelEn: "Claim Button" },
                          { key: "unclaim", labelAr: "زر إلغاء الاستلام",  labelEn: "Unclaim Button" },
                          { key: "close",   labelAr: "زر الإغلاق",         labelEn: "Close Button" },
                        ] as { key: string; labelAr: string; labelEn: string }[]).map(btn => {
                          const btnCfg = config.ticketButtons?.[btn.key] || {};
                          const updateBtn = (field: string, val: string) => setConfig({
                            ...config,
                            ticketButtons: { ...(config.ticketButtons || {}), [btn.key]: { ...btnCfg, [field]: val } }
                          });
                          const colorMap: Record<string, { color: string; hex: string }> = {
                            Primary:   { color: "bg-[#5865f2]", hex: "#5865f2" },
                            Secondary: { color: "bg-[#4e5058]", hex: "#4e5058" },
                            Success:   { color: "bg-[#248046]", hex: "#248046" },
                            Danger:    { color: "bg-[#da373c]", hex: "#da373c" },
                          };
                          return (
                            <div key={btn.key} className="p-4 rounded-xl space-y-3" style={{ background: isDark ? "rgba(0,0,0,0.15)" : "rgba(0,0,0,0.03)", border: `1px solid ${colors.border}` }}>
                              <p className="text-[10px] font-bold" style={subColor}>{isAr ? btn.labelAr : btn.labelEn}</p>
                              <div className="grid grid-cols-2 gap-3">
                                {/* Label */}
                                <div className="space-y-1.5">
                                  <Label className="text-[10px]" style={subColor}>{isAr ? "الاسم" : "Label"}</Label>
                                  <Input value={btnCfg.label || ""} onChange={(e) => updateBtn('label', e.target.value)} className={inputClass} />
                                </div>
                                {/* Emoji */}
                                <div className="space-y-1.5">
                                  <Label className="text-[10px]" style={subColor}>{isAr ? "الإيموجي" : "Emoji"}</Label>
                                  <button
                                    type="button"
                                    onClick={() => setButtonEmojiPicker(buttonEmojiPicker === btn.key ? null : btn.key)}
                                    className="w-full h-10 rounded-xl flex items-center justify-between px-3 transition-all"
                                    style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#f9f9f9", border: `1px solid ${buttonEmojiPicker === btn.key ? colors.text : colors.border}` }}>
                                    <ChevronRight className="w-3 h-3" style={subColor} />
                                    <span className="text-lg">{btnCfg.emoji || "➕"}</span>
                                  </button>
                                </div>
                              </div>
                              {/* Style */}
                              <div className="space-y-1.5">
                                <Label className="text-[10px]" style={subColor}>{isAr ? "اللون" : "Color"}</Label>
                                <div className="grid grid-cols-4 gap-2">
                                  {Object.entries(colorMap).map(([styleId, s]) => (
                                    <button key={styleId} onClick={() => updateBtn('style', styleId)}
                                      className="h-8 rounded-xl text-[10px] font-bold transition-all"
                                      style={(btnCfg.style || 'Primary') === styleId
                                        ? { border: `2px solid ${s.hex}`, background: s.hex + '22', color: colors.text }
                                        : { border: `1px solid ${colors.border}`, background: isDark ? "rgba(0,0,0,0.2)" : "transparent", color: colors.sub }}>
                                      <div className="flex items-center justify-center gap-1">
                                        <div className={`w-2 h-2 rounded-full ${s.color}`} />
                                        <span>{styleId}</span>
                                      </div>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Button Emoji Picker */}
                  {buttonEmojiPicker !== null && (
                    <div style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}
                      onClick={() => setButtonEmojiPicker(null)}>
                      <div style={{ width: "100%", maxWidth: "352px", borderRadius: "16px", overflow: "hidden" }} onClick={(e) => e.stopPropagation()}>
                        <Picker
                          data={data}
                          custom={customEmojis}
                          onEmojiSelect={(emoji: any) => {
                            const emojiStr = emoji.src
                              ? `<${serverEmojis.find((e: any) => e.id === emoji.id)?.animated ? "a" : ""}:${emoji.name}:${emoji.id}>`
                              : emoji.native;
                            const key = buttonEmojiPicker!;
                            const btnCfg = config.ticketButtons?.[key] || {};
                            setConfig({ ...config, ticketButtons: { ...(config.ticketButtons || {}), [key]: { ...btnCfg, emoji: emojiStr } } });
                            setButtonEmojiPicker(null);
                          }}
                          theme={isDark ? "dark" : "light"}
                          perLine={8}
                        />
                      </div>
                    </div>
                  )}

                  {/* Emoji Picker Modal */}
                  {openEmojiPicker !== null && (
                    <div style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}
                      onClick={() => setOpenEmojiPicker(null)}>
                      <div style={{ width: "100%", maxWidth: "352px", borderRadius: "16px", overflow: "hidden" }} onClick={(e) => e.stopPropagation()}>
                        <Picker
                          data={data}
                          custom={customEmojis}
                          categories={serverEmojis.length > 0 ? ["server", "frequent", "people", "nature", "foods", "activity", "places", "objects", "symbols", "flags"] : undefined}
                          onEmojiSelect={(emoji: any) => {
                            const o = [...config.options];
                            o[openEmojiPicker].emoji = resolveEmoji(emoji);
                            setConfig({ ...config, options: o });
                            setOpenEmojiPicker(null);
                          }}
                          theme={isDark ? "dark" : "light"}
                          perLine={8}
                        />
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* ── STEP 3: Permissions ── */}
              {step === 3 && (
                <div className="space-y-4">
                  {/* Claim Roles */}
                  <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
                    <div className={`flex items-center gap-3 ${isAr ? "flex-row-reverse" : ""}`}>
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)" }}>
                        <Lock className="w-4 h-4" style={subColor} />
                      </div>
                      <div className={isAr ? "text-right" : "text-left"}>
                        <h3 className="font-medium text-sm">{isAr ? "رتب الاستلام" : "Claim Roles"}</h3>
                        <p className="text-xs" style={subColor}>{isAr ? "فقط هذه الرتب تقدر تستلم التذكرة" : "Only these roles can claim tickets"}</p>
                      </div>
                    </div>
                    <Select onValueChange={(v) => {
                      if (!config.claimRoles?.includes(v)) {
                        setConfig({ ...config, claimRoles: [...(config.claimRoles || []), v] });
                      }
                    }}>
                      <SelectTrigger className={`h-11 rounded-xl text-sm ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`}>
                        <SelectValue placeholder={isAr ? "أضف رتبة..." : "Add a role..."} />
                      </SelectTrigger>
                      <SelectContent style={{ background: colors.card, border: `1px solid ${colors.border}`, color: colors.text }}>
                        {roles.filter(r => !config.claimRoles?.includes(r.id)).map(r => (
                          <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {(config.claimRoles || []).length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {config.claimRoles.map((roleId: string) => {
                          const role = roles.find(r => r.id === roleId);
                          return (
                            <div key={roleId} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium" style={{ background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)", color: colors.text }}>
                              <Shield className="w-3 h-3" />
                              {role?.name || roleId}
                              <button onClick={() => setConfig({ ...config, claimRoles: config.claimRoles.filter((r: string) => r !== roleId) })} className="text-red-400 hover:text-red-500 ml-1">×</button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {(config.claimRoles || []).length === 0 && (
                      <p className="text-xs" style={subColor}>{isAr ? "إذا لم تحدد رتبة، يحق للجميع ذوي صلاحية الـ Admin الاستلام." : "If empty, only Admins can claim."}</p>
                    )}
                  </div>

                  {/* Admin Mention Roles */}
                  <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
                    <div className={`flex items-center gap-3 ${isAr ? "flex-row-reverse" : ""}`}>
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)" }}>
                        <Radio className="w-4 h-4" style={subColor} />
                      </div>
                      <div className={isAr ? "text-right" : "text-left"}>
                        <h3 className="font-medium text-sm">{isAr ? "تنبيه الإدارة عند الفتح" : "Notify Roles on Open"}</h3>
                        <p className="text-xs" style={subColor}>{isAr ? "ينشن هذه الرتب عند فتح تذكرة" : "Mentions these roles when a ticket is opened"}</p>
                      </div>
                    </div>
                    <Select onValueChange={(v) => {
                      const cur = config.mentionRoles || [];
                      if (!cur.includes(v)) setConfig({ ...config, mentionRoles: [...cur, v] });
                    }}>
                      <SelectTrigger className={`h-11 rounded-xl text-sm ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`}>
                        <SelectValue placeholder={isAr ? "أضف رتبة..." : "Add a role..."} />
                      </SelectTrigger>
                      <SelectContent style={{ background: colors.card, border: `1px solid ${colors.border}`, color: colors.text }}>
                        {roles.filter(r => !(config.mentionRoles || []).includes(r.id)).map(r => (
                          <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {(config.mentionRoles || []).length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {config.mentionRoles.map((roleId: string) => {
                          const role = roles.find(r => r.id === roleId);
                          return (
                            <div key={roleId} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium" style={{ background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)", color: colors.text }}>
                              <Radio className="w-3 h-3" />
                              {role?.name || roleId}
                              <button onClick={() => setConfig({ ...config, mentionRoles: config.mentionRoles.filter((r: string) => r !== roleId) })} className="text-red-400 hover:text-red-500 ml-1">×</button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ── STEP 4: Points System ── */}
              {step === 4 && (
                <div className="space-y-4">
                  <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
                    <div className="flex items-center justify-between">
                      <Switch
                        checked={config.pointsSystem?.enabled || false}
                        onCheckedChange={(c) => setConfig({ ...config, pointsSystem: { ...(config.pointsSystem || {}), enabled: c } })}
                      />
                      <div className={`flex items-center gap-3 ${isAr ? "" : "flex-row-reverse"}`}>
                        <div className={isAr ? "text-right" : "text-left"}>
                          <h3 className="font-medium text-sm">{isAr ? "نظام النقاط" : "Points System"}</h3>
                          <p className="text-xs" style={subColor}>{isAr ? "احسب نقاط فريق الدعم تلقائياً" : "Track support staff points automatically"}</p>
                        </div>
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)" }}>
                          <Trophy className="w-4 h-4" style={subColor} />
                        </div>
                      </div>
                    </div>

                    {config.pointsSystem?.enabled && (
                      <>
                        <div className="space-y-2" style={{ borderTop: `1px solid ${colors.border}`, paddingTop: "12px" }}>
                          <Label className="text-[10px]" style={subColor}>{isAr ? "نقاط لكل استلام" : "Points per claim"}</Label>
                          <Input
                            type="number"
                            min={1}
                            max={100}
                            value={config.pointsSystem?.claimPoints || 1}
                            onChange={(e) => setConfig({ ...config, pointsSystem: { ...(config.pointsSystem || {}), claimPoints: parseInt(e.target.value) || 1 } })}
                            className={`${inputClass} h-11`}
                          />
                          <p className="text-[10px]" style={subColor}>{isAr ? "عند إلغاء الاستلام تُخصم نفس النقاط" : "Points are deducted when unclaiming"}</p>
                        </div>

                        {/* Rewards */}
                        <div className="space-y-3" style={{ borderTop: `1px solid ${colors.border}`, paddingTop: "12px" }}>
                          <div className="flex items-center justify-between">
                            <Button size="sm" onClick={addReward}
                              className="text-xs rounded-xl gap-1.5"
                              style={{ background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.06)", color: colors.text }}>
                              <Plus className="w-3 h-3" />
                              {isAr ? "إضافة مكافأة" : "Add Reward"}
                            </Button>
                            <div className={`flex items-center gap-2 ${isAr ? "" : "flex-row-reverse"}`}>
                              <div className={isAr ? "text-right" : "text-left"}>
                                <p className="font-medium text-sm">{isAr ? "مكافآت الترقية" : "Rank Rewards"}</p>
                                <p className="text-[10px]" style={subColor}>{isAr ? "رتبة تُعطى عند وصول لعدد نقاط" : "Role given at point threshold"}</p>
                              </div>
                              <Award className="w-4 h-4" style={subColor} />
                            </div>
                          </div>

                          {(config.pointsSystem?.rewards || []).length === 0 && (
                            <p className="text-center text-xs py-4" style={subColor}>{isAr ? "لا توجد مكافآت. اضغط إضافة." : "No rewards yet."}</p>
                          )}

                          {(config.pointsSystem?.rewards || []).map((reward: any, ri: number) => (
                            <div key={ri} className="p-4 rounded-xl space-y-3" style={{ background: isDark ? "rgba(0,0,0,0.15)" : "rgba(0,0,0,0.03)", border: `1px solid ${colors.border}` }}>
                              <div className="flex items-center justify-between">
                                <Button variant="ghost" size="icon" className="text-red-500/50 hover:text-red-500 h-7 w-7" onClick={() => removeReward(ri)}>
                                  <Trash2 className="w-3 h-3" />
                                </Button>
                                <span className="text-[10px] font-bold" style={subColor}>{isAr ? `مكافأة ${ri + 1}` : `Reward ${ri + 1}`}</span>
                              </div>
                              <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                  <Label className="text-[10px]" style={subColor}>{isAr ? "عدد النقاط" : "Points Threshold"}</Label>
                                  <Input
                                    type="number"
                                    min={1}
                                    value={reward.points || 10}
                                    onChange={(e) => updateReward(ri, 'points', parseInt(e.target.value) || 10)}
                                    className={inputClass}
                                  />
                                </div>
                                <div className="space-y-1.5">
                                  <Label className="text-[10px]" style={subColor}>{isAr ? "الرتبة المعطاة" : "Role to Give"}</Label>
                                  <Select value={reward.roleId || ""} onValueChange={(v) => updateReward(ri, 'roleId', v)}>
                                    <SelectTrigger className={`h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`}>
                                      <SelectValue placeholder={isAr ? "اختر رتبة" : "Select role"} />
                                    </SelectTrigger>
                                    <SelectContent style={{ background: colors.card, border: `1px solid ${colors.border}`, color: colors.text }}>
                                      {roles.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                                    </SelectContent>
                                  </Select>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* ── STEP 5: Features ── */}
              {step === 5 && (
                <div className="space-y-3">
                  {[
                    { id: 'transcript', icon: <MessageSquare className="w-4 h-4" />, title: isAr ? 'السجلات' : 'Transcripts', desc: isAr ? 'حفظ سجل المحادثات عند الإغلاق' : 'Save message logs on close' },
                    { id: 'member_manage', icon: <Shield className="w-4 h-4" />, title: isAr ? 'إدارة الأعضاء' : 'Member Controls', desc: isAr ? 'إضافة/إزالة مستخدمين من التذكرة' : 'Add/remove users from ticket' },
                    { id: 'mention_admin', icon: <Radio className="w-4 h-4" />, title: isAr ? 'تنبيه الإدارة' : 'Admin Alerts', desc: isAr ? 'إشعار الطاقم عند فتح تذكرة' : 'Notify staff on ticket open' },
                    { id: 'auto_close', icon: <Lock className="w-4 h-4" />, title: isAr ? 'إغلاق تلقائي' : 'Auto Close', desc: isAr ? 'إغلاق التذاكر الخاملة تلقائياً' : 'Auto close idle tickets' },
                  ].map(f => (
                    <div key={f.id} className="flex items-center justify-between p-5 rounded-2xl transition-all" style={cardStyle}>
                      <Switch
                        checked={config.features?.includes(f.id)}
                        onCheckedChange={(c) => setConfig({ ...config, features: c ? [...(config.features || []), f.id] : (config.features || []).filter((x: string) => x !== f.id) })}
                      />
                      <div className={`flex items-center gap-3 ${isAr ? "" : "flex-row-reverse"}`}>
                        <div className={isAr ? "text-right" : "text-left"}>
                          <h4 className="font-medium text-sm">{f.title}</h4>
                          <p className="text-xs" style={subColor}>{f.desc}</p>
                        </div>
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)" }}>
                          <span style={subColor}>{f.icon}</span>
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* ── Features Select Menu ── */}
                  <div className="rounded-2xl overflow-hidden" style={cardStyle}>
                    <div className="flex items-center justify-between p-5 cursor-pointer" onClick={() => setShowFeaturesMenu(!showFeaturesMenu)}>
                      <ChevronRight className={`w-4 h-4 transition-transform ${showFeaturesMenu ? "rotate-90" : ""}`} style={subColor} />
                      <div className={`flex items-center gap-3 ${isAr ? "" : "flex-row-reverse"}`}>
                        <div className={isAr ? "text-right" : "text-left"}>
                          <p className="font-medium text-sm">{isAr ? "قائمة الميزات" : "Features Menu"}</p>
                          <p className="text-[10px]" style={subColor}>{isAr ? "تخصيص اسم وخيارات قائمة الميزات داخل التذكرة" : "Customize the features select menu inside ticket"}</p>
                        </div>
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)" }}>
                          <List className="w-4 h-4" style={subColor} />
                        </div>
                      </div>
                    </div>

                    {showFeaturesMenu && (
                      <div className="px-5 pb-5 space-y-4" style={{ borderTop: `1px solid ${colors.border}` }}>
                        <div className="h-3" />
                        {/* Placeholder */}
                        <div className="space-y-1.5">
                          <Label className="text-[10px]" style={subColor}>{isAr ? "اسم القائمة (Placeholder)" : "Menu Name (Placeholder)"}</Label>
                          <Input
                            value={config.featuresMenu?.placeholder || ""}
                            onChange={(e) => setConfig({ ...config, featuresMenu: { ...(config.featuresMenu || {}), placeholder: e.target.value } })}
                            placeholder="⚙️ Features"
                            className={inputClass}
                          />
                        </div>
                        {/* Options */}
                        <div className="space-y-3">
                          <Label className="text-[10px]" style={subColor}>{isAr ? "خيارات القائمة" : "Menu Options"}</Label>
                          {(() => {
                            const defaultOpts = [
                              { label: "إضافة عضو",       value: "add_member",    emoji: "👤" },
                              { label: "إزالة عضو",       value: "remove_member", emoji: "❌" },
                              { label: "إغلاق التذكرة",   value: "close_ticket",  emoji: "🔒" },
                              { label: "ترانسكريبت",      value: "transcript",    emoji: "📄" },
                              { label: "نداء عضو (Come)", value: "come",          emoji: "📣" },
                            ];
                            const opts: any[] = config.featuresMenu?.options?.length > 0
                              ? config.featuresMenu.options
                              : defaultOpts;
                            return opts.map((fOpt: any, fi: number) => {
                            const updateFOpt = (field: string, val: string) => {
                              const currentOpts = config.featuresMenu?.options?.length > 0
                                ? [...config.featuresMenu.options]
                                : [...defaultOpts];
                              currentOpts[fi] = { ...currentOpts[fi], [field]: val };
                              setConfig({ ...config, featuresMenu: { ...(config.featuresMenu || {}), options: currentOpts } });
                            };
                            return (
                              <div key={fi} className="p-3 rounded-xl space-y-2" style={{ background: isDark ? "rgba(0,0,0,0.15)" : "rgba(0,0,0,0.03)", border: `1px solid ${colors.border}` }}>
                                <p className="text-[10px] font-semibold" style={subColor}>{fOpt.value}</p>
                                <div className="flex items-center gap-2">
                                  {/* Emoji button */}
                                  <button
                                    type="button"
                                    onClick={() => setFeatureEmojiPicker(featureEmojiPicker === fi ? null : fi)}
                                    className="h-9 w-9 shrink-0 rounded-lg flex items-center justify-center text-lg transition-all"
                                    style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#f9f9f9", border: `1px solid ${featureEmojiPicker === fi ? colors.text : colors.border}` }}>
                                    {fOpt.emoji || "➕"}
                                  </button>
                                  {/* Label input */}
                                  <Input
                                    value={fOpt.label || ""}
                                    onChange={(e) => updateFOpt('label', e.target.value)}
                                    className={inputClass + " flex-1"}
                                    placeholder={isAr ? "اسم الخيار..." : "Option label..."}
                                  />
                                </div>
                                {/* Description (optional) */}
                                <Input
                                  value={fOpt.description || ""}
                                  onChange={(e) => updateFOpt('description', e.target.value)}
                                  className={inputClass}
                                  placeholder={isAr ? "وصف اختياري..." : "Description (optional)..."}
                                  maxLength={100}
                                />
                              </div>
                            );
                          });
                          })()}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Feature Emoji Picker */}
                  {featureEmojiPicker !== null && (
                    <div style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}
                      onClick={() => setFeatureEmojiPicker(null)}>
                      <div style={{ width: "100%", maxWidth: "352px", borderRadius: "16px", overflow: "hidden" }} onClick={(e) => e.stopPropagation()}>
                        <Picker
                          data={data}
                          custom={customEmojis}
                          onEmojiSelect={(emoji: any) => {
                            const emojiStr = emoji.src
                              ? `<${serverEmojis.find((e: any) => e.id === emoji.id)?.animated ? "a" : ""}:${emoji.name}:${emoji.id}>`
                              : emoji.native;
                            const idx = featureEmojiPicker!;
                            const opts = [...(config.featuresMenu?.options || [])];
                            opts[idx] = { ...opts[idx], emoji: emojiStr };
                            setConfig({ ...config, featuresMenu: { ...(config.featuresMenu || {}), options: opts } });
                            setFeatureEmojiPicker(null);
                          }}
                          theme={isDark ? "dark" : "light"}
                          perLine={8}
                        />
                      </div>
                    </div>
                  )}

                  {/* Feedback Channel */}
                  <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
                    <div className={`flex items-center gap-3 ${isAr ? "flex-row-reverse" : ""}`}>
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)" }}>
                        <Star className="w-4 h-4" style={subColor} />
                      </div>
                      <div className={isAr ? "text-right" : "text-left"}>
                        <h3 className="font-medium text-sm">{isAr ? "قناة الفيدباك" : "Feedback Channel"}</h3>
                        <p className="text-xs" style={subColor}>{isAr ? "ترسل تقييمات الدعم لهذه القناة مع النجوم ومنشن" : "Ratings are sent here with stars & mentions"}</p>
                      </div>
                    </div>
                    <Select value={config.feedbackChannel || ""} onValueChange={(v) => setConfig({ ...config, feedbackChannel: v })}>
                      <SelectTrigger className={`h-11 rounded-xl text-sm ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`}>
                        <SelectValue placeholder={isAr ? "اختر قناة الفيدباك" : "Select feedback channel"} />
                      </SelectTrigger>
                      <SelectContent style={{ background: colors.card, border: `1px solid ${colors.border}`, color: colors.text }}>
                        {channels.map(c => (
                          <SelectItem key={c.id} value={c.id}>
                            <div className="flex items-center gap-2">
                              <Hash className="w-3.5 h-3.5" style={subColor} />
                              {c.name}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {config.feedbackChannel && (
                      <p className="text-xs" style={{ color: "#4ade80" }}>
                        ✓ {isAr ? "سيتم إرسال التقييمات مع زر رابط حساب الإداري ومنشن صاحب التذكرة" : "Ratings will be sent with staff profile link & ticket owner mention"}
                      </p>
                    )}
                  </div>

                  {/* طلب نص فيدباك عند التقييم */}
                  <div className="flex items-center justify-between p-5 rounded-2xl transition-all" style={cardStyle}>
                    <Switch
                      checked={config.requireRatingFeedback || false}
                      onCheckedChange={(c) => setConfig({ ...config, requireRatingFeedback: c })}
                    />
                    <div className={`flex items-center gap-3 ${isAr ? "" : "flex-row-reverse"}`}>
                      <div className={isAr ? "text-right" : "text-left"}>
                        <h4 className="font-medium text-sm">{isAr ? "مودال الفيدباك" : "Feedback Modal"}</h4>
                        <p className="text-xs" style={subColor}>{isAr ? "يفتح نافذة كتابة تعليق بعد اختيار النجوم" : "Opens a text field after selecting stars"}</p>
                      </div>
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)" }}>
                        <MessageSquare className="w-4 h-4" style={subColor} />
                      </div>
                    </div>
                  </div>

                  {/* رياكشن التقييم */}
                  <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
                    <div className={`flex items-center gap-3 ${isAr ? "flex-row-reverse" : ""}`}>
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)" }}>
                        <Star className="w-4 h-4" style={subColor} />
                      </div>
                      <div className={isAr ? "text-right" : "text-left"}>
                        <h3 className="font-medium text-sm">{isAr ? "رياكشن التقييم" : "Rating Reactions"}</h3>
                        <p className="text-xs" style={subColor}>{isAr ? "إيموجي يُضاف كرياكشن على رسالة الفيدباك لكل تقييم" : "Emoji added as reaction on each rating message"}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {[1, 2, 3, 4, 5].map(star => (
                        <div key={star} className="space-y-1">
                          <p className="text-[10px] text-center" style={subColor}>{'⭐'.repeat(star)}</p>
                          <button
                            type="button"
                            onClick={() => setRatingEmojiPicker(ratingEmojiPicker === star ? null : star)}
                            className="w-full h-11 rounded-xl flex items-center justify-center text-xl transition-all"
                            style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#f9f9f9", border: `1px solid ${ratingEmojiPicker === star ? colors.text : colors.border}` }}
                          >
                            {(config.ratingReactions?.[star] || config.ratingReactions?.[String(star)]) || "➕"}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Rating Emoji Picker Overlay */}
                  {ratingEmojiPicker !== null && (
                    <div style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}
                      onClick={() => setRatingEmojiPicker(null)}>
                      <div style={{ width: "100%", maxWidth: "352px", borderRadius: "16px", overflow: "hidden" }} onClick={(e) => e.stopPropagation()}>
                        <Picker
                          data={data}
                          custom={customEmojis}
                          categories={serverEmojis.length > 0 ? ["server", "frequent", "people", "nature", "foods", "activity", "places", "objects", "symbols", "flags"] : undefined}
                          onEmojiSelect={(emoji: any) => {
                            const star = ratingEmojiPicker;
                            const emojiStr = emoji.src ? `<${serverEmojis.find((e: any) => e.id === emoji.id)?.animated ? "a" : ""}:${emoji.name}:${emoji.id}>` : emoji.native;
                            setConfig({
                              ...config,
                              ratingReactions: { ...(config.ratingReactions || {}), [star]: emojiStr }
                            });
                            setRatingEmojiPicker(null);
                          }}
                          theme={isDark ? "dark" : "light"}
                          perLine={8}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ── STEP 6: Destination ── */}
              {step === 6 && (
                <div className="space-y-4">
                <div className="p-6 rounded-2xl space-y-5" style={cardStyle}>
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)" }}>
                      <Zap className="w-5 h-5" style={subColor} />
                    </div>
                    <div className={isAr ? "text-right" : "text-left"}>
                      <h3 className="font-medium text-sm">{isAr ? "قناة الإرسال" : "Target Channel"}</h3>
                      <p className="text-xs" style={subColor}>{isAr ? "القناة التي سترسل إليها اللوحة" : "Channel where the panel will be sent"}</p>
                    </div>
                  </div>
                  <Select value={config.targetChannel} onValueChange={(v) => setConfig({ ...config, targetChannel: v })}>
                    <SelectTrigger className={`h-12 rounded-xl text-sm ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`}>
                      <SelectValue placeholder={isAr ? "اختر قناة" : "Select channel"} />
                    </SelectTrigger>
                    <SelectContent style={{ background: colors.card, border: `1px solid ${colors.border}`, color: colors.text }}>
                      {channels.map(c => (
                        <SelectItem key={c.id} value={c.id}>
                          <div className="flex items-center gap-2">
                            <Hash className="w-3.5 h-3.5" style={subColor} />
                            {c.name}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {/* Summary */}
                  {config.targetChannel && (
                    <div className="p-4 rounded-xl space-y-2" style={{ background: isDark ? "rgba(0,0,0,0.15)" : "rgba(0,0,0,0.03)", border: `1px solid ${colors.border}` }}>
                      <p className="text-xs font-semibold" style={subColor}>{isAr ? "ملخص الإعدادات" : "Settings Summary"}</p>
                      <div className="space-y-1">
                        {[
                          { label: isAr ? "خيارات" : "Options", value: `${config.options.length}` },
                          { label: isAr ? "مودال الأسئلة" : "Modal Questions", value: config.options.filter((o: any) => o.modal?.enabled).length > 0 ? `${config.options.filter((o: any) => o.modal?.enabled).length} ${isAr ? "خيارات" : "options"}` : (isAr ? "معطّل" : "Disabled") },
                          { label: isAr ? "نقاط الدعم" : "Points System", value: config.pointsSystem?.enabled ? `${config.pointsSystem.claimPoints} ${isAr ? "نقطة/استلام" : "pts/claim"}` : (isAr ? "معطّل" : "Disabled") },
                          { label: isAr ? "قناة الفيدباك" : "Feedback Channel", value: config.feedbackChannel ? (channels.find(c => c.id === config.feedbackChannel)?.name || config.feedbackChannel) : (isAr ? "غير محدد" : "Not set") },
                          { label: isAr ? "رتب الاستلام" : "Claim Roles", value: config.claimRoles?.length > 0 ? `${config.claimRoles.length} ${isAr ? "رتب" : "roles"}` : (isAr ? "للجميع (Admin)" : "Admins only") },
                          { label: isAr ? "قناة السجلات" : "Log Channel", value: config.logChannel ? (channels.find(c => c.id === config.logChannel)?.name || config.logChannel) : (isAr ? "غير محدد" : "Not set") },
                        ].map(item => (
                          <div key={item.label} className="flex items-center justify-between text-xs">
                            <span style={subColor}>{item.label}</span>
                            <span className="font-medium" style={{ color: colors.text }}>{item.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Log Channel Card */}
                <div className="p-6 rounded-2xl space-y-5" style={cardStyle}>
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)" }}>
                      <FileText className="w-5 h-5" style={subColor} />
                    </div>
                    <div className={isAr ? "text-right" : "text-left"}>
                      <h3 className="font-medium text-sm">{isAr ? "قناة السجلات (لوغ)" : "Log Channel"}</h3>
                      <p className="text-xs" style={subColor}>{isAr ? "إرسال أحداث التذاكر والترانسكريبت لهذه القناة" : "Send ticket events & transcripts to this channel"}</p>
                    </div>
                  </div>
                  <Select value={config.logChannel || "__none__"} onValueChange={(v) => setConfig({ ...config, logChannel: v === "__none__" ? "" : v })}>
                    <SelectTrigger className={`h-12 rounded-xl text-sm ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`}>
                      <SelectValue placeholder={isAr ? "اختر قناة (اختياري)" : "Select channel (optional)"} />
                    </SelectTrigger>
                    <SelectContent style={{ background: colors.card, border: `1px solid ${colors.border}`, color: colors.text }}>
                      <SelectItem value="__none__">
                        <span style={{ color: colors.sub }}>{isAr ? "بدون" : "None"}</span>
                      </SelectItem>
                      {channels.map(c => (
                        <SelectItem key={c.id} value={c.id}>
                          <div className="flex items-center gap-2">
                            <Hash className="w-3.5 h-3.5" style={subColor} />
                            {c.name}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {config.logChannel && (
                    <p className="text-xs" style={{ color: "#4ade80" }}>
                      ✓ {isAr ? "سيتم إرسال فتح/إغلاق التذاكر والترانسكريبت لهذه القناة" : "Ticket open/close events & transcripts will be sent here"}
                    </p>
                  )}
                </div>
                </div>
              )}

            </motion.div>
          </AnimatePresence>

          {/* Navigation */}
          <div className="flex items-center justify-between pt-2">
            <Button variant="ghost" onClick={() => setStep(s => s - 1)} disabled={step === 1}
              className="rounded-xl h-11 px-5" style={{ color: colors.sub }}>
              {isAr ? "رجوع" : "Back"}
            </Button>

            {step < 6 ? (
              <Button onClick={() => setStep(s => s + 1)} className="rounded-xl h-11 px-8 font-semibold"
                style={{ background: colors.text, color: colors.bg }}>
                {isAr ? "متابعة" : "Next"}
              </Button>
            ) : (
              <Button onClick={handleFinish} disabled={isSaving || !config.targetChannel}
                className="rounded-xl h-11 px-8 font-semibold gap-2"
                style={{ background: colors.text, color: colors.bg }}>
                {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {isAr ? "حفظ التغييرات" : "Save Changes"}
              </Button>
            )}
          </div>

        </motion.div>
      </div>
    </div>
  );
}
