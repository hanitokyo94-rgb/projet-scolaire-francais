import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Upload, User, Lock } from "lucide-react";
import { useParams } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme } from "@/lib/use-app-theme";
import { SkeletonConfig, doneLoading } from "@/components/ui/skeleton";
import ProModal from "@/pages/pro";
import axios from "axios";

export default function BotProfile() {
  const { isDark, colors } = useAppTheme();
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");

  useEffect(() => {
    const h = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", h as EventListener);
    return () => window.removeEventListener("lang-change", h as EventListener);
  }, []);

  const isAr = lang === "ar";
  const { guildId } = useParams<{ guildId: string }>();
  const { toast } = useToast();

  const [subscription, setSubscription] = useState<any>(null);
  const [loadingSub, setLoadingSub] = useState(true);
  const [showProModal, setShowProModal] = useState(false);
  const [accessChecked, setAccessChecked] = useState(false);

  const [botName, setBotName] = useState("Drox");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarBase64, setAvatarBase64] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const avatarRef = useRef<HTMLInputElement>(null);

  const isMaxSub = !!subscription && subscription.status === "active" && subscription.plan === "max_monthly";

  useEffect(() => {
    const fetchSubscription = async () => {
      if (!guildId) return;
      setLoadingSub(true);
      try {
        const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
        const res = await axios.get(`/api/subscriptions/${guildId}`, { headers: { Authorization: `Bearer ${session.token}` } });
        setSubscription(res.data.subscription);
      } catch { setSubscription(null); } finally {
        setLoadingSub(false);
        setAccessChecked(true);
      }
    };
    fetchSubscription();
  }, [guildId]);

  useEffect(() => {
    if (accessChecked && !isMaxSub) {
      setShowProModal(true);
    }
  }, [accessChecked, isMaxSub]);

  useEffect(() => {
    const fetchProfile = async () => {
      if (!guildId || !isMaxSub) { doneLoading(setIsLoading, Date.now()); return; }
      const loadStart = Date.now();
      try {
        const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
        const res = await axios.get(`/api/botprofile/${guildId}`, { headers: { Authorization: `Bearer ${session.token}` } });
        const p = res.data.profile;
        if (p) {
          setBotName(p.name || "Drox");
          setAvatarPreview(p.avatar || null);
        }
      } catch {} finally { doneLoading(setIsLoading, loadStart); }
    };
    if (!loadingSub) fetchProfile();
  }, [guildId, isMaxSub, loadingSub]);

  const toBase64Resized = (file: File, maxSize = 256): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = (e) => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const ratio = Math.min(maxSize / img.width, maxSize / img.height, 1);
          canvas.width = Math.round(img.width * ratio);
          canvas.height = Math.round(img.height * ratio);
          const ctx = canvas.getContext("2d");
          if (!ctx) return reject(new Error("Canvas not supported"));
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.85));
        };
        img.src = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    });

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const b64 = await toBase64Resized(file, 256);
    setAvatarPreview(b64);
    setAvatarBase64(b64);
  };

  const handleSave = async () => {
    if (!guildId || !isMaxSub) return;
    setIsSaving(true);
    try {
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      const res = await axios.post(`/api/botprofile/${guildId}`, {
        name: botName,
        avatar: avatarBase64 || null,
      }, { headers: { Authorization: `Bearer ${session.token}` } });
      const errs: string[] = res.data?.errors || [];
      if (errs.length > 0) {
        toast({
          variant: "destructive",
          title: isAr ? "تم الحفظ جزئياً" : "Partially Saved",
          description: isAr ? `فشل تطبيق: ${errs.join(", ")} على Discord. Discord قد يحد من تغيير الصورة كل 10 دقائق.` : `Failed to apply: ${errs.join(", ")} on Discord. Discord may rate-limit avatar changes every 10 minutes.`,
        });
      } else {
        toast({ title: isAr ? "تم الحفظ وتطبيق التغييرات" : "Saved & Applied" });
      }
      setAvatarBase64(null);
    } catch {
      toast({ variant: "destructive", title: isAr ? "خطأ في الحفظ" : "Save Error" });
    } finally { setIsSaving(false); }
  };

  const cardStyle = { background: colors.card, border: `1px solid ${colors.border}` };

  return (
    <div className="min-h-screen font-sans" style={{ background: colors.bg, color: colors.text }}>
      <div className="sticky top-0 z-10 px-4 md:px-8 py-4 backdrop-blur-xl" style={{ background: colors.headerBg, borderBottom: `1px solid ${colors.border}` }}>
        <div className={`max-w-xl mx-auto ${isAr ? "text-right" : "text-left"}`}>
          <h1 className="text-2xl font-semibold tracking-tight">{isAr ? "ملف البوت" : "Bot Profile"}</h1>
          <p className="text-sm" style={{ color: colors.sub }}>
            {isAr ? "خصّص شكل البوت داخل هذا السيرفر." : "Customize how the bot appears inside this server."}
          </p>
        </div>
      </div>

      <div className="p-4 md:p-8 pb-32">
        <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="max-w-xl mx-auto space-y-4">

          {/* Access gate */}
          {accessChecked && !isMaxSub && (
            <div className="p-6 rounded-2xl space-y-4 text-center" style={cardStyle}>
              <div className="flex justify-center">
                <div className="w-14 h-14 rounded-2xl flex items-center justify-center" style={{ background: "rgba(124,58,237,0.1)", border: "1px solid rgba(124,58,237,0.2)" }}>
                  <Lock className="w-7 h-7" style={{ color: "#7c3aed" }} />
                </div>
              </div>
              <div>
                <h3 className="font-semibold text-base">{isAr ? "هذه الصفحة محمية" : "This Page is Locked"}</h3>
                <p className="text-sm mt-1" style={{ color: colors.sub }}>
                  {isAr ? "تحتاج اشتراك MAX للوصول إلى هذه الميزة." : "You need a MAX subscription to access this feature."}
                </p>
              </div>
              <button
                onClick={() => setShowProModal(true)}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white"
                style={{ background: "linear-gradient(135deg, #7c3aed, #4f46e5)" }}
              >
                {isAr ? "الترقية إلى MAX" : "Upgrade to MAX"}
              </button>
            </div>
          )}

          {/* Content (shown only for MAX) */}
          {isMaxSub && isLoading && (
            <div className="py-6"><SkeletonConfig /></div>
          )}
          {isMaxSub && !isLoading && (
            <>
              {/* Avatar Upload Card */}
              <div className="p-6 rounded-2xl space-y-5" style={cardStyle} dir={isAr ? "rtl" : "ltr"}>
                <div className={`space-y-0.5 ${isAr ? "text-right" : "text-left"}`}>
                  <h3 className="font-medium text-sm">{isAr ? "صورة البوت" : "Bot Avatar"}</h3>
                  <p className="text-xs" style={{ color: colors.sub }}>
                    {isAr ? "رفع صورة بروفايل مخصصة للسيرفر." : "Upload a custom profile picture for this server."}
                  </p>
                </div>

                {/* Avatar Preview */}
                <div className="flex items-center gap-4" dir={isAr ? "rtl" : "ltr"}>
                  <div className="relative w-20 h-20 rounded-2xl overflow-hidden cursor-pointer group flex-shrink-0" style={{ background: isDark ? "rgba(255,255,255,0.04)" : "#F0F0F0", border: `1px solid ${colors.border}` }} onClick={() => avatarRef.current?.click()}>
                    {avatarPreview ? (
                      <img src={avatarPreview} alt="avatar" className="w-full h-full object-cover" />
                    ) : (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
                        <User className="w-6 h-6" style={{ color: colors.sub }} />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-2xl">
                      <Upload className="w-4 h-4 text-white" />
                    </div>
                    <input ref={avatarRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
                  </div>
                  <div className="space-y-1 flex-1">
                    <p className="text-xs font-medium" style={{ color: colors.text }}>{isAr ? "صورة البروفايل" : "Profile Picture"}</p>
                    <p className="text-xs" style={{ color: colors.sub }}>{isAr ? "اضغط للتغيير" : "Click to change"}</p>
                    <button onClick={() => avatarRef.current?.click()} className="text-xs px-3 py-1.5 rounded-lg font-medium transition-all" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB", color: colors.text }}>
                      {isAr ? "رفع صورة" : "Upload Image"}
                    </button>
                  </div>
                </div>
              </div>

              {/* Bot Name Card */}
              <div className="p-6 rounded-2xl space-y-4" style={cardStyle} dir={isAr ? "rtl" : "ltr"}>
                <div className={`space-y-0.5 ${isAr ? "text-right" : "text-left"}`}>
                  <h3 className="font-medium text-sm">{isAr ? "اسم البوت" : "Bot Name"}</h3>
                  <p className="text-xs" style={{ color: colors.sub }}>
                    {isAr ? "الاسم الذي يظهر به البوت في هذا السيرفر." : "The name the bot displays in this server."}
                  </p>
                </div>
                <input
                  type="text"
                  value={botName}
                  onChange={(e) => setBotName(e.target.value)}
                  placeholder="Drox"
                  maxLength={32}
                  className={`w-full h-12 rounded-xl px-4 text-sm outline-none transition-all ${isAr ? "text-right" : "text-left"}`}
                  style={{ background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", border: `1px solid ${colors.border}`, color: colors.text }}
                />
                <p className="text-xs" style={{ color: colors.sub }}>{botName.length}/32</p>
              </div>

              {/* Info Card */}
              <div className="p-4 rounded-2xl" style={{ background: "rgba(124,58,237,0.06)", border: "1px solid rgba(124,58,237,0.15)" }} dir={isAr ? "rtl" : "ltr"}>
                <p className="text-xs" style={{ color: "#a78bfa" }}>
                  {isAr
                    ? "الاسم والصورة يُطبّقان داخل هذا السيرفر فقط ولا يؤثران على الملف الشخصي العالمي للبوت."
                    : "Name and avatar are applied inside this server only and do not affect the bot's global profile."}
                </p>
              </div>
            </>
          )}
        </motion.div>

        {/* Save button */}
        <AnimatePresence>
          {isMaxSub && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} className="fixed bottom-8 left-0 right-0 flex justify-center z-50 px-4">
              <button onClick={handleSave} disabled={isSaving} className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 rounded-full px-8 py-3 flex items-center gap-3 shadow-2xl transition-all active:scale-95">
                {isSaving ? <Loader2 className="w-4 h-4 animate-spin text-white" /> : <div className="w-2 h-2 rounded-full bg-white animate-pulse" />}
                <span className="text-sm font-semibold text-white">{isSaving ? (isAr ? "جاري الحفظ..." : "Saving...") : (isAr ? "حفظ التغييرات" : "Save Changes")}</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {showProModal && (
        <ProModal
          lang={lang}
          onClose={() => setShowProModal(false)}
          planType="MAX"
          accessDeniedPage={isAr ? "ملف البوت" : "Bot Profile"}
        />
      )}
    </div>
  );
}
