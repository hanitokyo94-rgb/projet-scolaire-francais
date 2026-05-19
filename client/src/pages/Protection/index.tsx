import { Loader2, X, MousePointer2, Sparkles, Zap, Shield } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import { useParams } from "wouter";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import axios from "axios";
import { useAppTheme } from "@/lib/use-app-theme";
import { SkeletonConfig, doneLoading } from "@/components/ui/skeleton";
import { RULES, DEFAULT_SETTINGS, ACTION_LABELS } from "./constants";
import { ProtectionRule } from "./components/ProtectionRule";
import { WhitelistSection } from "./components/WhitelistSection";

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
      autoAdjust: "Auto Adjust (AI)",
      rules: "Protection Rules",
      mainToggle: "Enable Protection System",
      mainToggleDesc: "Turn all protection features on or off.",
      whitelist: "Exceptions (Whitelist)",
      whitelistDesc: "Roles and users ignored by the protection system."
    },
    ar: {
      title: "حماية السيرفر",
      desc: "تخصيص كامل لأمن وإدارة سيرفرك.",
      autoAdjust: "ضبط تلقائي (AI)",
      rules: "قواعد الحماية",
      mainToggle: "تفعيل نظام الحماية",
      mainToggleDesc: "تشغيل أو إيقاف كافة ميزات الحماية.",
      whitelist: "الاستثناءات (Whitelist)",
      whitelistDesc: "الرتب والمستخدمين الذين يتجاهلهم نظام الحماية."
    }
  }[lang as 'en' | 'ar'];

  const { guildId } = useParams<{ guildId: string }>();
  const { toast } = useToast();
  const [showIntro, setShowIntro] = useState(false);
  const [isActivated, setIsActivated] = useState(false);
  const [initialSettings, setInitialSettings] = useState<any>(null);
  const [settings, setSettings] = useState({ ...DEFAULT_SETTINGS });
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [guildData, setGuildData] = useState<any>(null);
  const [isAutoAdjusting, setIsAutoAdjusting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const [typingText, setTypingText] = useState("");

  const OPENROUTER_KEY = import.meta.env.VITE_OPENROUTER_KEY || '';
  const MODEL = 'arcee-ai/trinity-large-preview:free';

  const moveMouseTo = async (sel: string) => {
    const el = document.querySelector(sel) as HTMLElement;
    if (!el || !containerRef.current) return;
    const cr = containerRef.current.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    setMousePos({ x: er.left - cr.left + er.width / 2, y: er.top - cr.top + er.height / 2 });
    await new Promise(r => setTimeout(r, 800));
  };

  const simulateTyping = async (text: string) => {
    setTypingText("");
    for (let i = 0; i <= text.length; i++) { setTypingText(text.slice(0, i)); await new Promise(r => setTimeout(r, 100)); }
    await new Promise(r => setTimeout(r, 500));
    setTypingText("");
  };

  const handleAutoAdjust = async () => {
    if (isAutoAdjusting) return;
    setIsAutoAdjusting(true);
    try {
      toast({ title: "بدء الضبط التلقائي", description: "يقوم الوكيل الذكي بتحليل السيرفر وضبط الإعدادات..." });
      const prompt = `Analyze this Discord server data and suggest protection settings. 
      Guild Data: ${JSON.stringify({ 
        roles: guildData?.roles?.map((r: any) => ({ name: r.name, id: r.id })),
        memberCount: guildData?.members?.length 
      })}
      Rules: antiSpam, antiLink, antiChannelCreate, antiChannelDelete, antiRoleDelete.
      For each rule, suggest:
      - enabled: true
      - action: one of ["delete", "warn", "timeout", "kick", "ban"]
      - limit: a number (e.g. 5 for spam, 2 for channel creation)
      Also suggest a list of role IDs for "whitelistedRoles" from the provided roles that look like admin or moderator roles.
      Respond ONLY with a JSON object of the suggested settings. Example: {"antiSpam": {"enabled": true, "limit": 5, "action": "timeout"}, "whitelistedRoles": ["id1", "id2"]}`;

      const aiResponse = await axios.post('https://openrouter.ai/api/v1/chat/completions', {
        model: MODEL,
        messages: [{ role: 'user', content: prompt }],
      }, {
        headers: { 'Authorization': `Bearer ${OPENROUTER_KEY}`, 'Content-Type': 'application/json' }
      });

      let suggestedSettings;
      try {
        const content = aiResponse.data.choices[0].message.content;
        suggestedSettings = JSON.parse(content.match(/\{.*\}/s)[0]);
      } catch {
        suggestedSettings = {
          enabled: true, antiSpam: { enabled: true, limit: 5, action: "timeout" },
          antiLink: { enabled: true, action: "delete" }, antiBot: { enabled: true, action: "kick" },
          antiMassMention: { enabled: true, limit: 5, action: "timeout" },
          antiChannelCreate: { enabled: true, limit: 2, action: "kick" },
          antiChannelDelete: { enabled: true, limit: 1, action: "ban" },
          antiRoleDelete: { enabled: true, limit: 1, action: "ban" },
        };
      }

      await moveMouseTo('[data-testid="switch-main-protection"]');
      updateSetting('enabled', true);
      const rules = ['antiSpam', 'antiLink', 'antiChannelCreate', 'antiChannelDelete', 'antiRoleDelete'];
      for (const rule of rules) {
        await moveMouseTo(`[data-testid="switch-${rule}"]`);
        updateSetting(`${rule}.enabled`, true);
        await new Promise(r => setTimeout(r, 400));
        if (suggestedSettings[rule]?.action) {
          await moveMouseTo(`[data-testid="select-action-${rule}"]`);
          updateSetting(`${rule}.action`, suggestedSettings[rule].action);
          await simulateTyping(`تحديد العقوبة: ${ACTION_LABELS[suggestedSettings[rule].action as string] || suggestedSettings[rule].action}`);
          await new Promise(r => setTimeout(r, 400));
        }
        if (suggestedSettings[rule]?.limit !== undefined) {
          await moveMouseTo(`[data-testid="input-limit-${rule}"]`);
          await simulateTyping(suggestedSettings[rule].limit.toString());
          updateSetting(`${rule}.limit`, Number(suggestedSettings[rule].limit));
          await new Promise(r => setTimeout(r, 400));
        }
      }
      setSettings(prev => {
        const final = JSON.parse(JSON.stringify(prev));
        rules.forEach(rule => { if (suggestedSettings[rule]) final[rule] = { ...final[rule], ...suggestedSettings[rule] }; });
        if (suggestedSettings.whitelistedRoles) final.whitelistedRoles = Array.from(new Set([...final.whitelistedRoles, ...suggestedSettings.whitelistedRoles]));
        return final;
      });
      await moveMouseTo('[data-testid="button-save-changes"]');
      await handleSave();
      toast({ title: "اكتمل الضبط التلقائي", description: "تم تحسين إعدادات الحماية بنجاح." });
    } catch (error) {
      toast({ variant: "destructive", title: "خطأ", description: "فشل الضبط التلقائي. يرجى المحاولة لاحقاً." });
    } finally {
      setIsAutoAdjusting(false);
      setMousePos({ x: 0, y: 0 });
      setTypingText("");
    }
  };

  useEffect(() => {
    const fetchProtection = async () => {
      if (!guildId) { doneLoading(setIsLoading, Date.now()); return; }
      const loadStart = Date.now();
      try {
        const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
        const token = session.token;
        if (!token) { doneLoading(setIsLoading, loadStart); return; }
        const guildResponse = await axios.get(`/api/guilds/${guildId}`, { headers: { Authorization: `Bearer ${token}` } });
        setGuildData(guildResponse.data);
        const response = await axios.get(`/api/protection/${guildId}`, { headers: { Authorization: `Bearer ${token}` } });
        if (response.data) {
          setSettings(response.data);
          setInitialSettings(response.data);
          setIsActivated(response.data.activated || false);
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
    <div ref={containerRef} className="relative min-h-screen font-sans selection:bg-white/10 overflow-y-auto overflow-x-hidden" style={{ background: colors.bg, color: colors.text }} dir="rtl">
      <div className="p-4 md:p-8 pb-32">
        <div className="max-w-xl mx-auto flex justify-end mb-4">
          <Button variant="outline" onClick={handleAutoAdjust} disabled={isAutoAdjusting}
            className="rounded-full gap-2 px-5 h-10 shrink-0" style={{ borderColor: colors.border, color: colors.text, background: "transparent" }}
            data-testid="button-auto-adjust">
            {isAutoAdjusting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span className="text-sm">{t.autoAdjust}</span>
          </Button>
        </div>

        {isAutoAdjusting && (
          <motion.div animate={{ x: mousePos.x, y: mousePos.y }} transition={{ type: "spring", stiffness: 50, damping: 15 }}
            className="absolute z-[9999] pointer-events-none" style={{ left: 0, top: 0 }}>
            <div className="relative">
              <MousePointer2 className="w-6 h-6 text-orange-500 fill-orange-500 drop-shadow-[0_0_10px_rgba(249,115,22,0.5)]" />
              <motion.div animate={{ scale: [1, 1.5, 1], opacity: [0.5, 0, 0.5] }} transition={{ repeat: Infinity, duration: 1.5 }} className="absolute -inset-2 bg-orange-500/20 rounded-full" />
              {typingText && (
                <motion.div initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }}
                  className="absolute left-8 top-0 bg-orange-500 text-white px-3 py-1 rounded-lg text-sm font-bold shadow-xl border border-white/20 whitespace-nowrap">
                  {typingText}
                  <motion.span animate={{ opacity: [1, 0] }} transition={{ repeat: Infinity, duration: 0.5 }} className="inline-block w-1 h-4 bg-white ml-1 align-middle" />
                </motion.div>
              )}
            </div>
          </motion.div>
        )}

        <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="max-w-xl mx-auto space-y-10">
          <div className="space-y-3">
            <div className="flex items-center justify-between p-5 rounded-2xl transition-all" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
              <Switch checked={settings.enabled} onCheckedChange={(v) => updateSetting('enabled', v)}
                data-testid="switch-main-protection" className="data-[state=checked]:bg-orange-500" />
              <div className="text-right">
                <h3 className="font-medium text-sm">{t.mainToggle}</h3>
                <p className="text-xs" style={{ color: colors.sub }}>{t.mainToggleDesc}</p>
              </div>
            </div>

            <p className="text-[10px] font-bold uppercase tracking-widest px-1 pt-4 text-right" style={{ color: colors.sub }}>{t.rules}</p>

            {RULES.map(rule => (
              <ProtectionRule key={rule.id} ruleId={rule.id}
                ruleSettings={(settings as any)[rule.id]} onUpdate={updateSetting} colors={colors} isDark={isDark} />
            ))}

            <p className="text-[10px] font-bold uppercase tracking-widest px-1 pt-4 text-right" style={{ color: colors.sub }}>{t.whitelist}</p>
            <WhitelistSection settings={settings} guildData={guildData} onUpdate={updateSetting} colors={colors} isDark={isDark} t={t} />
          </div>
        </motion.div>

        <AnimatePresence>
          {(hasChanges || isAutoAdjusting) && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
              className="fixed bottom-8 left-0 right-0 flex justify-center z-50 pointer-events-auto px-4">
              <button onClick={handleSave} disabled={isSaving || isAutoAdjusting}
                className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 rounded-full px-8 py-3 flex items-center gap-3 shadow-2xl transition-all active:scale-95"
                data-testid="button-save-changes">
                {isSaving || isAutoAdjusting ? <Loader2 className="w-4 h-4 animate-spin text-white" /> : <div className="w-2 h-2 rounded-full bg-white animate-pulse" />}
                <span className="text-sm font-semibold text-white">{isAutoAdjusting ? 'جاري الضبط...' : 'حفظ التغييرات'}</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
