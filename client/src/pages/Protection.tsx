import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, X, MousePointer2, Sparkles, Zap, Shield } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import { useParams } from "wouter";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import axios from "axios";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { useAppTheme } from "@/lib/use-app-theme";

export default function Protection() {
  const { isDark, colors } = useAppTheme();
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  
  useEffect(() => {
    const handleLangChange = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", handleLangChange as EventListener);
    return () => window.removeEventListener("lang-change", handleLangChange as EventListener);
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
  const [settings, setSettings] = useState({
    enabled: false,
    antiSpam: { enabled: true, limit: 5, action: "timeout" },
    antiLink: { enabled: true, action: "delete" },
    antiWords: { enabled: true, words: [], action: "delete" },
    antiSwear: { enabled: true, words: ["كلمة1", "كلمة2"], action: "delete" },
    antiRaid: { enabled: true, minAccountAgeDays: 7, action: "kick" },
    antiBot: { enabled: true, action: "kick" },
    antiMassMention: { enabled: true, limit: 5, action: "timeout" },
    antiChannelCreate: { enabled: true, limit: 3, action: "kick" },
    antiChannelDelete: { enabled: true, limit: 2, action: "ban" },
    antiRoleCreate: { enabled: true, limit: 3, action: "kick" },
    antiRoleDelete: { enabled: true, limit: 2, action: "ban" },
    antiNSFW: { enabled: false, action: "delete" },
    whitelistedRoles: [] as string[],
    whitelistedUsers: [] as string[],
  });

  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [guildData, setGuildData] = useState<any>(null);
  const [isAutoAdjusting, setIsAutoAdjusting] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  const OPENROUTER_KEY = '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';
  const MODEL = 'arcee-ai/trinity-large-preview:free';

  const [typingText, setTypingText] = useState("");

  const moveMouseTo = async (elementSelector: string) => {
    const element = document.querySelector(elementSelector) as HTMLElement;
    if (!element || !containerRef.current) return;

    const containerRect = containerRef.current.getBoundingClientRect();
    const elementRect = element.getBoundingClientRect();

    const targetX = elementRect.left - containerRect.left + elementRect.width / 2;
    const targetY = elementRect.top - containerRect.top + elementRect.height / 2;

    setMousePos({ x: targetX, y: targetY });
    await new Promise(r => setTimeout(r, 800));
  };

  const simulateTyping = async (text: string) => {
    setTypingText("");
    for (let i = 0; i <= text.length; i++) {
      setTypingText(text.slice(0, i));
      await new Promise(r => setTimeout(r, 100));
    }
    await new Promise(r => setTimeout(r, 500));
    setTypingText("");
  };

  const handleAutoAdjust = async () => {
    if (isAutoAdjusting) return;
    setIsAutoAdjusting(true);
    
    try {
      toast({
        title: "بدء الضبط التلقائي",
        description: "يقوم الوكيل الذكي بتحليل السيرفر وضبط الإعدادات...",
      });

      // Step 1: Analyze roles/members via AI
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
        headers: {
          'Authorization': `Bearer ${OPENROUTER_KEY}`,
          'Content-Type': 'application/json'
        }
      });

      let suggestedSettings;
      try {
        const content = aiResponse.data.choices[0].message.content;
        suggestedSettings = JSON.parse(content.match(/\{.*\}/s)[0]);
      } catch (e) {
        // Fallback robust settings
        suggestedSettings = {
          enabled: true,
          antiSpam: { enabled: true, limit: 5, action: "timeout" },
          antiLink: { enabled: true, action: "delete" },
          antiBot: { enabled: true, action: "kick" },
          antiMassMention: { enabled: true, limit: 5, action: "timeout" },
          antiChannelCreate: { enabled: true, limit: 2, action: "kick" },
          antiChannelDelete: { enabled: true, limit: 1, action: "ban" },
          antiRoleDelete: { enabled: true, limit: 1, action: "ban" },
        };
      }

      // Visual Simulation
      await moveMouseTo('[data-testid="switch-main-protection"]');
      updateSetting('enabled', true);
      
      const rules = ['antiSpam', 'antiLink', 'antiChannelCreate', 'antiChannelDelete', 'antiRoleDelete'];
      for (const rule of rules) {
        await moveMouseTo(`[data-testid="switch-${rule}"]`);
        updateSetting(`${rule}.enabled`, true);
        await new Promise(r => setTimeout(r, 400));
        
        if (suggestedSettings[rule]?.action) {
          const actionSelector = `[data-testid="select-action-${rule}"]`;
          await moveMouseTo(actionSelector);
          updateSetting(`${rule}.action`, suggestedSettings[rule].action);
          const actionLabel = {
            delete: "حذف فقط",
            warn: "تحذير",
            timeout: "إسكات (Timeout)",
            kick: "طرد",
            ban: "باند"
          }[suggestedSettings[rule].action as string] || suggestedSettings[rule].action;
          await simulateTyping(`تحديد العقوبة: ${actionLabel}`);
          await new Promise(r => setTimeout(r, 400));
        }
        
        if (suggestedSettings[rule]?.limit !== undefined) {
          const limitSelector = `[data-testid="input-limit-${rule}"]`;
          await moveMouseTo(limitSelector);
          await simulateTyping(suggestedSettings[rule].limit.toString());
          updateSetting(`${rule}.limit`, Number(suggestedSettings[rule].limit));
          await new Promise(r => setTimeout(r, 400));
        }
      }

      // Final synchronization for any settings not covered in the loop
      setSettings(prev => {
        const final = JSON.parse(JSON.stringify(prev));
        rules.forEach(rule => {
          if (suggestedSettings[rule]) {
            final[rule] = { ...final[rule], ...suggestedSettings[rule] };
          }
        });
        if (suggestedSettings.whitelistedRoles) {
          final.whitelistedRoles = Array.from(new Set([...final.whitelistedRoles, ...suggestedSettings.whitelistedRoles]));
        }
        return final;
      });

      await moveMouseTo('[data-testid="button-save-changes"]');
      await handleSave();

      toast({
        title: "اكتمل الضبط التلقائي",
        description: "تم تحسين إعدادات الحماية بنجاح.",
      });

    } catch (error) {
      console.error("Auto adjust failed:", error);
      toast({
        variant: "destructive",
        title: "خطأ",
        description: "فشل الضبط التلقائي. يرجى المحاولة لاحقاً.",
      });
    } finally {
      setIsAutoAdjusting(false);
      setMousePos({ x: 0, y: 0 });
      setTypingText("");
    }
  };

  useEffect(() => {
    const fetchProtection = async () => {
      if (!guildId) return;
      try {
        const sessionStr = localStorage.getItem("auth_session");
        const session = JSON.parse(sessionStr || "{}");
        const token = session.token;
        if (!token) return;

        // Fetch guild members and roles for selection
        const guildResponse = await axios.get(`/api/guilds/${guildId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        console.log("Guild data received:", guildResponse.data);
        setGuildData(guildResponse.data);

        const response = await axios.get(`/api/protection/${guildId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        
        if (response.data) {
          setSettings(response.data);
          setInitialSettings(response.data);
          setIsActivated(response.data.activated || false);
        } else {
          setShowIntro(true);
        }
      } catch (error) {
        console.error("Failed to fetch protection settings:", error);
        setShowIntro(true);
      }
    };
    fetchProtection();
  }, [guildId]);

  useEffect(() => {
    if (initialSettings) {
      const changed = JSON.stringify(settings) !== JSON.stringify(initialSettings);
      setHasChanges(changed);
    }
  }, [settings, initialSettings]);

  const handleSave = async () => {
    if (!guildId) return;
    setIsSaving(true);
    try {
      const sessionStr = localStorage.getItem("auth_session");
      const session = JSON.parse(sessionStr || "{}");
      const token = session.token;
      
      await axios.post(`/api/protection/update`, {
        guildId,
        settings: { ...settings, activated: true }
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      setInitialSettings({...settings});
      setHasChanges(false);
      setIsActivated(true);
      
      toast({
        title: "تم الحفظ",
        description: "تم حفظ إعدادات الحماية بنجاح",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "خطأ",
        description: "فشل حفظ الإعدادات",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const updateSetting = (path: string, value: any) => {
    const keys = path.split('.');
    setSettings(prev => {
      const next = JSON.parse(JSON.stringify(prev));
      let current = next;
      for (let i = 0; i < keys.length - 1; i++) {
        current = current[keys[i]];
      }
      current[keys[keys.length - 1]] = value;
      return next;
    });
  };

  if (showIntro && !isActivated) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6" style={{ background: colors.bg }}>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="w-full max-w-[440px]"
        >
          <div className="space-y-8">
            <div className="space-y-2 text-center">
              <h1 className="text-4xl font-semibold tracking-tight" style={{ color: colors.text }}>حماية السيرفر</h1>
              <p className="text-lg leading-relaxed" style={{ color: colors.sub }}>
                نظام ذكاء اصطناعي متطور لمراقبة سيرفرك ومنع التخريب تلقائياً وبدقة عالية.
              </p>
            </div>

            <div className="space-y-4">
              {[
                { Icon: Zap, title: "التعرف الذكي على السبام", desc: "تحليل أنماط الرسائل ومنع الإزعاج والروابط الضارة فوراً." },
                { Icon: Shield, title: "حماية الهيكل الأساسي", desc: "مراقبة التغييرات في القنوات والرتب ومنع العمليات التخريبية الجماعية." },
              ].map(({ Icon, title, desc }) => (
                <div key={title} className="flex items-start gap-4 p-4 rounded-2xl transition-colors" style={{ border: `1px solid ${colors.border}`, background: colors.card }}>
                  <div className="mt-1">
                    <Icon className="w-5 h-5" style={{ color: "#E8380D" }} />
                  </div>
                  <div className="space-y-1 text-right">
                    <h4 className="font-medium" style={{ color: colors.text }}>{title}</h4>
                    <p className="text-sm leading-relaxed" style={{ color: colors.sub }}>{desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-4">
              <Button
                onClick={() => { setIsActivated(true); setShowIntro(false); handleSave(); }}
                className="w-full h-14 rounded-full text-lg font-medium transition-all active:scale-[0.98]"
                style={{ background: "#E8380D", color: "#fff" }}
              >
                تفعيل الحماية الآن
              </Button>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  const isAr = lang === "ar";

  return (
    <div ref={containerRef} className="relative min-h-screen font-sans selection:bg-white/10 overflow-y-auto overflow-x-hidden" style={{ background: colors.bg, color: colors.text }} dir={isAr ? "rtl" : "ltr"}>
      <div className="p-4 md:p-8 pb-32">
        <div className="max-w-xl mx-auto flex justify-end mb-4">
          <Button
            variant="outline"
            onClick={handleAutoAdjust}
            disabled={isAutoAdjusting}
            className="rounded-full gap-2 px-5 h-10 shrink-0"
            style={{ borderColor: colors.border, color: colors.text, background: "transparent" }}
            data-testid="button-auto-adjust"
          >
            {isAutoAdjusting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span className="text-sm">{t.autoAdjust}</span>
          </Button>
        </div>

      {/* AI Cursor Animation */}
      {isAutoAdjusting && (
        <motion.div
          animate={{ x: mousePos.x, y: mousePos.y }}
          transition={{ type: "spring", stiffness: 50, damping: 15 }}
          className="absolute z-[9999] pointer-events-none"
          style={{ left: 0, top: 0 }}
        >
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

          {/* Main Toggle */}
          <div className="flex items-center justify-between p-5 rounded-2xl transition-all" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
            <Switch
              checked={settings.enabled}
              onCheckedChange={(v) => updateSetting('enabled', v)}
              data-testid="switch-main-protection"
              className="data-[state=checked]:bg-orange-500"
            />
            <div className={isAr ? "text-right" : "text-left"}>
              <h3 className="font-medium text-sm">{t.mainToggle}</h3>
              <p className="text-xs" style={{ color: colors.sub }}>{t.mainToggleDesc}</p>
            </div>
          </div>

          {/* Section Label */}
          <p className={`text-[10px] font-bold uppercase tracking-widest px-1 pt-4 ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>{t.rules}</p>

          {/* Protection Rules */}
          {[
            { id: 'antiSpam', title: 'حماية من السبام', desc: 'تحديد عدد الرسائل المسموحة' },
            { id: 'antiLink', title: 'منع الروابط', desc: 'حذف الرسائل التي تحتوي على روابط' },
            { id: 'antiSwear', title: 'حماية من السب', desc: 'اكتشاف الكلمات البذيئة والسب' },
            { id: 'antiRaid', title: 'حماية من الغزو (Anti-Raid)', desc: 'منع الحسابات الجديدة والمشبوهة' },
            { id: 'antiBot', title: 'حماية من البوتات', desc: 'طرد البوتات غير الموثوقة' },
            { id: 'antiMassMention', title: 'منع المنشن الجماعي', desc: 'الحد من التذكيرات الجماعية المزعجة' },
            { id: 'antiChannelCreate', title: 'إنشاء القنوات', desc: 'الحد من إنشاء القنوات المتكرر' },
            { id: 'antiChannelDelete', title: 'حذف القنوات', desc: 'منع حذف القنوات بشكل جماعي' },
            { id: 'antiRoleDelete', title: 'حذف الرتب', desc: 'حماية الرتب من الحذف العشوائي' },
            { id: 'antiNSFW', title: 'حماية من المحتوى الإباحي (NSFW)', desc: 'كشف الصور +18 والدم والمحتوى الصريح باستخدام الذكاء الاصطناعي' }
          ].map((rule) => (
            <div key={rule.id} className="rounded-2xl overflow-hidden transition-all" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
              <div className="flex items-center justify-between p-5">
                <Switch
                  checked={(settings as any)[rule.id]?.enabled}
                  onCheckedChange={(v) => updateSetting(`${rule.id}.enabled`, v)}
                  data-testid={`switch-${rule.id}`}
                  className="data-[state=checked]:bg-orange-500"
                />
                <div className={isAr ? "text-right" : "text-left"}>
                  <h4 className="font-medium text-sm">{rule.title}</h4>
                  <p className="text-xs" style={{ color: colors.sub }}>{rule.desc}</p>
                </div>
              </div>

              {(settings as any)[rule.id]?.enabled && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
                  className="px-5 pb-5 pt-4 grid grid-cols-2 gap-3" style={{ borderTop: `1px solid ${colors.border}` }}>
                  {rule.id === 'antiSwear' && (
                    <div className="col-span-2 space-y-1.5">
                      <label className="text-[10px] block text-right" style={{ color: colors.sub }}>كلمات محظورة</label>
                      <Textarea
                        placeholder="كلمة1, كلمة2, ..."
                        value={(settings as any).antiSwear.words.join(", ")}
                        onChange={(e) => updateSetting('antiSwear.words', e.target.value.split(",").map((w: string) => w.trim()).filter((w: string) => w))}
                        className="text-right min-h-[70px] rounded-xl text-xs resize-none"
                        style={{ background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", borderColor: colors.border, color: colors.text }}
                      />
                    </div>
                  )}
                  {rule.id === 'antiRaid' && (
                    <div className="col-span-2 space-y-1.5">
                      <label className="text-[10px] block text-right" style={{ color: colors.sub }}>عمر الحساب الأدنى (بالأيام)</label>
                      <Input type="number" value={(settings as any).antiRaid.minAccountAgeDays}
                        onChange={(e) => updateSetting('antiRaid.minAccountAgeDays', parseInt(e.target.value))}
                        className="h-10 rounded-xl text-right text-sm"
                        style={{ background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", borderColor: colors.border, color: colors.text }} />
                    </div>
                  )}
                  {rule.id === 'antiMassMention' && (
                    <div className="col-span-2 space-y-1.5">
                      <label className="text-[10px] block text-right" style={{ color: colors.sub }}>الحد الأقصى للمنشن في رسالة</label>
                      <Input type="number" value={(settings as any).antiMassMention.limit}
                        onChange={(e) => updateSetting('antiMassMention.limit', parseInt(e.target.value))}
                        className="h-10 rounded-xl text-right text-sm"
                        style={{ background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", borderColor: colors.border, color: colors.text }} />
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <label className="text-[10px] block text-right" style={{ color: colors.sub }}>العقوبة</label>
                    <Select value={(settings as any)[rule.id].action} onValueChange={(v) => updateSetting(`${rule.id}.action`, v)}>
                      <SelectTrigger className="h-10 rounded-xl text-sm" data-testid={`select-action-${rule.id}`}
                        style={{ background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", borderColor: colors.border, color: colors.text }}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                        <SelectItem value="delete">حذف فقط</SelectItem>
                        <SelectItem value="warn">تحذير</SelectItem>
                        <SelectItem value="timeout">إسكات</SelectItem>
                        <SelectItem value="kick">طرد</SelectItem>
                        <SelectItem value="ban">باند</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {(settings as any)[rule.id].limit !== undefined && (
                    <div className="space-y-1.5">
                      <label className="text-[10px] block text-right" style={{ color: colors.sub }}>الحد الأقصى</label>
                      <Input type="number" value={(settings as any)[rule.id].limit}
                        onChange={(e) => updateSetting(`${rule.id}.limit`, parseInt(e.target.value))}
                        className="h-10 rounded-xl text-right text-sm"
                        style={{ background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", borderColor: colors.border, color: colors.text }}
                        data-testid={`input-limit-${rule.id}`} />
                    </div>
                  )}
                </motion.div>
              )}
            </div>
          ))}

          {/* Whitelist Section */}
          <p className={`text-[10px] font-bold uppercase tracking-widest px-1 pt-4 ${isAr ? "text-right" : "text-left"}`} style={{ color: colors.sub }}>{t.whitelist}</p>
          <div className="p-5 rounded-2xl space-y-5 transition-all" style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
            <div className={isAr ? "text-right" : "text-left"}>
              <p className="text-xs" style={{ color: colors.sub }}>{t.whitelistDesc}</p>
            </div>

            {/* Whitelisted Roles */}
            <div className="space-y-2">
              <label className="text-[10px] block text-right" style={{ color: colors.sub }}>الرتب المسموحة</label>
              <div className="flex flex-wrap gap-2 justify-end mb-2">
                {settings.whitelistedRoles.map(roleId => {
                  const role = guildData?.roles?.find((r: any) => r.id === roleId);
                  return (
                    <div key={roleId} className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB", border: `1px solid ${colors.border}`, color: colors.text }}>
                      <button onClick={() => updateSetting('whitelistedRoles', settings.whitelistedRoles.filter(id => id !== roleId))}>
                        <X className="w-3 h-3" style={{ color: colors.sub }} />
                      </button>
                      <span>{role?.name || roleId}</span>
                    </div>
                  );
                })}
              </div>
              <Select onValueChange={(v) => !settings.whitelistedRoles.includes(v) && updateSetting('whitelistedRoles', [...settings.whitelistedRoles, v])}>
                <SelectTrigger className="h-10 rounded-xl text-sm" data-testid="select-whitelist-roles"
                  style={{ background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", borderColor: colors.border, color: colors.text }}>
                  <SelectValue placeholder="أضف رتبة..." />
                </SelectTrigger>
                <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                  {guildData?.roles?.map((role: any) => (
                    <SelectItem key={role.id} value={role.id}>{role.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Whitelisted Users */}
            <div className="space-y-2">
              <label className="text-[10px] block text-right" style={{ color: colors.sub }}>المستخدمين المسموحين</label>
              <div className="flex flex-wrap gap-2 justify-end mb-2">
                {settings.whitelistedUsers.map(userId => {
                  const user = guildData?.members?.find((m: any) => m.id === userId);
                  return (
                    <div key={userId} className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB", border: `1px solid ${colors.border}`, color: colors.text }}>
                      <button onClick={() => updateSetting('whitelistedUsers', settings.whitelistedUsers.filter(id => id !== userId))}>
                        <X className="w-3 h-3" style={{ color: colors.sub }} />
                      </button>
                      <span>{user?.username || userId}</span>
                    </div>
                  );
                })}
              </div>
              <Select onValueChange={(v) => !settings.whitelistedUsers.includes(v) && updateSetting('whitelistedUsers', [...settings.whitelistedUsers, v])}>
                <SelectTrigger className="h-10 rounded-xl text-sm" data-testid="select-whitelist-users"
                  style={{ background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", borderColor: colors.border, color: colors.text }}>
                  <SelectValue placeholder="أضف مستخدم..." />
                </SelectTrigger>
                <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                  {guildData?.members?.map((member: any) => (
                    <SelectItem key={member.id} value={member.id}>
                      <div className="flex items-center gap-2">
                        <Avatar className="h-5 w-5">
                          <AvatarImage src={member.avatar} />
                          <AvatarFallback className="text-[8px]">?</AvatarFallback>
                        </Avatar>
                        <span>{member.username}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Floating Save Button */}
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

