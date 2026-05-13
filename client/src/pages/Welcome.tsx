import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { 
  MessageSquare, 
  Sparkles, 
  Loader2, 
  Save, 
  Heart,
  MousePointer2,
  Info
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";

interface WelcomeSettings {
  enabled: boolean;
  channelId: string;
  message: string;
  imagePath: string;
  boostEnabled: boolean;
  boostChannelId: string;
  boostMessage: string;
}

export default function WelcomePage() {
  const { guildId } = useParams<{ guildId: string }>();
  const { toast } = useToast();
  const [settings, setSettings] = useState<WelcomeSettings>({
    enabled: false,
    channelId: "",
    message: "Welcome [user] to [servername]!",
    imagePath: "",
    boostEnabled: false,
    boostChannelId: "",
    boostMessage: "Thank you [user] for boosting [servername]!",
  });
  const [channels, setChannels] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isAutoAdjusting, setIsAutoAdjusting] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [initialSettings, setInitialSettings] = useState<WelcomeSettings | null>(null);
  
  // AI Interaction states
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [typingText, setTypingText] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  const OPENROUTER_KEY = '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';
  const MODEL = 'arcee-ai/trinity-large-preview:free';

  useEffect(() => {
    if (!guildId) return;

    const fetchData = async () => {
      try {
        const sessionStr = localStorage.getItem("auth_session");
        const session = JSON.parse(sessionStr || "{}");
        const token = session.token;

        const [channelsRes, settingsRes] = await Promise.all([
          axios.get(`/api/guilds/${guildId}/channels`, { headers: { Authorization: `Bearer ${token}` } }),
          axios.get(`/api/welcome/${guildId}`, { headers: { Authorization: `Bearer ${token}` } })
        ]);

        setChannels(channelsRes.data || []);
        if (settingsRes.data) {
          setSettings(settingsRes.data);
          setInitialSettings(settingsRes.data);
        }
      } catch (error) {
        console.error("Failed to fetch welcome data:", error);
      }
    };
    fetchData();
  }, [guildId]);

  useEffect(() => {
    if (initialSettings) {
      setHasChanges(JSON.stringify(settings) !== JSON.stringify(initialSettings));
    }
  }, [settings, initialSettings]);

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
      await new Promise(r => setTimeout(r, 80));
    }
    await new Promise(r => setTimeout(r, 500));
    setTypingText("");
  };

  const handleSave = async () => {
    if (!guildId) return;
    setIsSaving(true);
    try {
      const sessionStr = localStorage.getItem("auth_session");
      const session = JSON.parse(sessionStr || "{}");
      await axios.post(`/api/welcome/update`, { guildId, settings }, {
        headers: { Authorization: `Bearer ${session.token}` }
      });
      setInitialSettings(settings);
      setHasChanges(false);
      toast({ title: "تم الحفظ", description: "تم حفظ إعدادات الترحيب بنجاح" });
    } catch (error) {
      toast({ variant: "destructive", title: "خطأ", description: "فشل حفظ الإعدادات" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleAutoAdjust = async () => {
    if (isAutoAdjusting) return;
    setIsAutoAdjusting(true);
    try {
      toast({ title: "الذكاء الاصطناعي يعمل", description: "جاري تحليل القنوات وصياغة محتوى ترحيبي إبداعي..." });
      
      const prompt = `Analyze these Discord channels and suggest a welcome channel and a creative, professional welcome message.
      Channels: ${JSON.stringify(channels.map(c => ({ name: c.name, id: c.id })))}
      The message can use [user] for mention and [servername] for server name.
      Provide a highly engaging, creative welcome message in Arabic that makes new members feel valued.
      Respond ONLY with JSON: {"channelId": "best_id", "message": "your_creative_arabic_message"}`;

      const aiResponse = await axios.post('https://openrouter.ai/api/v1/chat/completions', {
        model: MODEL,
        messages: [{ role: 'user', content: prompt }],
      }, {
        headers: { 'Authorization': `Bearer ${OPENROUTER_KEY}`, 'Content-Type': 'application/json' }
      });

      const match = aiResponse.data.choices[0].message.content.match(/\{.*\}/s);
      if (match) {
        const suggestion = JSON.parse(match[0]);
        
        // Simulation Sequence
        await moveMouseTo('[data-testid="switch-welcome-enabled"]');
        setSettings(prev => ({ ...prev, enabled: true }));
        await new Promise(r => setTimeout(r, 500));

        await moveMouseTo('[data-testid="select-welcome-channel"]');
        setSettings(prev => ({ ...prev, channelId: suggestion.channelId }));
        await simulateTyping("تحديد قناة الترحيب المناسبة");

        await moveMouseTo('[data-testid="textarea-welcome-message"]');
        await simulateTyping(suggestion.message.slice(0, 30) + "...");
        setSettings(prev => ({ ...prev, message: suggestion.message }));

        toast({ title: "تم الضبط الإبداعي", description: "تم اختيار القناة وصياغة رسالة احترافية بلمسة فنية" });
      }
    } catch (error) {
      console.error("AI Adjust failed:", error);
      toast({ variant: "destructive", title: "خطأ", description: "فشل الضبط التلقائي" });
    } finally {
      setIsAutoAdjusting(false);
      setMousePos({ x: 0, y: 0 });
      setTypingText("");
    }
  };

  if (!guildId) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-6">
        <h2 className="text-2xl font-bold text-white mb-2">الرجاء اختيار سيرفر</h2>
        <p className="text-white/40">يجب عليك اختيار سيرفر من القائمة الجانبية لإدارة إعدادات الترحيب.</p>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative p-6 space-y-8 max-w-5xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-700 min-h-screen pb-32">
      {isAutoAdjusting && (
        <motion.div 
          animate={{ x: mousePos.x, y: mousePos.y }}
          transition={{ type: "spring", stiffness: 50, damping: 15 }}
          className="absolute z-[9999] pointer-events-none"
          style={{ left: 0, top: 0 }}
        >
          <div className="relative">
            <MousePointer2 className="w-6 h-6 text-primary fill-primary shadow-xl drop-shadow-[0_0_10px_rgba(var(--primary),0.5)]" />
            <motion.div 
              animate={{ scale: [1, 1.5, 1], opacity: [0.5, 0, 0.5] }}
              transition={{ repeat: Infinity, duration: 1.5 }}
              className="absolute -inset-2 bg-primary/20 rounded-full"
            />
            {typingText && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                className="absolute left-8 top-0 bg-primary text-primary-foreground px-3 py-1 rounded-lg text-sm font-bold shadow-xl border border-white/20 whitespace-nowrap"
              >
                {typingText}
                <motion.span 
                  animate={{ opacity: [1, 0] }}
                  transition={{ repeat: Infinity, duration: 0.5 }}
                  className="inline-block w-1 h-4 bg-current ml-1 align-middle"
                />
              </motion.div>
            )}
          </div>
        </motion.div>
      )}

      <div className="flex items-center justify-between border-b border-white/5 pb-8">
        <div className="space-y-1">
          <h1 className="text-4xl font-bold tracking-tight text-white">إعدادات الترحيب</h1>
          <p className="text-white/40 text-lg">تخصيص رسائل الترحيب وصور الداعمين للسيرفر.</p>
        </div>
        <Button 
          variant="outline" 
          onClick={handleAutoAdjust} 
          disabled={isAutoAdjusting}
          className="rounded-full border-primary/20 hover:bg-primary/5 gap-2 px-6 h-12 bg-white/5"
          data-testid="button-auto-adjust"
        >
          {isAutoAdjusting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-primary" />}
          <span>ضبط تلقائي (AI)</span>
        </Button>
      </div>

      <div className="grid gap-6">
        {/* Welcome Config */}
        <Card className="p-0 bg-[#0c0805] border border-white/5 rounded-3xl overflow-hidden hover-elevate transition-all duration-300">
          <CardHeader className="p-8 pb-4">
            <div className="flex items-center justify-between w-full">
              <Switch 
                checked={settings.enabled} 
                onCheckedChange={(v) => setSettings(p => ({ ...p, enabled: v }))} 
                data-testid="switch-welcome-enabled"
              />
              <div className="text-right">
                <CardTitle className="text-xl font-bold flex items-center gap-2 justify-end text-white">
                  <span>تفعيل نظام الترحيب</span>
                  <MessageSquare className="w-5 h-5 text-primary" />
                </CardTitle>
                <CardDescription className="text-white/40 mt-1">
                  إرسال رسالة ترحيب عند دخول عضو جديد إلى السيرفر.
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          {settings.enabled && (
            <CardContent className="p-8 pt-4 space-y-6 border-t border-white/5 mt-4">
              <div className="space-y-3">
                <label className="text-sm font-medium text-white/60 block text-right">قناة الترحيب</label>
                <Select value={settings.channelId} onValueChange={(v) => setSettings(p => ({ ...p, channelId: v }))}>
                  <SelectTrigger className="bg-black/40 border-white/5 h-12 text-right text-white" data-testid="select-welcome-channel">
                    <SelectValue placeholder="اختر القناة" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#0f0f0f] border-white/10 text-white">
                    {channels.map(c => <SelectItem key={c.id} value={c.id}># {c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-3">
                <label className="text-sm font-medium text-white/60 block text-right">رسالة الترحيب</label>
                <Textarea 
                  value={settings.message} 
                  onChange={(e) => setSettings(p => ({ ...p, message: e.target.value }))}
                  className="bg-black/40 border-white/5 text-right min-h-[120px] text-white resize-none p-4"
                  placeholder="استخدم [user] لذكر العضو و [servername] لاسم السيرفر"
                  data-testid="textarea-welcome-message"
                />
              </div>
              <div className="space-y-3">
                <label className="text-sm font-medium text-white/60 block text-right">صورة الترحيب</label>
                <div className="flex gap-4">
                   <Input 
                    type="file" 
                    accept="image/*"
                    className="bg-black/40 border-white/5 h-12 cursor-pointer text-white/60 file:bg-primary/10 file:text-primary file:border-0 file:rounded-md file:mr-4 file:px-4"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const formData = new FormData();
                        formData.append('file', file);
                        formData.append('guildId', guildId);
                        const res = await axios.post('/api/welcome/upload-image', formData);
                        setSettings(p => ({ ...p, imagePath: res.data.path }));
                      }
                    }}
                  />
                </div>
              </div>
            </CardContent>
          )}
        </Card>

        {/* Boost Config */}
        <Card className="p-0 bg-[#0c0805] border border-white/5 rounded-3xl overflow-hidden hover-elevate transition-all duration-300">
          <CardHeader className="p-8 pb-4">
            <div className="flex items-center justify-between w-full">
              <Switch 
                checked={settings.boostEnabled} 
                onCheckedChange={(v) => setSettings(p => ({ ...p, boostEnabled: v }))} 
              />
              <div className="text-right">
                <CardTitle className="text-xl font-bold flex items-center gap-2 justify-end text-white">
                  <span>شكر الداعمين (Boost)</span>
                  <Heart className="w-5 h-5 text-rose-500" />
                </CardTitle>
                <CardDescription className="text-white/40 mt-1">
                  إرسال رسالة شكر خاصة عند قيام أحد الأعضاء بعمل بوست للسيرفر.
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          {settings.boostEnabled && (
            <CardContent className="p-8 pt-4 space-y-6 border-t border-white/5 mt-4">
              <div className="space-y-3">
                <label className="text-sm font-medium text-white/60 block text-right">قناة الداعمين</label>
                <Select value={settings.boostChannelId} onValueChange={(v) => setSettings(p => ({ ...p, boostChannelId: v }))}>
                  <SelectTrigger className="bg-black/40 border-white/5 h-12 text-right text-white">
                    <SelectValue placeholder="اختر القناة" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#0f0f0f] border-white/10 text-white">
                    {channels.map(c => <SelectItem key={c.id} value={c.id}># {c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-3">
                <label className="text-sm font-medium text-white/60 block text-right">رسالة الداعمين</label>
                <Textarea 
                  value={settings.boostMessage} 
                  onChange={(e) => setSettings(p => ({ ...p, boostMessage: e.target.value }))}
                  className="bg-black/40 border-white/5 text-right min-h-[120px] text-white resize-none p-4"
                />
              </div>
            </CardContent>
          )}
        </Card>
      </div>

      {hasChanges && (
        <motion.div initial={{ y: 100 }} animate={{ y: 0 }} className="fixed bottom-10 left-1/2 -translate-x-1/2 z-50">
          <Card className="bg-[#120c08]/95 backdrop-blur-xl border border-primary/20 p-3 px-6 flex items-center gap-6 shadow-2xl rounded-2xl min-w-[400px]">
            <span className="text-sm font-semibold text-white">لديك تغييرات غير محفوظة في إعدادات الترحيب</span>
            <div className="flex gap-3">
              <Button variant="ghost" size="sm" onClick={() => setSettings(initialSettings!)} className="text-white/40 hover:text-white hover:bg-white/5">
                تراجع
              </Button>
              <Button size="sm" onClick={handleSave} disabled={isSaving} className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-6" data-testid="button-save-changes">
                {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                حفظ التغييرات
              </Button>
            </div>
          </Card>
        </motion.div>
      )}
    </div>
  );
}
