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
import { getServerSetupT } from "./constants";
import { SkeletonConfig, doneLoading } from "@/components/ui/skeleton";
import { LanguageSelect } from "./components/LanguageSelect";
import { usePermissions } from "@/hooks/use-permissions";
import { ReadOnlyBanner } from "@/components/permission-gate";

export default function ServerSetup() {
  const { isDark, colors } = useAppTheme();
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const t = getServerSetupT(lang);
  const isAr = lang === "ar";

  useEffect(() => {
    const handleLangChange = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", handleLangChange as EventListener);
    return () => window.removeEventListener("lang-change", handleLangChange as EventListener);
  }, []);

  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_server_setup");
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
  const [isLoading, setIsLoading] = useState(true);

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
          setChannels(res.data.filter((c: any) => c.type === 0 || c.type === 5));
        } catch { console.error("Failed to fetch channels"); } finally { setLoadingChannels(false); }
      }
    };
    fetchChannels();
  }, [settings.responseMethod, guildId]);

  useEffect(() => {
    const fetchSettings = async () => {
      if (!guildId) { doneLoading(setIsLoading, Date.now()); return; }
      const loadStart = Date.now();
      try {
        const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
        const token = session.token;
        if (!token) { doneLoading(setIsLoading, loadStart); return; }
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
      } catch { console.error("Failed to fetch settings"); } finally { doneLoading(setIsLoading, loadStart); }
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
    if (!guildId || readOnly) return;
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
    if (plan === 'MAX') { if (subLevel !== 'MAX') { setProModalPlan('MAX'); setShowProModal(true); return; } }
    if (plan === 'PRO') { if (subLevel === 'free') { setProModalPlan('PRO'); setShowProModal(true); return; } if (subLevel === 'MAX') return; }
    updateSetting('plan', plan);
  };

  const hasSub = !!subscription && subscription.status === 'active';
  const inputCls = `w-full h-12 rounded-xl px-4 text-sm outline-none transition-all ${isAr ? "text-right" : "text-left"}`;
  const inputStyle = { background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", border: `1px solid ${colors.border}`, color: colors.text };
  const selectTriggerCls = `w-full h-12 rounded-xl px-4 text-sm ${isAr ? "text-right" : "text-left"}`;
  const selectTriggerStyle = { background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", borderColor: colors.border, color: colors.text };
  const cardStyle: React.CSSProperties = { background: colors.card, border: `1px solid ${colors.border}` };
  const iconBgStyle: React.CSSProperties = { background: isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB" };

  if (isLoading) {
    return (
      <div className="min-h-screen" style={{ background: colors.bg }}>
        <div className="p-4 md:p-8 max-w-xl mx-auto"><SkeletonConfig /></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen font-sans" style={{ background: colors.bg, color: colors.text }}>
      <div className="p-4 md:p-8 pb-32">
        <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="max-w-xl mx-auto space-y-4">

          {readOnly && <ReadOnlyBanner lang={lang} />}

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

          <div className="p-6 rounded-2xl space-y-5" style={cardStyle} dir={isAr ? "rtl" : "ltr"}>
            <div className={`space-y-0.5 ${isAr ? "text-right" : "text-left"}`}>
              <h3 className="font-medium text-sm">{t.plan}</h3>
              <p className="text-xs" style={{ color: colors.sub }}>{t.planDesc}</p>
            </div>
            <div className="flex rounded-xl overflow-hidden" style={{ border: `1px solid ${colors.border}`, background: isDark ? "rgba(255,255,255,0.02)" : "#F5F5F5" }}>
              {[
                { id: "free", label: t.free, cls: settings.plan === "free" ? "bg-orange-500 text-white" : "" },
                { id: "PRO", label: "PRO", cls: settings.plan === "PRO" ? "bg-orange-500 text-white" : "" },
                { id: "MAX", label: "MAX ∞", cls: settings.plan === "MAX" ? "text-white" : "", styles: settings.plan === "MAX" ? { background: "linear-gradient(135deg, #7c3aed, #4f46e5)" } as React.CSSProperties : {} },
              ].map(p => (
                <button key={p.id} onClick={() => onPlanChange(p.id)} disabled={loadingSub}
                  className={`flex-1 py-3 text-sm font-medium transition-all ${p.cls}`}
                  style={settings.plan !== p.id ? { color: colors.sub } : (p.styles || {})}>
                  {p.label}
                </button>
              ))}
            </div>
            <div className={`text-xs ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>
              {settings.plan === "free" ? t.freeDesc : settings.plan === "MAX" ? t.maxDesc : t.proDesc}
            </div>
            <div className="flex items-center justify-between pt-3" style={{ borderTop: `1px solid ${colors.border}` }}>
              {loadingSub ? (
                <div className="flex items-center gap-2 text-xs" style={{ color: colors.sub }}><Loader2 className="w-3 h-3 animate-spin" /></div>
              ) : hasSub ? (
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="text-xs" style={{ color: colors.sub }}>{t.activeSub}</span>
                  {subscription?.expiresAt && <span className="text-xs" style={{ color: colors.sub }}>· {new Date(subscription.expiresAt).toLocaleDateString(isAr ? "ar-SA" : "en-US")}</span>}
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
            <LanguageSelect value={settings.language} onChange={(v) => updateSetting("language", v)} isAr={isAr} />
          </div>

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
            <Select value={settings.responseMethod} onValueChange={(v) => updateSetting("responseMethod", v)}>
              <SelectTrigger className={selectTriggerCls} style={selectTriggerStyle}>
                <SelectValue placeholder={isAr ? "اختر طريقة الرد" : "Select response method"} />
              </SelectTrigger>
              <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                <SelectItem value="mention" className="py-3">{isAr ? "عند المنشن" : "Mention"}</SelectItem>
                <SelectItem value="channel" className="py-3">{isAr ? "روم مخصص" : "Channel"}</SelectItem>
                <SelectItem value="nickname" className="py-3">{isAr ? "كنية مخصصة" : "Nickname"}</SelectItem>
              </SelectContent>
            </Select>

            {settings.responseMethod === "channel" && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="space-y-2 pt-2">
                <label className={`text-[10px] uppercase tracking-widest block ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>{isAr ? "اختر القناة" : "Select Channel"}</label>
                <Select value={settings.responseChannel} onValueChange={(v) => updateSetting("responseChannel", v)}>
                  <SelectTrigger className={selectTriggerCls.replace("h-12", "h-11")} style={selectTriggerStyle}>
                    {loadingChannels ? <Loader2 className="w-4 h-4 animate-spin ml-auto" /> : <SelectValue placeholder={isAr ? "اختر القناة" : "Select Channel"} />}
                  </SelectTrigger>
                  <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                    {channels.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </motion.div>
            )}

            {settings.responseMethod === "nickname" && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="space-y-2 pt-2">
                <label className={`text-[10px] uppercase tracking-widest block ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>{isAr ? "الكنية المخصصة" : "Custom Nickname"}</label>
                <input type="text" value={settings.responseNickname} onChange={(e) => updateSetting("responseNickname", e.target.value)} placeholder={isAr ? "مثال: Dodo" : "e.g. Dodo"}
                  className={inputCls} style={inputStyle} />
              </motion.div>
            )}

            {(settings.responseMethod === "mention" || settings.responseMethod === "nickname") && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="space-y-4 pt-2" style={{ borderTop: `1px solid ${colors.border}` }}>
                <div className="space-y-2 pt-2">
                  <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : ""}`}>
                    <CheckCircle2 className="w-3.5 h-3.5" style={{ color: "#4ade80" }} />
                    <label className={`text-[10px] uppercase tracking-widest ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>{t.allowedChannels}</label>
                  </div>
                  <p className={`text-[10px] ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>{t.allowedDesc}</p>
                  <Select onValueChange={(v) => { if (!settings.allowedChannels?.includes(v)) updateSetting("allowedChannels", [...(settings.allowedChannels || []), v]); }}>
                    <SelectTrigger className={selectTriggerCls.replace("h-12", "h-10")} style={selectTriggerStyle}>
                      {loadingChannels ? <Loader2 className="w-3.5 h-3.5 animate-spin ml-auto" /> : <SelectValue placeholder={isAr ? "أضف قناة..." : "Add channel..."} />}
                    </SelectTrigger>
                    <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                      {channels.filter(c => !(settings.allowedChannels || []).includes(c.id)).map(c => (
                        <SelectItem key={c.id} value={c.id}><div className="flex items-center gap-1.5"><Hash className="w-3 h-3 opacity-60" />{c.name}</div></SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {(settings.allowedChannels || []).length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {settings.allowedChannels.map((cId: string) => {
                        const ch = channels.find(c => c.id === cId);
                        return (
                          <div key={cId} className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium" style={{ background: "rgba(74,222,128,0.12)", color: "#4ade80", border: "1px solid rgba(74,222,128,0.2)" }}>
                            <Hash className="w-3 h-3" />{ch?.name || cId}
                            <button onClick={() => updateSetting("allowedChannels", settings.allowedChannels.filter((x: string) => x !== cId))} className="ml-1 opacity-70 hover:opacity-100"><X className="w-3 h-3" /></button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : ""}`}>
                    <ShieldOff className="w-3.5 h-3.5" style={{ color: "#f87171" }} />
                    <label className={`text-[10px] uppercase tracking-widest ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>{t.blockedChannels}</label>
                  </div>
                  <p className={`text-[10px] ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>{t.blockedDesc}</p>
                  <Select onValueChange={(v) => { if (!settings.blockedChannels?.includes(v)) updateSetting("blockedChannels", [...(settings.blockedChannels || []), v]); }}>
                    <SelectTrigger className={selectTriggerCls.replace("h-12", "h-10")} style={selectTriggerStyle}>
                      {loadingChannels ? <Loader2 className="w-3.5 h-3.5 animate-spin ml-auto" /> : <SelectValue placeholder={isAr ? "أضف قناة..." : "Add channel..."} />}
                    </SelectTrigger>
                    <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                      {channels.filter(c => !(settings.blockedChannels || []).includes(c.id)).map(c => (
                        <SelectItem key={c.id} value={c.id}><div className="flex items-center gap-1.5"><Hash className="w-3 h-3 opacity-60" />{c.name}</div></SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {(settings.blockedChannels || []).length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {settings.blockedChannels.map((cId: string) => {
                        const ch = channels.find(c => c.id === cId);
                        return (
                          <div key={cId} className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium" style={{ background: "rgba(248,113,113,0.12)", color: "#f87171", border: "1px solid rgba(248,113,113,0.2)" }}>
                            <Hash className="w-3 h-3" />{ch?.name || cId}
                            <button onClick={() => updateSetting("blockedChannels", settings.blockedChannels.filter((x: string) => x !== cId))} className="ml-1 opacity-70 hover:opacity-100"><X className="w-3 h-3" /></button>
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
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
              className="fixed bottom-8 left-0 right-0 flex justify-center z-50 pointer-events-auto px-4">
              <button onClick={() => handleSave()} disabled={isSaving}
                className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 rounded-full px-8 py-3 flex items-center gap-3 shadow-2xl transition-all active:scale-95"
                data-testid="button-save-changes">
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
