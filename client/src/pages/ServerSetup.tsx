import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Globe, MessageSquare, Zap, ShieldOff, CheckCircle2, Hash, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import ProModal from "@/pages/pro";
import { useParams } from "wouter";
import { Switch } from "@/components/ui/switch";
import axios from "axios";
import { useAppTheme } from "@/lib/use-app-theme";

export default function ServerSetup() {
  const { isDark, colors } = useAppTheme();
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");

  useEffect(() => {
    const handleLangChange = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", handleLangChange as EventListener);
    return () => window.removeEventListener("lang-change", handleLangChange as EventListener);
  }, []);

  const t = {
    en: { title: "Settings", desc: "Manage your server bot configuration.", save: "Save Changes", saving: "Saving...", saved: "Saved", error: "Save Error", lang: "Language", langDesc: "Bot response language.", response: "Response Method", responseDesc: "How the bot interacts with users.", plan: "Plan", planDesc: "Current subscription plan.", free: "Free", pro: "PRO", freeDesc: "Chat & image analysis only", proDesc: "Full admin actions + all features", maxDesc: "Unlimited actions + all PRO features", noSub: "No active subscription", upgrade: "Upgrade to PRO", activeSub: "Active subscription" },
    ar: { title: "الإعدادات", desc: "إدارة تكوين بوت السيرفر الخاص بك.", save: "حفظ التغييرات", saving: "جاري الحفظ...", saved: "تم الحفظ", error: "خطأ في الحفظ", lang: "اللغة", langDesc: "لغة استجابة البوت.", response: "طريقة الرد", responseDesc: "كيف يتفاعل البوت مع المستخدمين.", plan: "الخطة", planDesc: "خطة الاشتراك الحالية.", free: "مجاني", pro: "برو", freeDesc: "دردشة وتحليل صور فقط", proDesc: "أوامر إدارية كاملة + كل الميزات", maxDesc: "إجراءات لا نهائية + كل ميزات PRO", noSub: "لا يوجد اشتراك نشط", upgrade: "الترقية إلى PRO", activeSub: "اشتراك نشط" }
  }[lang as 'en' | 'ar'];

  const { guildId } = useParams<{ guildId: string }>();
  const { toast } = useToast();
  const [showProModal, setShowProModal] = useState(false);
  const [proModalPlan, setProModalPlan] = useState<"PRO" | "MAX">("PRO");
  const [initialSettings, setInitialSettings] = useState<any>(null);
  const [settings, setSettings] = useState({ responseMethod: "mention", responseChannel: "", responseNickname: "", language: "ar", enabled: true, plan: "free", allowedChannels: [] as string[], blockedChannels: [] as string[] });
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [channels, setChannels] = useState<any[]>([]);
  const [loadingChannels, setLoadingChannels] = useState(false);
  const [subscription, setSubscription] = useState<any>(null);
  const [loadingSub, setLoadingSub] = useState(false);

  useEffect(() => {
    const fetchSubscription = async () => {
      if (!guildId) return;
      setLoadingSub(true);
      try {
        const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
        const res = await axios.get(`/api/subscriptions/${guildId}`, { headers: { Authorization: `Bearer ${session.token}` } });
        setSubscription(res.data.subscription);
      } catch { setSubscription(null); } finally { setLoadingSub(false); }
    };
    fetchSubscription();
  }, [guildId]);

  useEffect(() => {
    const fetchChannels = async () => {
      if (guildId && (settings.responseMethod === "channel" || settings.responseMethod === "mention" || settings.responseMethod === "nickname")) {
        setLoadingChannels(true);
        try {
          const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
          const res = await axios.get(`/api/guilds/${guildId}/channels`, { headers: { Authorization: `Bearer ${session.token}` } });
          setChannels(res.data.filter((c: any) => c.type === 0));
        } catch { console.error("Failed to fetch channels"); } finally { setLoadingChannels(false); }
      }
    };
    fetchChannels();
  }, [settings.responseMethod, guildId]);

  useEffect(() => {
    const fetchSettings = async () => {
      if (!guildId) return;
      try {
        const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
        const token = session.token;
        if (!token) return;
        const response = await axios.get(`/api/settings/get`, { headers: { Authorization: `Bearer ${token}` } });
        const allSettings = response.data;
        if (allSettings && allSettings[guildId]) {
          const gs = allSettings[guildId];
          const loaded = { responseMethod: gs.Response || "mention", responseChannel: gs.responseChannel || "", responseNickname: gs.responseNickname || "", language: gs.language || "ar", enabled: gs.enabled !== undefined ? gs.enabled : true, plan: gs.plan || "free", allowedChannels: gs.allowedChannels || [], blockedChannels: gs.blockedChannels || [] };
          setSettings(loaded); setInitialSettings(loaded);
        } else {
          const def = { responseMethod: "mention", responseChannel: "", responseNickname: "", language: "ar", enabled: true, plan: "free", allowedChannels: [], blockedChannels: [] };
          setSettings(def); setInitialSettings(def);
          await axios.post(`/api/settings/update`, { guildId, Response: "mention", enabled: true, language: "ar", plan: "free" }, { headers: { Authorization: `Bearer ${token}` } });
        }
      } catch { console.error("Failed to fetch settings"); }
    };
    fetchSettings();
  }, [guildId]);

  useEffect(() => {
    if (initialSettings) {
      const cur = { responseMethod: settings.responseMethod, responseChannel: settings.responseChannel, responseNickname: settings.responseNickname, language: settings.language, enabled: settings.enabled, plan: settings.plan, allowedChannels: settings.allowedChannels, blockedChannels: settings.blockedChannels };
      const ini = { responseMethod: initialSettings.responseMethod, responseChannel: initialSettings.responseChannel, responseNickname: initialSettings.responseNickname, language: initialSettings.language, enabled: initialSettings.enabled, plan: initialSettings.plan, allowedChannels: initialSettings.allowedChannels, blockedChannels: initialSettings.blockedChannels };
      setHasChanges(JSON.stringify(cur) !== JSON.stringify(ini));
    }
  }, [settings, initialSettings]);

  useEffect(() => {
    if (loadingSub || !initialSettings) return;
    const subLevel = (!subscription || subscription.status !== 'active') ? 'free' : subscription.plan === 'max_monthly' ? 'MAX' : subscription.plan === 'monthly' ? 'PRO' : 'free';
    const currentPlan = settings.plan;
    let corrected = currentPlan;
    if (subLevel === 'free' && (currentPlan === 'PRO' || currentPlan === 'MAX')) corrected = 'free';
    else if (subLevel === 'PRO' && currentPlan === 'MAX') corrected = 'PRO';
    if (corrected !== currentPlan) {
      const ns = { ...settings, plan: corrected };
      setSettings(ns); setInitialSettings(ns);
      handleSave(ns);
    }
  }, [loadingSub, subscription, initialSettings?.plan]);

  const handleSave = async (currentSettings?: any) => {
    if (!guildId) return;
    const s = currentSettings || settings;
    setIsSaving(true);
    try {
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      await axios.post(`/api/settings/update`, { guildId, Response: s.responseMethod, responseChannel: s.responseChannel, responseNickname: s.responseNickname, enabled: s.enabled, language: s.language, plan: s.plan, allowedChannels: s.allowedChannels || [], blockedChannels: s.blockedChannels || [] }, { headers: { Authorization: `Bearer ${session.token}` } });
      setInitialSettings({ ...s }); setHasChanges(false);
      toast({ title: t.saved });
    } catch { toast({ variant: "destructive", title: t.error }); } finally { setIsSaving(false); }
  };

  const updateSetting = (key: string, value: any) => setSettings({ ...settings, [key]: value });
  const onSwitchChange = (v: boolean) => { const ns = { ...settings, enabled: v }; setSettings(ns); handleSave(ns); };
  const getSubscriptionLevel = () => {
    if (!subscription || subscription.status !== 'active') return 'free';
    if (subscription.plan === 'max_monthly') return 'MAX';
    if (subscription.plan === 'monthly') return 'PRO';
    return 'free';
  };

  const onPlanChange = (plan: string) => {
    const subLevel = getSubscriptionLevel();
    if (plan === 'MAX') {
      if (subLevel !== 'MAX') { setProModalPlan('MAX'); setShowProModal(true); return; }
    }
    if (plan === 'PRO') {
      if (subLevel === 'free') { setProModalPlan('PRO'); setShowProModal(true); return; }
      if (subLevel === 'MAX') return;
    }
    updateSetting('plan', plan);
  };

  const hasSub = !!subscription && subscription.status === 'active';
  const isAr = lang === "ar";

  const inputCls = `w-full h-12 rounded-xl px-4 text-sm outline-none transition-all ${isAr ? "text-right" : "text-left"}`;
  const inputStyle = { background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", border: `1px solid ${colors.border}`, color: colors.text };
  const selectTriggerCls = `w-full h-12 rounded-xl px-4 text-sm ${isAr ? "text-right" : "text-left"}`;
  const selectTriggerStyle = { background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", borderColor: colors.border, color: colors.text };
  const cardStyle = { background: colors.card, border: `1px solid ${colors.border}` };
  const iconBgStyle = { background: isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB" };

  return (
    <div className="min-h-screen font-sans" style={{ background: colors.bg, color: colors.text }}>
      <div className="p-4 md:p-8 pb-32">
        <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="max-w-xl mx-auto space-y-4">

          {/* AI Toggle Card */}
          <div className="flex items-center justify-between p-6 rounded-2xl transition-all" style={cardStyle} dir={isAr ? "rtl" : "ltr"}>
            <Switch checked={settings.enabled} onCheckedChange={onSwitchChange} className="data-[state=checked]:bg-orange-500" />
            <div className={`flex items-center gap-4 ${isAr ? "text-right" : "text-left"}`}>
              <div className="space-y-0.5">
                <h3 className="font-medium text-sm">Agent AI Chat</h3>
                <p className="text-xs" style={{ color: colors.sub }}>تفعيل أو تعطيل استجابات الذكاء الاصطناعي.</p>
              </div>
              <div className="p-2.5 rounded-xl" style={iconBgStyle}>
                <Zap className="w-5 h-5" style={{ color: colors.sub }} />
              </div>
            </div>
          </div>

          {/* Plan Card */}
          <div className="p-6 rounded-2xl space-y-5" style={cardStyle} dir={isAr ? "rtl" : "ltr"}>
            <div className={`space-y-0.5 ${isAr ? "text-right" : "text-left"}`}>
              <h3 className="font-medium text-sm">{t.plan}</h3>
              <p className="text-xs" style={{ color: colors.sub }}>{t.planDesc}</p>
            </div>

            <div className="flex rounded-xl overflow-hidden" style={{ border: `1px solid ${colors.border}`, background: isDark ? "rgba(255,255,255,0.02)" : "#F5F5F5" }}>
              <button onClick={() => onPlanChange('free')} className={`flex-1 py-3 text-sm font-medium transition-all ${settings.plan === 'free' ? 'bg-orange-500 text-white' : ''}`} style={settings.plan !== 'free' ? { color: colors.sub } : {}}>
                {t.free}
              </button>
              <button onClick={() => onPlanChange('PRO')} disabled={loadingSub} className={`flex-1 py-3 text-sm font-medium transition-all ${settings.plan === 'PRO' ? 'bg-orange-500 text-white' : ''}`} style={settings.plan !== 'PRO' ? { color: colors.sub } : {}}>
                PRO
              </button>
              <button onClick={() => onPlanChange('MAX')} disabled={loadingSub} className={`flex-1 py-3 text-sm font-medium transition-all ${settings.plan === 'MAX' ? 'text-white' : ''}`}
                style={settings.plan === 'MAX' ? { background: 'linear-gradient(135deg, #7c3aed, #4f46e5)' } : { color: colors.sub }}>
                MAX ∞
              </button>
            </div>

            <div className={`text-xs ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>
              {settings.plan === 'free' ? t.freeDesc : settings.plan === 'MAX' ? t.maxDesc : t.proDesc}
            </div>

            <div className={`flex items-center justify-between pt-3`} style={{ borderTop: `1px solid ${colors.border}` }}>
              {loadingSub ? (
                <div className="flex items-center gap-2 text-xs" style={{ color: colors.sub }}><Loader2 className="w-3 h-3 animate-spin" /></div>
              ) : hasSub ? (
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="text-xs" style={{ color: colors.sub }}>{t.activeSub}</span>
                  {subscription?.expiresAt && <span className="text-xs" style={{ color: colors.sub }}>· {new Date(subscription.expiresAt).toLocaleDateString(isAr ? 'ar-SA' : 'en-US')}</span>}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full" style={{ background: colors.border }} />
                  <span className="text-xs" style={{ color: colors.sub }}>{t.noSub}</span>
                </div>
              )}
              {!hasSub && (
                <button onClick={() => setShowProModal(true)} className="text-xs underline underline-offset-2 transition-colors hover:opacity-80" style={{ color: "#E8380D" }}>
                  {t.upgrade}
                </button>
              )}
            </div>
          </div>

          {/* Language Card */}
          <div className="p-6 rounded-2xl space-y-5" style={cardStyle} dir={isAr ? "rtl" : "ltr"}>
            <div className={`flex items-center ${isAr ? "justify-start flex-row-reverse" : "justify-end"} gap-4`}>
              <div className={`space-y-0.5 ${isAr ? "text-right" : "text-left"}`}>
                <h3 className="font-medium text-sm">{t.lang}</h3>
                <p className="text-xs" style={{ color: colors.sub }}>{t.langDesc}</p>
              </div>
              <div className="p-2.5 rounded-xl" style={iconBgStyle}>
                <Globe className="w-5 h-5" style={{ color: colors.sub }} />
              </div>
            </div>
            <Select value={settings.language} onValueChange={(v) => updateSetting('language', v)}>
              <SelectTrigger className={selectTriggerCls} style={selectTriggerStyle}>
                <SelectValue placeholder="اختر اللغة" />
              </SelectTrigger>
              <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text, maxHeight: '320px', overflowY: 'auto' }}>
                {/* ── الدول العربية ── */}
                <div className="px-2 py-1 text-[10px] uppercase tracking-widest opacity-50 select-none">الدول العربية</div>
                <SelectItem value="ar" className="py-2">🌍 العربية (فصحى)</SelectItem>
                <SelectItem value="ar-SA" className="py-2">🇸🇦 العربية (السعودية)</SelectItem>
                <SelectItem value="ar-AE" className="py-2">🇦🇪 العربية (الإمارات)</SelectItem>
                <SelectItem value="ar-KW" className="py-2">🇰🇼 العربية (الكويت)</SelectItem>
                <SelectItem value="ar-QA" className="py-2">🇶🇦 العربية (قطر)</SelectItem>
                <SelectItem value="ar-BH" className="py-2">🇧🇭 العربية (البحرين)</SelectItem>
                <SelectItem value="ar-OM" className="py-2">🇴🇲 العربية (عُمان)</SelectItem>
                <SelectItem value="ar-EG" className="py-2">🇪🇬 العربية (مصر)</SelectItem>
                <SelectItem value="ar-JO" className="py-2">🇯🇴 العربية (الأردن)</SelectItem>
                <SelectItem value="ar-LB" className="py-2">🇱🇧 العربية (لبنان)</SelectItem>
                <SelectItem value="ar-SY" className="py-2">🇸🇾 العربية (سوريا)</SelectItem>
                <SelectItem value="ar-IQ" className="py-2">🇮🇶 العربية (العراق)</SelectItem>
                <SelectItem value="ar-YE" className="py-2">🇾🇪 العربية (اليمن)</SelectItem>
                <SelectItem value="ar-LY" className="py-2">🇱🇾 العربية (ليبيا)</SelectItem>
                <SelectItem value="ar-TN" className="py-2">🇹🇳 العربية (تونس)</SelectItem>
                <SelectItem value="ar-DZ" className="py-2">🇩🇿 العربية (الجزائر)</SelectItem>
                <SelectItem value="ar-MA" className="py-2">🇲🇦 العربية (المغرب)</SelectItem>
                <SelectItem value="ar-SD" className="py-2">🇸🇩 العربية (السودان)</SelectItem>
                {/* ── لغات العالم ── */}
                <div className="px-2 py-1 text-[10px] uppercase tracking-widest opacity-50 select-none mt-1">لغات العالم</div>
                <SelectItem value="en" className="py-2">🇺🇸 English</SelectItem>
                <SelectItem value="fr" className="py-2">🇫🇷 Français</SelectItem>
                <SelectItem value="es" className="py-2">🇪🇸 Español</SelectItem>
                <SelectItem value="de" className="py-2">🇩🇪 Deutsch</SelectItem>
                <SelectItem value="it" className="py-2">🇮🇹 Italiano</SelectItem>
                <SelectItem value="pt" className="py-2">🇵🇹 Português</SelectItem>
                <SelectItem value="pt-BR" className="py-2">🇧🇷 Português (Brasil)</SelectItem>
                <SelectItem value="ru" className="py-2">🇷🇺 Русский</SelectItem>
                <SelectItem value="zh" className="py-2">🇨🇳 中文 (简体)</SelectItem>
                <SelectItem value="zh-TW" className="py-2">🇹🇼 中文 (繁體)</SelectItem>
                <SelectItem value="ja" className="py-2">🇯🇵 日本語</SelectItem>
                <SelectItem value="ko" className="py-2">🇰🇷 한국어</SelectItem>
                <SelectItem value="tr" className="py-2">🇹🇷 Türkçe</SelectItem>
                <SelectItem value="fa" className="py-2">🇮🇷 فارسی</SelectItem>
                <SelectItem value="hi" className="py-2">🇮🇳 हिन्दी</SelectItem>
                <SelectItem value="ur" className="py-2">🇵🇰 اردو</SelectItem>
                <SelectItem value="bn" className="py-2">🇧🇩 বাংলা</SelectItem>
                <SelectItem value="id" className="py-2">🇮🇩 Bahasa Indonesia</SelectItem>
                <SelectItem value="ms" className="py-2">🇲🇾 Bahasa Melayu</SelectItem>
                <SelectItem value="nl" className="py-2">🇳🇱 Nederlands</SelectItem>
                <SelectItem value="pl" className="py-2">🇵🇱 Polski</SelectItem>
                <SelectItem value="sv" className="py-2">🇸🇪 Svenska</SelectItem>
                <SelectItem value="no" className="py-2">🇳🇴 Norsk</SelectItem>
                <SelectItem value="da" className="py-2">🇩🇰 Dansk</SelectItem>
                <SelectItem value="fi" className="py-2">🇫🇮 Suomi</SelectItem>
                <SelectItem value="el" className="py-2">🇬🇷 Ελληνικά</SelectItem>
                <SelectItem value="he" className="py-2">🇮🇱 עברית</SelectItem>
                <SelectItem value="ro" className="py-2">🇷🇴 Română</SelectItem>
                <SelectItem value="cs" className="py-2">🇨🇿 Čeština</SelectItem>
                <SelectItem value="hu" className="py-2">🇭🇺 Magyar</SelectItem>
                <SelectItem value="th" className="py-2">🇹🇭 ภาษาไทย</SelectItem>
                <SelectItem value="vi" className="py-2">🇻🇳 Tiếng Việt</SelectItem>
                <SelectItem value="uk" className="py-2">🇺🇦 Українська</SelectItem>
                <SelectItem value="sw" className="py-2">🌍 Kiswahili</SelectItem>
                <SelectItem value="ku" className="py-2">🏔️ Kurdî (Kurmancî)</SelectItem>
                <SelectItem value="ku-CKB" className="py-2">🏔️ کوردی (سۆرانی)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Response Method Card */}
          <div className="p-6 rounded-2xl space-y-5" style={cardStyle} dir={isAr ? "rtl" : "ltr"}>
            <div className={`flex items-center ${isAr ? "justify-start flex-row-reverse" : "justify-end"} gap-4`}>
              <div className={`space-y-0.5 ${isAr ? "text-right" : "text-left"}`}>
                <h3 className="font-medium text-sm">{t.response}</h3>
                <p className="text-xs" style={{ color: colors.sub }}>{t.responseDesc}</p>
              </div>
              <div className="p-2.5 rounded-xl" style={iconBgStyle}>
                <MessageSquare className="w-5 h-5" style={{ color: colors.sub }} />
              </div>
            </div>
            <Select value={settings.responseMethod} onValueChange={(v) => updateSetting('responseMethod', v)}>
              <SelectTrigger className={selectTriggerCls} style={selectTriggerStyle}>
                <SelectValue placeholder="اختر طريقة الرد" />
              </SelectTrigger>
              <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                <SelectItem value="mention" className="py-3">عند المنشن</SelectItem>
                <SelectItem value="channel" className="py-3">روم مخصص</SelectItem>
                <SelectItem value="nickname" className="py-3">كنية مخصصة</SelectItem>
              </SelectContent>
            </Select>

            {settings.responseMethod === "channel" && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="space-y-2 pt-2">
                <label className={`text-[10px] uppercase tracking-widest block ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>اختر القناة</label>
                <Select value={settings.responseChannel} onValueChange={(v) => updateSetting('responseChannel', v)}>
                  <SelectTrigger className={selectTriggerCls.replace("h-12", "h-11")} style={selectTriggerStyle}>
                    {loadingChannels ? <Loader2 className="w-4 h-4 animate-spin ml-auto" /> : <SelectValue placeholder="اختر القناة" />}
                  </SelectTrigger>
                  <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                    {channels.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </motion.div>
            )}

            {settings.responseMethod === "nickname" && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="space-y-2 pt-2">
                <label className={`text-[10px] uppercase tracking-widest block ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>الكنية المخصصة</label>
                <input type="text" value={settings.responseNickname} onChange={(e) => updateSetting('responseNickname', e.target.value)} placeholder="مثال: Dodo"
                  className={inputCls} style={inputStyle} />
              </motion.div>
            )}

            {(settings.responseMethod === "mention" || settings.responseMethod === "nickname") && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="space-y-4 pt-2" style={{ borderTop: `1px solid ${colors.border}` }}>
                {/* Allowed Channels */}
                <div className="space-y-2 pt-2">
                  <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : ""}`}>
                    <CheckCircle2 className="w-3.5 h-3.5" style={{ color: "#4ade80" }} />
                    <label className={`text-[10px] uppercase tracking-widest ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>
                      {isAr ? "قنوات مسموحة" : "Allowed Channels"}
                    </label>
                  </div>
                  <p className={`text-[10px] ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>
                    {isAr ? "البوت يستجيب فقط في هذه القنوات (اتركها فارغة للسماح بالكل)" : "Bot only responds in these channels (leave empty for all)"}
                  </p>
                  <Select onValueChange={(v) => { if (!settings.allowedChannels?.includes(v)) updateSetting('allowedChannels', [...(settings.allowedChannels || []), v]); }}>
                    <SelectTrigger className={selectTriggerCls.replace("h-12", "h-10")} style={selectTriggerStyle}>
                      {loadingChannels ? <Loader2 className="w-3.5 h-3.5 animate-spin ml-auto" /> : <SelectValue placeholder={isAr ? "أضف قناة..." : "Add channel..."} />}
                    </SelectTrigger>
                    <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                      {channels.filter(c => !(settings.allowedChannels || []).includes(c.id)).map(c => (
                        <SelectItem key={c.id} value={c.id}>
                          <div className="flex items-center gap-1.5"><Hash className="w-3 h-3 opacity-60" />{c.name}</div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {(settings.allowedChannels || []).length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {settings.allowedChannels.map((cId: string) => {
                        const ch = channels.find(c => c.id === cId);
                        return (
                          <div key={cId} className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium" style={{ background: "rgba(74,222,128,0.12)", color: "#4ade80", border: "1px solid rgba(74,222,128,0.2)" }}>
                            <Hash className="w-3 h-3" />
                            {ch?.name || cId}
                            <button onClick={() => updateSetting('allowedChannels', settings.allowedChannels.filter((x: string) => x !== cId))} className="ml-1 opacity-70 hover:opacity-100"><X className="w-3 h-3" /></button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Blocked Channels */}
                <div className="space-y-2">
                  <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : ""}`}>
                    <ShieldOff className="w-3.5 h-3.5" style={{ color: "#f87171" }} />
                    <label className={`text-[10px] uppercase tracking-widest ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>
                      {isAr ? "قنوات محظورة" : "Blocked Channels"}
                    </label>
                  </div>
                  <p className={`text-[10px] ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>
                    {isAr ? "البوت لا يستجيب في هذه القنوات أبداً" : "Bot never responds in these channels"}
                  </p>
                  <Select onValueChange={(v) => { if (!settings.blockedChannels?.includes(v)) updateSetting('blockedChannels', [...(settings.blockedChannels || []), v]); }}>
                    <SelectTrigger className={selectTriggerCls.replace("h-12", "h-10")} style={selectTriggerStyle}>
                      {loadingChannels ? <Loader2 className="w-3.5 h-3.5 animate-spin ml-auto" /> : <SelectValue placeholder={isAr ? "أضف قناة..." : "Add channel..."} />}
                    </SelectTrigger>
                    <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                      {channels.filter(c => !(settings.blockedChannels || []).includes(c.id)).map(c => (
                        <SelectItem key={c.id} value={c.id}>
                          <div className="flex items-center gap-1.5"><Hash className="w-3 h-3 opacity-60" />{c.name}</div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {(settings.blockedChannels || []).length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {settings.blockedChannels.map((cId: string) => {
                        const ch = channels.find(c => c.id === cId);
                        return (
                          <div key={cId} className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium" style={{ background: "rgba(248,113,113,0.12)", color: "#f87171", border: "1px solid rgba(248,113,113,0.2)" }}>
                            <Hash className="w-3 h-3" />
                            {ch?.name || cId}
                            <button onClick={() => updateSetting('blockedChannels', settings.blockedChannels.filter((x: string) => x !== cId))} className="ml-1 opacity-70 hover:opacity-100"><X className="w-3 h-3" /></button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </div>
        </motion.div>

        <AnimatePresence>
          {hasChanges && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} className="fixed bottom-8 left-0 right-0 flex justify-center z-50 pointer-events-auto px-4">
              <button onClick={() => handleSave()} disabled={isSaving} className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 rounded-full px-8 py-3 flex items-center gap-3 shadow-2xl transition-all active:scale-95" data-testid="button-save-changes">
                {isSaving ? <Loader2 className="w-4 h-4 animate-spin text-white" /> : <div className="w-2 h-2 rounded-full bg-white animate-pulse" />}
                <span className="text-sm font-semibold text-white">{isSaving ? t.saving : t.save}</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {showProModal && <ProModal lang={lang} onClose={() => setShowProModal(false)} planType={proModalPlan} />}
      </div>
    </div>
  );
}
