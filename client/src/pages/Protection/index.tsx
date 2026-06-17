import { Loader2, Zap, Shield } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { useParams } from "wouter";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import axios from "axios";
import { useAppTheme } from "@/lib/use-app-theme";
import { SkeletonConfig, doneLoading } from "@/components/ui/skeleton";
import { usePermissions } from "@/hooks/use-permissions";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { RULES, DEFAULT_SETTINGS } from "./constants";
import { ProtectionRule } from "./components/ProtectionRule";
import { WhitelistSection } from "./components/WhitelistSection";
import { AutoRestoreSection } from "./components/AutoRestoreSection";
import { LogChannelSection } from "./components/LogChannelSection";

export default function Protection() {
  const { isDark, colors } = useAppTheme();
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const isAr = lang === "ar";

  useEffect(() => {
    const h = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", h as EventListener);
    return () => window.removeEventListener("lang-change", h as EventListener);
  }, []);

  const t = {
    en: {
      title: "Server Protection",
      desc: "Full customization for your server's security and management.",
      rules: "Protection Rules",
      mainToggle: "Enable Protection System",
      mainToggleDesc: "Turn all protection features on or off.",
      whitelist: "Exceptions (Whitelist)",
      whitelistDesc: "Roles and users ignored by the protection system."
    },
    ar: {
      title: "حماية السيرفر",
      desc: "تخصيص كامل لأمن وإدارة سيرفرك.",
      rules: "قواعد الحماية",
      mainToggle: "تفعيل نظام الحماية",
      mainToggleDesc: "تشغيل أو إيقاف كافة ميزات الحماية.",
      whitelist: "الاستثناءات (Whitelist)",
      whitelistDesc: "الرتب والمستخدمين الذين يتجاهلهم نظام الحماية."
    },
    fr: {
      title: "Protection du Serveur",
      desc: "Personnalisation complète de la sécurité et de la gestion de votre serveur.",
      rules: "Règles de Protection",
      mainToggle: "Activer le Système de Protection",
      mainToggleDesc: "Activer ou désactiver toutes les fonctionnalités de protection.",
      whitelist: "Exceptions (Liste Blanche)",
      whitelistDesc: "Rôles et utilisateurs ignorés par le système de protection."
    }
  }[(lang as 'en' | 'ar' | 'fr') || 'en'] || {
    title: "Server Protection",
    desc: "Full customization for your server's security and management.",
    rules: "Protection Rules",
    mainToggle: "Enable Protection System",
    mainToggleDesc: "Turn all protection features on or off.",
    whitelist: "Exceptions (Whitelist)",
    whitelistDesc: "Roles and users ignored by the protection system."
  };

  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_protection");
  const { toast } = useToast();
  const [showIntro, setShowIntro] = useState(false);
  const [isActivated, setIsActivated] = useState(false);
  const [initialSettings, setInitialSettings] = useState<any>(null);
  const [settings, setSettings] = useState({ ...DEFAULT_SETTINGS });
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [guildData, setGuildData] = useState<any>(null);
  const [backups, setBackups] = useState<any[]>([]);
  const [channels, setChannels] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchProtection = async () => {
      if (!guildId) { doneLoading(setIsLoading, Date.now()); return; }
      const loadStart = Date.now();
      try {
        const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
        const token = session.token;
        if (!token) { doneLoading(setIsLoading, loadStart); return; }
        const [guildResponse, protectionResponse, backupsResponse, channelsResponse] = await Promise.all([
          axios.get(`/api/guilds/${guildId}`, { headers: { Authorization: `Bearer ${token}` } }),
          axios.get(`/api/protection/${guildId}`, { headers: { Authorization: `Bearer ${token}` } }),
          axios.get(`/api/rollback/${guildId}`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: [] })),
          axios.get(`/api/guilds/${guildId}/channels`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: [] })),
        ]);
        setGuildData(guildResponse.data);
        setBackups(backupsResponse.data || []);
        setChannels(channelsResponse.data || []);
        if (protectionResponse.data) {
          setSettings(protectionResponse.data);
          setInitialSettings(protectionResponse.data);
          setIsActivated(protectionResponse.data.activated || false);
        } else setShowIntro(true);
      } catch { setShowIntro(true); } finally { doneLoading(setIsLoading, loadStart); }
    };
    fetchProtection();
  }, [guildId]);

  useEffect(() => {
    if (initialSettings) setHasChanges(JSON.stringify(settings) !== JSON.stringify(initialSettings));
  }, [settings, initialSettings]);

  const handleSave = async () => {
    if (!guildId) return;
    setIsSaving(true);
    try {
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      const token = session.token;
      await axios.post(`/api/protection/update`, { guildId, settings: { ...settings, activated: true } }, { headers: { Authorization: `Bearer ${token}` } });
      setInitialSettings({...settings});
      setHasChanges(false);
      setIsActivated(true);
      toast({ title: "تم الحفظ", description: "تم حفظ إعدادات الحماية بنجاح" });
    } catch { toast({ variant: "destructive", title: "خطأ", description: "فشل حفظ الإعدادات" }); }
    finally { setIsSaving(false); }
  };

  const updateSetting = (path: string, value: any) => {
    const keys = path.split('.');
    setSettings(prev => {
      const next = JSON.parse(JSON.stringify(prev));
      let current = next;
      for (let i = 0; i < keys.length - 1; i++) current = current[keys[i]];
      current[keys[keys.length - 1]] = value;
      return next;
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen p-6" style={{ background: colors.bg }}>
        <div className="max-w-xl mx-auto"><SkeletonConfig /></div>
      </div>
    );
  }

  if (showIntro && !isActivated) {
    const IntroIcon = ({ Icon, title, desc }: { Icon: any; title: string; desc: string }) => (
      <div className="flex items-start gap-4 p-4 rounded-2xl transition-colors" style={{ border: `1px solid ${colors.border}`, background: colors.card }}>
        <div className="mt-1"><Icon className="w-5 h-5" style={{ color: "#E8380D" }} /></div>
        <div className="space-y-1 text-right"><h4 className="font-medium" style={{ color: colors.text }}>{title}</h4><p className="text-sm leading-relaxed" style={{ color: colors.sub }}>{desc}</p></div>
      </div>
    );
    return (
      <div className="min-h-screen flex items-center justify-center p-6" style={{ background: colors.bg }}>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-[440px]">
          <div className="space-y-8">
            <div className="space-y-2 text-center">
              <h1 className="text-4xl font-semibold tracking-tight" style={{ color: colors.text }}>حماية السيرفر</h1>
              <p className="text-lg leading-relaxed" style={{ color: colors.sub }}>نظام ذكاء اصطناعي متطور لمراقبة سيرفرك ومنع التخريب تلقائياً وبدقة عالية.</p>
            </div>
            <div className="space-y-4">
              <IntroIcon Icon={Zap} title="التعرف الذكي على السبام" desc="تحليل أنماط الرسائل ومنع الإزعاج والروابط الضارة فوراً." />
              <IntroIcon Icon={Shield} title="حماية الهيكل الأساسي" desc="مراقبة التغييرات في القنوات والرتب ومنع العمليات التخريبية الجماعية." />
            </div>
            <div className="pt-4">
              <Button onClick={() => { setIsActivated(true); setShowIntro(false); handleSave(); }}
                className="w-full h-14 rounded-full text-lg font-medium transition-all active:scale-[0.98]" style={{ background: "#E8380D", color: "#fff" }}>
                تفعيل الحماية الآن
              </Button>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen font-sans selection:bg-white/10 overflow-y-auto overflow-x-hidden" style={{ background: colors.bg, color: colors.text }} dir="rtl">
      <div className="p-4 md:p-8 pb-32">
        <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="max-w-xl mx-auto space-y-10">
          {readOnly && <ReadOnlyBanner lang={lang} />}
          <div className="space-y-3">
            <div className="flex items-center justify-between p-5 rounded-2xl transition-all" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
              <div className="text-right">
                <h3 className="font-medium text-sm">{t.mainToggle}</h3>
                <p className="text-xs" style={{ color: colors.sub }}>{t.mainToggleDesc}</p>
              </div>
              <Switch checked={settings.enabled} onCheckedChange={(v) => updateSetting('enabled', v)}
                data-testid="switch-main-protection" className="data-[state=checked]:bg-orange-500" />
            </div>

            <p className="text-[10px] font-bold uppercase tracking-widest px-1 pt-4 text-right" style={{ color: colors.sub }}>{t.rules}</p>

            {RULES.map(rule => (
              <ProtectionRule key={rule.id} ruleId={rule.id}
                ruleSettings={(settings as any)[rule.id]} onUpdate={updateSetting} colors={colors} isDark={isDark} />
            ))}

            <p className="text-[10px] font-bold uppercase tracking-widest px-1 pt-4 text-right" style={{ color: colors.sub }}>{t.whitelist}</p>
            <WhitelistSection settings={settings} guildData={guildData} onUpdate={updateSetting} colors={colors} isDark={isDark} t={t} />

            <div className="pt-4" />
            <AutoRestoreSection settings={settings} backups={backups} onUpdate={updateSetting} colors={colors} isDark={isDark} />

            <div className="pt-4" />
            <LogChannelSection settings={settings} channels={channels} onUpdate={updateSetting} colors={colors} isDark={isDark} />
          </div>
        </motion.div>

        <AnimatePresence>
          {hasChanges && !readOnly && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
              className="fixed bottom-8 left-0 right-0 flex justify-center z-50 pointer-events-auto px-4">
              <button onClick={handleSave} disabled={isSaving}
                className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 rounded-full px-8 py-3 flex items-center gap-3 shadow-2xl transition-all active:scale-95"
                data-testid="button-save-changes">
                {isSaving ? <Loader2 className="w-4 h-4 animate-spin text-white" /> : <div className="w-2 h-2 rounded-full bg-white animate-pulse" />}
                <span className="text-sm font-semibold text-white">حفظ التغييرات</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
