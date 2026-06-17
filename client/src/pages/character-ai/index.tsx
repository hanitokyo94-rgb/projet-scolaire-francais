import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Lock, Hash, Check, ChevronDown, Image, FileText, Mic, X, BarChart2, MessageSquare, Zap, Camera } from "lucide-react";
import { useParams } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme } from "@/lib/use-app-theme";
import { SkeletonConfig, doneLoading } from "@/components/ui/skeleton";
import ProModal from "@/pages/pro";
import axios from "axios";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { ORANGE, PERSONALITIES, PERSONALITY_PROMPTS } from "./constants";
import ProviderIcon from "./components/ProviderIcon";
import { usePermissions } from "@/hooks/use-permissions";
import { ReadOnlyBanner } from "@/components/permission-gate";
import ModelSelect from "./components/ModelSelect";
import ChannelPicker from "./components/ChannelPicker";
import FeatureToggle from "./components/FeatureToggle";

/* ── Main Page ──────────────────────────────────────────────────────────── */
export default function CharacterAI() {
  const { isDark, colors } = useAppTheme();
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const isAr = lang === "ar";

  useEffect(() => {
    const h = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", h);
    return () => window.removeEventListener("lang-change", h);
  }, []);

  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_character");
  const { toast } = useToast();

  const [subscription, setSubscription] = useState<any>(null);
  const [loadingSub, setLoadingSub] = useState(true);
  const [showProModal, setShowProModal] = useState(false);
  const [accessChecked, setAccessChecked] = useState(false);

  const [models, setModels] = useState<{ chatModels: any[]; imageModels: any[] }>({ chatModels: [], imageModels: [] });
  const [channels, setChannels] = useState<any[]>([]);
  const [usage, setUsage] = useState({ tokens: 0, requests: 0, imageRequests: 0 });
  const [stats, setStats] = useState<any>(null);
  const [chartRange, setChartRange] = useState<"week" | "month" | "year">("week");

  const [name, setName] = useState("Assistant");
  const [personality, setPersonality] = useState("friendly");
  const [customPrompt, setCustomPrompt] = useState("");
  const [chatModel, setChatModel] = useState("ktai-inc-provider1/gpt-5.3-codex");
  const [imageModel, setImageModel] = useState("ktai-inc-provider1/Flux-2-pro");
  const [features, setFeatures] = useState({ generateImages: false, createFiles: false, voiceMessages: false });
  const [selectedChannels, setSelectedChannels] = useState<string[]>([]);

  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"overview" | "personality" | "model" | "features" | "channels">("overview");

  const isMaxSub = !!subscription && subscription.status === "active" && subscription.plan === "max_monthly";

  useEffect(() => {
    const fetchSub = async () => {
      if (!guildId) return;
      try {
        const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
        const res = await axios.get(`/api/subscriptions/${guildId}`, { headers: { Authorization: `Bearer ${session.token}` } });
        setSubscription(res.data.subscription);
      } catch { setSubscription(null); } finally { setLoadingSub(false); setAccessChecked(true); }
    };
    fetchSub();
  }, [guildId]);

  useEffect(() => { if (accessChecked && !isMaxSub) setShowProModal(true); }, [accessChecked, isMaxSub]);

  useEffect(() => {
    if (!isMaxSub || !guildId) return;
    const loadStart = Date.now();
    const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
    const h = { Authorization: `Bearer ${session.token}` };

    Promise.all([
      axios.get("/api/modalai", { headers: h }),
      axios.get(`/api/character/${guildId}`, { headers: h }),
      axios.get(`/api/character/${guildId}/stats`, { headers: h }),
      axios.get(`/api/guilds/${guildId}/channels`, { headers: h }),
    ]).then(([mRes, cRes, sRes, chRes]) => {
      setModels(mRes.data);
      const c = cRes.data.character;
      if (c) {
        setName(c.name || "Assistant");
        setPersonality(c.personality || "friendly");
        setCustomPrompt(c.customPrompt || "");
        setChatModel(c.chatModel || "ktai-inc-provider1/gpt-5.3-codex");
        setImageModel(c.imageModel || "ktai-inc-provider1/Flux-2-pro");
        setFeatures(c.features || { generateImages: false, createFiles: false, voiceMessages: false });
        setSelectedChannels(c.channels || []);
      }
      const s = sRes.data;
      setUsage(s.usage || { tokens: 0, requests: 0, imageRequests: 0 });
      setStats(s);
      setChannels((chRes.data || []).filter((ch: any) => ch.type === 0 || ch.type === 5 || ch.type === "text"));
    }).catch(() => {}).finally(() => doneLoading(setIsLoading, loadStart));
  }, [guildId, isMaxSub]);

  const handleSave = async () => {
    if (!guildId || !isMaxSub) return;
    setIsSaving(true);
    try {
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      await axios.post(`/api/character/${guildId}`, {
        name, personality, customPrompt, chatModel, imageModel, features, channels: selectedChannels,
      }, { headers: { Authorization: `Bearer ${session.token}` } });
      toast({ title: isAr ? "تم الحفظ" : "Saved successfully" });
    } catch {
      toast({ variant: "destructive", title: isAr ? "خطأ في الحفظ" : "Save failed" });
    } finally { setIsSaving(false); }
  };

  const cardStyle = { background: colors.card, border: `1px solid ${colors.border}` };
  const inputStyle = { background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", border: `1px solid ${colors.border}`, color: colors.text };

  const TABS = [
    { id: "overview",    label: isAr ? "نظرة عامة" : "Overview" },
    { id: "personality", label: isAr ? "الشخصية" : "Personality" },
    { id: "model",       label: isAr ? "الموديل" : "AI Model" },
    { id: "features",    label: isAr ? "الميزات" : "Features" },
    { id: "channels",    label: isAr ? "القنوات" : "Channels" },
  ] as const;

  const chartData = stats ? (stats[chartRange] || []) : [];
  const modelEntries = stats?.models ? Object.entries(stats.models) as [string, any][] : [];

  const fmtLabel = (d: string) => {
    if (chartRange === "year") return d.slice(0, 7);
    return d.slice(5);
  };

  return (
    <div className="min-h-screen font-sans" style={{ background: colors.bg, color: colors.text }}>
      <div className="p-4 md:p-8 pb-32">
        <div className="max-w-2xl mx-auto space-y-4">
          {readOnly && <ReadOnlyBanner lang={lang} />}

          {/* Access Gate */}
          {accessChecked && !isMaxSub && (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="p-8 rounded-2xl space-y-5 text-center" style={cardStyle}>
              <div className="flex justify-center">
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center" style={{ background: "rgba(124,58,237,0.1)", border: "1px solid rgba(124,58,237,0.2)" }}>
                  <Lock className="w-8 h-8" style={{ color: "#7c3aed" }} />
                </div>
              </div>
              <div>
                <h3 className="font-semibold text-base">{isAr ? "هذه الصفحة محمية" : "This Page is Locked"}</h3>
                <p className="text-sm mt-1" style={{ color: colors.sub }}>
                  {isAr ? "تحتاج اشتراك MAX للوصول إلى شخصية الذكاء الاصطناعي." : "You need a MAX subscription to access AI Character."}
                </p>
              </div>
              <button onClick={() => setShowProModal(true)} className="px-6 py-3 rounded-xl text-sm font-semibold text-white" style={{ background: "linear-gradient(135deg, #7c3aed, #4f46e5)" }}>
                {isAr ? "الترقية إلى MAX" : "Upgrade to MAX"}
              </button>
            </motion.div>
          )}

          {isMaxSub && isLoading && (
            <div className="p-6 max-w-4xl mx-auto">
              <SkeletonConfig />
            </div>
          )}

          {isMaxSub && !isLoading && (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">

              {/* Character Name */}
              <div className="p-5 rounded-2xl space-y-3" style={cardStyle} dir={isAr ? "rtl" : "ltr"}>
                <div>
                  <h3 className="font-medium text-sm">{isAr ? "اسم الشخصية" : "Character Name"}</h3>
                  <p className="text-xs mt-0.5" style={{ color: colors.sub }}>{isAr ? "الاسم الذي يعرّف بها البوت نفسه." : "The name the bot uses to introduce itself."}</p>
                </div>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Assistant"
                  maxLength={32}
                  className="w-full h-12 rounded-xl px-4 text-sm outline-none"
                  style={inputStyle}
                  data-testid="input-character-name"
                />
              </div>

              {/* Tabs */}
              <div className="flex rounded-2xl p-1 gap-1" style={{ background: isDark ? "rgba(255,255,255,0.04)" : "#EEEAE5" }}>
                {TABS.map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className="flex-1 py-2 rounded-xl text-xs font-semibold transition-all"
                    style={{
                      background: activeTab === tab.id ? ORANGE : "transparent",
                      color: activeTab === tab.id ? "white" : colors.sub,
                    }}
                    data-testid={`tab-${tab.id}`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* ── Overview Tab ── */}
              <AnimatePresence mode="wait">
                {activeTab === "overview" && (
                  <motion.div key="overview" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15 }} className="space-y-4">

                    {/* Stats Row */}
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        { icon: MessageSquare, label: isAr ? "طلبات الشات" : "Chat Requests", value: (usage.requests || 0).toLocaleString(), color: ORANGE },
                        { icon: Zap,           label: isAr ? "إجمالي التوكنات" : "Total Tokens",  value: (usage.tokens   || 0).toLocaleString(), color: "#6C5CE7" },
                        { icon: Camera,        label: isAr ? "طلبات الصور" : "Image Requests",  value: (usage.imageRequests || 0).toLocaleString(), color: "#00B894" },
                      ].map(({ icon: Icon, label, value, color }) => (
                        <div key={label} className="p-4 rounded-2xl" style={cardStyle}>
                          <div className="w-7 h-7 rounded-lg flex items-center justify-center mb-2" style={{ background: color + "18" }}>
                            <Icon className="w-3.5 h-3.5" style={{ color }} />
                          </div>
                          <p className="text-xs mb-0.5" style={{ color: colors.sub }}>{label}</p>
                          <p className="text-xl font-bold" style={{ color: colors.text }}>{value}</p>
                        </div>
                      ))}
                    </div>

                    {/* Chart - Chat */}
                    <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <MessageSquare className="w-4 h-4" style={{ color: ORANGE }} />
                          <h3 className="font-medium text-sm" style={{ color: colors.text }}>{isAr ? "رسائل الشات" : "Chat Activity"}</h3>
                        </div>
                        <div className="flex gap-1">
                          {(["week", "month", "year"] as const).map(r => (
                            <button key={r} onClick={() => setChartRange(r)}
                              className="px-2 py-1 rounded-lg text-xs font-medium transition-all"
                              style={{ background: chartRange === r ? ORANGE : "transparent", color: chartRange === r ? "white" : colors.sub }}>
                              {r === "week" ? (isAr ? "أسبوع" : "7d") : r === "month" ? (isAr ? "شهر" : "30d") : (isAr ? "سنة" : "12m")}
                            </button>
                          ))}
                        </div>
                      </div>
                      <ResponsiveContainer width="100%" height={160}>
                        <BarChart data={chartData.map((d: any) => ({ ...d, label: fmtLabel(d.date) }))} barSize={12}>
                          <CartesianGrid strokeDasharray="3 3" stroke={colors.border} vertical={false} />
                          <XAxis dataKey="label" tick={{ fontSize: 10, fill: colors.sub }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 10, fill: colors.sub }} axisLine={false} tickLine={false} width={28} />
                          <Tooltip contentStyle={{ background: colors.card, border: `1px solid ${colors.border}`, borderRadius: 10, fontSize: 12, color: colors.text }} />
                          <Bar dataKey="chatReqs" name={isAr ? "طلبات" : "Requests"} fill={ORANGE} radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Chart - Tokens */}
                    <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
                      <div className="flex items-center gap-2">
                        <Zap className="w-4 h-4" style={{ color: "#6C5CE7" }} />
                        <h3 className="font-medium text-sm" style={{ color: colors.text }}>{isAr ? "التوكنات المستهلكة" : "Token Usage"}</h3>
                      </div>
                      <ResponsiveContainer width="100%" height={140}>
                        <BarChart data={chartData.map((d: any) => ({ ...d, label: fmtLabel(d.date) }))} barSize={12}>
                          <CartesianGrid strokeDasharray="3 3" stroke={colors.border} vertical={false} />
                          <XAxis dataKey="label" tick={{ fontSize: 10, fill: colors.sub }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 10, fill: colors.sub }} axisLine={false} tickLine={false} width={36} />
                          <Tooltip contentStyle={{ background: colors.card, border: `1px solid ${colors.border}`, borderRadius: 10, fontSize: 12, color: colors.text }} />
                          <Bar dataKey="chatTokens" name={isAr ? "توكنات" : "Tokens"} fill="#6C5CE7" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Chart - Images */}
                    <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
                      <div className="flex items-center gap-2">
                        <Camera className="w-4 h-4" style={{ color: "#00B894" }} />
                        <h3 className="font-medium text-sm" style={{ color: colors.text }}>{isAr ? "توليد الصور" : "Image Generation"}</h3>
                      </div>
                      <ResponsiveContainer width="100%" height={140}>
                        <BarChart data={chartData.map((d: any) => ({ ...d, label: fmtLabel(d.date) }))} barSize={12}>
                          <CartesianGrid strokeDasharray="3 3" stroke={colors.border} vertical={false} />
                          <XAxis dataKey="label" tick={{ fontSize: 10, fill: colors.sub }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 10, fill: colors.sub }} axisLine={false} tickLine={false} width={28} />
                          <Tooltip contentStyle={{ background: colors.card, border: `1px solid ${colors.border}`, borderRadius: 10, fontSize: 12, color: colors.text }} />
                          <Bar dataKey="imageReqs" name={isAr ? "صور" : "Images"} fill="#00B894" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Per-Model Breakdown */}
                    {modelEntries.length > 0 && (
                      <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
                        <div className="flex items-center gap-2">
                          <BarChart2 className="w-4 h-4" style={{ color: ORANGE }} />
                          <h3 className="font-medium text-sm" style={{ color: colors.text }}>{isAr ? "الاستخدام حسب الموديل" : "Usage by Model"}</h3>
                        </div>
                        <div className="space-y-2">
                          {modelEntries.map(([model, data]) => {
                            const totalReqs = (data.requests || 0) + (data.imageRequests || 0);
                            const maxReqs = Math.max(...modelEntries.map(([, d]: any) => (d.requests || 0) + (d.imageRequests || 0)), 1);
                            const shortName = model.split("/").pop() || model;
                            const provider = model.split("/")[0] || "";
                            return (
                              <div key={model} className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                  <div className="min-w-0">
                                    <span className="text-xs font-medium truncate block" style={{ color: colors.text }}>{shortName}</span>
                                    <span className="text-xs" style={{ color: colors.sub }}>{provider}</span>
                                  </div>
                                  <div className={`${isAr ? "text-left mr-3" : "text-right ml-3"} flex-shrink-0`}>
                                    <span className="text-xs font-semibold" style={{ color: ORANGE }}>{totalReqs} {isAr ? "طلب" : "reqs"}</span>
                                    {(data.tokens || 0) > 0 && (
                                      <span className="text-xs block" style={{ color: colors.sub }}>{(data.tokens || 0).toLocaleString()} {isAr ? "توكن" : "tok"}</span>
                                    )}
                                    {(data.imageRequests || 0) > 0 && (
                                      <span className="text-xs block" style={{ color: "#00B894" }}>{data.imageRequests} {isAr ? "صورة" : "img"}</span>
                                    )}
                                  </div>
                                </div>
                                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: colors.border }}>
                                  <div className="h-full rounded-full transition-all" style={{ width: `${(totalReqs / maxReqs) * 100}%`, background: ORANGE }} />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {modelEntries.length === 0 && (
                      <div className="py-8 text-center" style={{ color: colors.sub }}>
                        <BarChart2 className="w-8 h-8 mx-auto mb-2 opacity-30" />
                        <p className="text-sm">{isAr ? "لا توجد بيانات استخدام بعد" : "No usage data yet"}</p>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ── Personality Tab ── */}
              <AnimatePresence mode="wait">
                {activeTab === "personality" && (
                  <motion.div key="personality" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15 }} className="space-y-3">
                    <div className="p-5 rounded-2xl space-y-3" style={cardStyle} dir={isAr ? "rtl" : "ltr"}>
                      <div>
                        <h3 className="font-medium text-sm">{isAr ? "اختر شخصية" : "Choose a Personality"}</h3>
                        <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
                          {isAr ? "اختر الشخصية التي تناسب أسلوب تفاعلك المفضل." : "Choose a personality that matches your preferred interaction style."}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {PERSONALITIES.map(p => (
                          <button
                            key={p.id}
                            onClick={() => setPersonality(p.id)}
                            className={`p-3 rounded-xl ${isAr ? "text-right" : "text-left"} transition-all`}
                            style={{
                              background: personality === p.id ? ORANGE + "15" : isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)",
                              border: `1.5px solid ${personality === p.id ? ORANGE + "60" : colors.border}`,
                            }}
                            data-testid={`personality-${p.id}`}
                          >
                            <p className="text-sm font-semibold" style={{ color: personality === p.id ? ORANGE : colors.text }}>
                              {isAr ? p.labelAr : p.label}
                            </p>
                            <p className="text-xs mt-0.5" style={{ color: colors.sub }}>{isAr ? p.descAr : p.desc}</p>
                          </button>
                        ))}
                      </div>

                      <AnimatePresence>
                        {personality === "custom" && (
                          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="pt-2 space-y-2">
                            <label className="text-xs font-medium block" style={{ color: colors.sub }}>
                              {isAr ? "برومت الشخصية المخصصة" : "Custom Personality Prompt"}
                            </label>
                            <textarea
                              value={customPrompt}
                              onChange={e => setCustomPrompt(e.target.value)}
                              rows={5}
                              placeholder={isAr ? "اكتب برومت الشخصية هنا..." : "Write your custom personality prompt here..."}
                              className="w-full rounded-xl px-4 py-3 text-sm outline-none resize-none"
                              style={inputStyle}
                              data-testid="input-custom-prompt"
                            />
                            <p className="text-xs" style={{ color: colors.sub }}>{customPrompt.length} / 2000</p>
                          </motion.div>
                        )}
                        {personality !== "custom" && (
                          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="pt-2 p-3 rounded-xl" style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)", border: `1px solid ${colors.border}` }}>
                            <p className="text-xs" style={{ color: colors.sub }}>{PERSONALITY_PROMPTS[personality]}</p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                )}

                {/* ── Model Tab ── */}
                {activeTab === "model" && (
                  <motion.div key="model" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15 }} className="space-y-3">
                    {/* Chat Models */}
                    <div className="p-5 rounded-2xl space-y-3" style={cardStyle} dir={isAr ? "rtl" : "ltr"}>
                      <div>
                        <h3 className="font-medium text-sm">{isAr ? "موديل المحادثة" : "Chat AI Model"}</h3>
                        <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
                          {isAr ? "اختر الموديل الذي يشغّل محادثاتك." : "Choose which AI model powers your conversations."}
                        </p>
                      </div>
                      <ModelSelect
                        models={models.chatModels}
                        selected={chatModel}
                        onChange={setChatModel}
                        isDark={isDark}
                        colors={colors}
                        isAr={isAr}
                        placeholder={isAr ? "اختر موديل المحادثة..." : "Select chat model..."}
                      />
                    </div>

                    {/* Image Models */}
                    <div className="p-5 rounded-2xl space-y-3" style={cardStyle} dir={isAr ? "rtl" : "ltr"}>
                      <div>
                        <h3 className="font-medium text-sm">{isAr ? "موديل توليد الصور" : "Image Generation Model"}</h3>
                        <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
                          {isAr ? "موديل توليد الصور المستخدم مع هذه الشخصية." : "The image generation model used with this character."}
                        </p>
                      </div>
                      <ModelSelect
                        models={models.imageModels}
                        selected={imageModel}
                        onChange={setImageModel}
                        isDark={isDark}
                        colors={colors}
                        isAr={isAr}
                        placeholder={isAr ? "اختر موديل الصور..." : "Select image model..."}
                      />
                    </div>
                  </motion.div>
                )}

                {/* ── Features Tab ── */}
                {activeTab === "features" && (
                  <motion.div key="features" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15 }}>
                    <div className="p-5 rounded-2xl space-y-1" style={cardStyle} dir={isAr ? "rtl" : "ltr"}>
                      <div className="mb-4">
                        <h3 className="font-medium text-sm">{isAr ? "مميزات الشخصية" : "Character Features"}</h3>
                        <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
                          {isAr ? "فعّل أو عطّل مميزات لهذه الشخصية." : "Enable or disable capabilities for this character."}
                        </p>
                      </div>
                      <FeatureToggle
                        icon={Image}
                        label={isAr ? "توليد الصور" : "Generate Images"}
                        desc={isAr ? "يسمح للشخصية بتوليد صور بالذكاء الاصطناعي" : "Allow the character to generate AI images"}
                        enabled={features.generateImages}
                        onChange={v => setFeatures(f => ({ ...f, generateImages: v }))}
                        colors={colors}
                      />
                      <div className="my-2" style={{ borderTop: `1px solid ${colors.border}` }} />
                      <FeatureToggle
                        icon={FileText}
                        label={isAr ? "إنشاء ملفات" : "Create Files"}
                        desc={isAr ? "يسمح للشخصية بإنشاء وإرسال ملفات نصية" : "Allow the character to create and send text files"}
                        enabled={features.createFiles}
                        onChange={v => setFeatures(f => ({ ...f, createFiles: v }))}
                        colors={colors}
                      />
                      <div className="my-2" style={{ borderTop: `1px solid ${colors.border}` }} />
                      <FeatureToggle
                        icon={Mic}
                        label={isAr ? "الرسائل الصوتية" : "Voice Messages"}
                        desc={isAr ? "يسمح للشخصية بإرسال رسائل صوتية" : "Allow the character to send voice messages"}
                        enabled={features.voiceMessages}
                        onChange={v => setFeatures(f => ({ ...f, voiceMessages: v }))}
                        colors={colors}
                      />

                      <div className="mt-4 p-3 rounded-xl" style={{ background: ORANGE + "08", border: `1px solid ${ORANGE}20` }}>
                        <p className="text-xs" style={{ color: ORANGE }}>
                          {isAr
                            ? "💡 الميزات المفعّلة ستزيد من استهلاك التوكنات والطلبات."
                            : "💡 Enabled features will increase token and request consumption."}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* ── Channels Tab ── */}
                {activeTab === "channels" && (
                  <motion.div key="channels" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15 }}>
                    <div className="p-5 rounded-2xl space-y-3" style={cardStyle} dir={isAr ? "rtl" : "ltr"}>
                      <div>
                        <h3 className="font-medium text-sm">{isAr ? "قنوات الاستجابة" : "Response Channels"}</h3>
                        <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
                          {isAr ? "اختر القنوات التي تستجيب فيها هذه الشخصية. يمكنك تحديد أكثر من قناة." : "Select which channels this character responds in. You can pick multiple."}
                        </p>
                      </div>
                      <ChannelPicker channels={channels} selected={selectedChannels} onChange={setSelectedChannels} isDark={isDark} colors={colors} isAr={isAr} />
                      {selectedChannels.length > 0 && (
                        <p className="text-xs" style={{ color: colors.sub }}>
                          {isAr ? `${selectedChannels.length} قناة محددة` : `${selectedChannels.length} channel${selectedChannels.length !== 1 ? "s" : ""} selected`}
                        </p>
                      )}

                      <div className="mt-2 p-3 rounded-xl" style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)", border: `1px solid ${colors.border}` }}>
                        <p className="text-xs" style={{ color: colors.sub }}>
                          {isAr
                            ? "إذا لم تختر أي قناة، ستستجيب الشخصية وفق إعدادات طريقة الرد في صفحة إعداد السيرفر."
                            : "If no channels are selected, the character follows the response method set in Server Setup."}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </div>
      </div>

      {/* Save Button */}
      <AnimatePresence>
        {isMaxSub && !isLoading && !readOnly && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} className="fixed bottom-8 left-0 right-0 flex justify-center z-50 px-4">
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="rounded-full px-8 py-3 flex items-center gap-3 shadow-2xl transition-all active:scale-95 disabled:opacity-50"
              style={{ background: ORANGE }}
              data-testid="button-save-character"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin text-white" /> : <div className="w-2 h-2 rounded-full bg-white animate-pulse" />}
              <span className="text-sm font-semibold text-white">{isSaving ? (isAr ? "جاري الحفظ..." : "Saving...") : (isAr ? "حفظ الشخصية" : "Save Character")}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {showProModal && (
        <ProModal lang={lang} onClose={() => setShowProModal(false)} planType="MAX" accessDeniedPage={isAr ? "شخصية الذكاء الاصطناعي" : "AI Character"} />
      )}
    </div>
  );
}
