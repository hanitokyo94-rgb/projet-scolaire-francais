import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Lock } from "lucide-react";
import { useParams } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme } from "@/lib/use-app-theme";
import { SkeletonConfig, doneLoading } from "@/components/ui/skeleton";
import ProModal from "@/pages/pro";
import axios from "axios";
import { usePermissions } from "@/hooks/use-permissions";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { ImageUploader } from "@/components/ui/image-uploader";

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
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_botprofile");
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

          {readOnly && <ReadOnlyBanner lang={lang} />}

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

                <ImageUploader
                  asBase64
                  value={avatarPreview || ""}
                  onChange={(val) => {
                    setAvatarPreview(val);
                    setAvatarBase64(val);
                  }}
                  placeholder={isAr ? "رفع صورة البوت" : "Upload Bot Avatar"}
                />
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
          {isMaxSub && !readOnly && (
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
