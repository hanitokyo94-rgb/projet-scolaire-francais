import { useState, useEffect, useCallback, useRef, type CSSProperties } from "react";
import { useLocation } from "wouter";
import { getSession } from "@/lib/auth";

const ORANGE = "#E8380D";

interface TourStep {
  id: string;
  icon: string;
  title: { ar: string; en: string };
  desc: { ar: string; en: string };
  cx: number;
  cy: number;
  side: "center" | "right" | "left";
  action?: "open-sidebar" | "close-sidebar" | null;
  click?: boolean;
}

const STEPS: TourStep[] = [
  {
    id: "welcome",
    icon: "👋",
    title: { ar: "مرحباً بك في Flyt!", en: "Welcome to Flyt!" },
    desc: {
      ar: "سنأخذك في جولة سريعة لتتعرف على جميع ميزات لوحة التحكم خطوة بخطوة.",
      en: "Let's take a quick step-by-step tour to discover all dashboard features.",
    },
    cx: 50, cy: 44, side: "center", action: null, click: false,
  },
  {
    id: "hamburger",
    icon: "☰",
    title: { ar: "زر فتح القائمة", en: "Sidebar Toggle Button" },
    desc: {
      ar: "اضغط على هذا الزر في أعلى اليسار لفتح القائمة الجانبية التي تحتوي على جميع أقسام التحكم.",
      en: "Click this button at the top-left to open the sidebar containing all control sections.",
    },
    cx: 2.5, cy: 3.8, side: "right", action: "open-sidebar", click: true,
  },
  {
    id: "server-selector",
    icon: "🔀",
    title: { ar: "اختيار السيرفر أو الحساب", en: "Server / Account Selector" },
    desc: {
      ar: "من هنا تنتقل بين حسابك الشخصي وسيرفرات Discord التي تديرها. كل سيرفر له لوحة تحكم مستقلة.",
      en: "Switch between your personal account and Discord servers you manage. Each server has its own dashboard.",
    },
    cx: 8, cy: 30, side: "right", action: null, click: false,
  },
  {
    id: "add-bot",
    icon: "🤖",
    title: { ar: "كيف تضيف البوت؟", en: "How to Add the Bot?" },
    desc: {
      ar: "عند اختيار سيرفر بدون بوت، اضغط 'أضف البوت' ليتم توجيهك لصفحة الدعوة وإضافة Flyt لسيرفرك تلقائياً.",
      en: "When selecting a server without the bot, click 'Add Bot' to be redirected to the invite page and add Flyt automatically.",
    },
    cx: 8, cy: 55, side: "right", action: null, click: true,
  },
  {
    id: "nav-general",
    icon: "📊",
    title: { ar: "قسم عام — GENERAL", en: "General Section" },
    desc: {
      ar: "• نظرة عامة على السيرفر\n• إعداد السيرفر\n• ملف البوت\n• شخصية الذكاء الاصطناعي\n• إحصائيات الاستخدام",
      en: "• Server Overview\n• Server Setup\n• Bot Profile\n• AI Character\n• Usage Statistics",
    },
    cx: 8, cy: 43, side: "right", action: null, click: false,
  },
  {
    id: "nav-moderation",
    icon: "🛡️",
    title: { ar: "قسم الإدارة — MODERATION", en: "Moderation Section" },
    desc: {
      ar: "• الحماية من الإشعالات والسبام\n• نسخ احتياطي للسيرفر\n• نظام التذاكر\n• نظام المستويات\n• إعدادات الترحيب\n• الرتب التلقائية",
      en: "• Anti-Raid & Spam Protection\n• Server Rollback\n• Ticket System\n• Leveling System\n• Welcome Settings\n• Auto-Role",
    },
    cx: 8, cy: 64, side: "right", action: null, click: false,
  },
  {
    id: "settings-gear",
    icon: "⚙️",
    title: { ar: "الإعدادات", en: "Settings" },
    desc: {
      ar: "اضغط على هذا الزر ⚙️ في أعلى الشريط الجانبي لضبط اللغة، تغيير المظهر (داكن/فاتح)، وإدارة الإشعارات.",
      en: "Click ⚙️ at the top of the sidebar to change language, switch dark/light theme, and manage notifications.",
    },
    cx: 15, cy: 3.8, side: "right", action: null, click: true,
  },
  {
    id: "main-content",
    icon: "🖥️",
    title: { ar: "منطقة المحتوى الرئيسي", en: "Main Content Area" },
    desc: {
      ar: "هنا يظهر محتوى كل قسم تختاره — الإعدادات، التقارير، الإحصائيات، وجميع أدوات الإدارة.",
      en: "This area shows each section's content — settings, reports, stats, and all management tools.",
    },
    cx: 57, cy: 38, side: "left", action: "close-sidebar", click: false,
  },
  {
    id: "protection",
    icon: "🔒",
    title: { ar: "نظام الحماية", en: "Protection System" },
    desc: {
      ar: "فعّل الحماية التلقائية ضد الإشعالات (Raids)، السبام، الروابط الضارة، والأعضاء المشبوهين بضغطة واحدة.",
      en: "Enable automatic protection against raids, spam, malicious links, and suspicious members with one click.",
    },
    cx: 62, cy: 45, side: "left", action: null, click: false,
  },
  {
    id: "tickets-levels",
    icon: "🎫",
    title: { ar: "التذاكر والمستويات", en: "Tickets & Levels" },
    desc: {
      ar: "• نظام التذاكر: دعم احترافي بكانالات مخصصة وردود تلقائية\n• نظام المستويات: XP ورتب تلقائية لمكافأة الأعضاء النشطين",
      en: "• Ticket System: Professional support with custom channels & auto-replies\n• Levels: XP system with auto-roles to reward active members",
    },
    cx: 45, cy: 52, side: "center", action: null, click: false,
  },
  {
    id: "ai-features",
    icon: "🧠",
    title: { ar: "ميزات الذكاء الاصطناعي", en: "AI Features" },
    desc: {
      ar: "• ملف البوت: خصص اسم البوت وصورته\n• شخصية الذكاء الاصطناعي: أنشئ كاراكتر AI فريد لسيرفرك مع محادثات ذكية وتلقائية",
      en: "• Bot Profile: Customize bot name and avatar\n• AI Character: Create a unique AI persona for your server with smart conversations",
    },
    cx: 55, cy: 42, side: "center", action: null, click: false,
  },
  {
    id: "membership",
    icon: "💎",
    title: { ar: "العضوية والاشتراك", en: "Membership & Subscription" },
    desc: {
      ar: "ارقَ لـ PRO أو MAX للحصول على:\n• سياق AI أكبر وأذكى\n• إعدادات متقدمة وحصرية\n• أولوية في الدعم الفني",
      en: "Upgrade to PRO or MAX for:\n• Larger & smarter AI context\n• Advanced exclusive settings\n• Priority technical support",
    },
    cx: 50, cy: 45, side: "center", action: null, click: false,
  },
  {
    id: "done",
    icon: "🚀",
    title: { ar: "أنت جاهز الآن! 🎊", en: "You're All Set! 🎊" },
    desc: {
      ar: "ممتاز! أنت الآن تعرف كيف تستخدم Flyt بكفاءة.\nأضف بوتك لسيرفرك وابدأ الإدارة الذكية الآن.",
      en: "Excellent! You now know how to use Flyt efficiently.\nAdd your bot to your server and start smart management now.",
    },
    cx: 50, cy: 44, side: "center", action: "close-sidebar", click: false,
  },
];

/* ── Tour Demo ─────────────────────────────────────────────────────────────── */
export function TourDemo({ onClose, lang = "ar" }: { onClose: () => void; lang?: string }) {
  const [step, setStep] = useState(0);
  const [cursorX, setCursorX] = useState(50);
  const [cursorY, setCursorY] = useState(44);
  const [isClicking, setIsClicking] = useState(false);
  const [clickKey, setClickKey] = useState(0);
  const [showCard, setShowCard] = useState(false);
  const savedTheme = localStorage.getItem("app-theme");
  const isDark = savedTheme === null ? true : savedTheme === "dark";

  const session = getSession();
  const userId = session?.user?.id || "guest";
  const doneKey = `flyt_tour_done_${userId}`;

  const goToStep = useCallback((idx: number) => {
    const s = STEPS[idx];
    setShowCard(false);
    setStep(idx);

    if (s.action === "open-sidebar") {
      window.dispatchEvent(new CustomEvent("tour-sidebar", { detail: { open: true } }));
    } else if (s.action === "close-sidebar") {
      window.dispatchEvent(new CustomEvent("tour-sidebar", { detail: { open: false } }));
    }

    const moveDly = s.action ? 200 : 50;
    setTimeout(() => {
      setCursorX(s.cx);
      setCursorY(s.cy);
    }, moveDly);

    if (s.click) {
      setTimeout(() => {
        setIsClicking(true);
        setClickKey(k => k + 1);
        setTimeout(() => setIsClicking(false), 400);
      }, moveDly + 900);
    }

    setTimeout(() => setShowCard(true), moveDly + (s.click ? 1400 : 1050));
  }, [doneKey]);

  useEffect(() => {
    const t = setTimeout(() => setShowCard(true), 600);
    return () => clearTimeout(t);
  }, []);

  const handleNext = () => {
    if (step < STEPS.length - 1) {
      goToStep(step + 1);
    } else {
      handleClose();
    }
  };

  const handlePrev = () => {
    if (step > 0) goToStep(step - 1);
  };

  const handleClose = () => {
    window.dispatchEvent(new CustomEvent("tour-sidebar", { detail: { open: false } }));
    localStorage.setItem(doneKey, "1");
    onClose();
  };

  const s = STEPS[step];
  const isLast = step === STEPS.length - 1;

  const getCardStyle = (): CSSProperties => {
    const base: CSSProperties = {
      position: "fixed",
      width: 348,
      maxWidth: "calc(100vw - 24px)",
      zIndex: 10002,
      transition: "opacity 0.35s ease, transform 0.35s ease",
      opacity: showCard ? 1 : 0,
      transform: showCard ? "translateY(0) scale(1)" : "translateY(10px) scale(0.96)",
      pointerEvents: showCard ? "all" : "none",
    };

    if (s.side === "center") {
      return { ...base, left: "50%", top: "50%", marginLeft: -174, marginTop: -160 };
    }
    if (s.side === "right") {
      const l = Math.min(s.cx + 4, 58);
      const t = Math.max(8, Math.min(68, s.cy - 10));
      return { ...base, left: `${l}vw`, top: `${t}vh` };
    }
    const r = Math.max(2, 100 - s.cx + 2);
    const t = Math.max(8, Math.min(68, s.cy - 10));
    return { ...base, right: `${r}vw`, top: `${t}vh` };
  };

  const ar = lang !== "en";

  return (
    <>
      <style>{`
        @keyframes tour-ripple {
          0%  { transform: scale(0.2); opacity: 0.9; }
          100%{ transform: scale(3);   opacity: 0;   }
        }
        @keyframes tour-cursor-glow {
          0%,100% { filter: drop-shadow(0 0 5px ${ORANGE}88); }
          50%      { filter: drop-shadow(0 0 14px ${ORANGE}cc); }
        }
        @keyframes tour-idle-in {
          from { opacity:0; transform: translateY(16px); }
          to   { opacity:1; transform: translateY(0);    }
        }
      `}</style>

      <div className="fixed inset-0 z-[9999]" style={{ pointerEvents: "all" }}>
        {/* Backdrop */}
        <div
          className="absolute inset-0"
          style={{ background: "rgba(0,0,0,0.50)", backdropFilter: "blur(1.5px)" }}
        />

        {/* Virtual Orange Cursor */}
        <div
          style={{
            position: "fixed",
            left: `${cursorX}vw`,
            top: `${cursorY}vh`,
            transition: "left 0.95s cubic-bezier(0.4,0,0.2,1), top 0.95s cubic-bezier(0.4,0,0.2,1), transform 0.15s",
            transform: isClicking ? "scale(0.68)" : "scale(1)",
            transformOrigin: "4px 4px",
            zIndex: 10003,
            pointerEvents: "none",
          }}
        >
          <svg
            width="26" height="30" viewBox="0 0 26 30" fill="none"
            style={{ animation: "tour-cursor-glow 2.2s ease-in-out infinite" }}
          >
            <path
              d="M3 2L3 24L8.5 17.5L12.5 26L16 24L12 16H21L3 2Z"
              fill={ORANGE}
              stroke="white"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </svg>

          {isClicking && (
            <div
              key={clickKey}
              style={{
                position: "absolute",
                top: -6, left: -6,
                width: 38, height: 38,
                borderRadius: "50%",
                background: `${ORANGE}33`,
                border: `2px solid ${ORANGE}`,
                animation: "tour-ripple 0.55s ease-out forwards",
                pointerEvents: "none",
              }}
            />
          )}
        </div>

        {/* Step Card */}
        <div style={getCardStyle()}>
          <div
            className="rounded-2xl overflow-hidden"
            style={{
              background: isDark ? "#141312" : "#FFFFFF",
              border: `1px solid ${isDark ? "#282624" : "#E8E3DD"}`,
              boxShadow: "0 20px 48px rgba(0,0,0,0.35), 0 4px 12px rgba(0,0,0,0.15)",
            }}
          >
            {/* Soft thin orange gradient bar */}
            <div style={{ height: 3, background: `linear-gradient(90deg, ${ORANGE} 0%, #ff7b52 100%)` }} />

            <div className="p-5">
              {/* Header row */}
              <div className="flex items-start gap-3 mb-3">
                <span
                  className="flex-shrink-0 w-9 h-9 flex items-center justify-center rounded-xl text-lg"
                  style={{ background: `${ORANGE}10` }}
                >
                  {s.icon}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[9px] font-bold uppercase tracking-[0.1em]" style={{ color: isDark ? "#E55A38" : "#C8300B" }}>
                      {step === 0 
                        ? (ar ? "الترحيب" : "Welcome") 
                        : (ar ? `خطوة ${step + 1} من ${STEPS.length}` : `Step ${step + 1} of ${STEPS.length}`)}
                    </span>
                    {step > 0 && (
                      <button
                        onClick={handleClose}
                        className="text-[10.5px] font-medium transition-opacity hover:opacity-75"
                        style={{ color: isDark ? "#8A847F" : "#9C958E" }}
                      >
                        {ar ? "تخطي" : "Skip"}
                      </button>
                    )}
                  </div>
                  <h3
                    className="text-[14.5px] font-bold leading-tight"
                    dir={ar ? "rtl" : "ltr"}
                    style={{ color: isDark ? "#ECE8E2" : "#1C1B1A" }}
                  >
                    {ar ? s.title.ar : s.title.en}
                  </h3>
                </div>
              </div>

              {/* Divider */}
              <div style={{ height: 1, background: isDark ? "#22201E" : "#F2ECE6", margin: "0 0 10px" }} />

              {/* Arabic desc */}
              <p
                className="text-[12.5px] leading-relaxed whitespace-pre-line mb-1"
                dir="rtl"
                style={{ color: isDark ? "#C5C0B8" : "#3C3835" }}
              >
                {s.desc.ar}
              </p>

              {/* English desc */}
              <p
                className="text-[11px] leading-relaxed whitespace-pre-line"
                dir="ltr"
                style={{ color: isDark ? "#7A746E" : "#9A938C", fontStyle: "italic" }}
              >
                {s.desc.en}
              </p>

              {/* Progress dots */}
              <div className="flex items-center justify-center gap-1 mt-4 mb-3">
                {STEPS.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => goToStep(i)}
                    title={`${ar ? "خطوة" : "Step"} ${i + 1}`}
                    style={{
                      width: i === step ? 18 : 5,
                      height: 5,
                      borderRadius: 2.5,
                      background: i === step ? ORANGE : i < step ? `${ORANGE}44` : (isDark ? "#2E2C2A" : "#E2DDD7"),
                      border: "none",
                      padding: 0,
                      cursor: "pointer",
                      transition: "all 0.25s ease",
                      flexShrink: 0,
                    }}
                  />
                ))}
              </div>

              {/* Navigation buttons */}
              {step === 0 ? (
                <div className="flex flex-col gap-1.5 mt-2">
                  <button
                    onClick={handleNext}
                    className="w-full py-2 rounded-xl text-[12.5px] font-bold text-white transition-all hover:opacity-90"
                    style={{
                      background: `linear-gradient(135deg, ${ORANGE} 0%, #c0300a 100%)`,
                      boxShadow: `0 3px 10px ${ORANGE}33`,
                    }}
                  >
                    {ar ? "ابدأ الجولة التوجيهية 🚀" : "Start Guided Tour 🚀"}
                  </button>
                  <button
                    onClick={handleClose}
                    className="w-full py-2 rounded-xl text-[12.5px] font-semibold transition-all border"
                    style={{
                      background: isDark ? "rgba(255,255,255,0.02)" : "#FCFAF9",
                      color: isDark ? "#A59F99" : "#6E6862",
                      borderColor: isDark ? "#282624" : "#E2DDD7",
                    }}
                    onMouseEnter={e => (e.currentTarget.style.background = isDark ? "rgba(255,255,255,0.05)" : "#F5EFE9")}
                    onMouseLeave={e => (e.currentTarget.style.background = isDark ? "rgba(255,255,255,0.02)" : "#FCFAF9")}
                  >
                    {ar ? "تخطي الشرح وإلغائه" : "Skip & Cancel Tour"}
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  {step > 0 && (
                    <button
                      onClick={handlePrev}
                      className="flex-shrink-0 px-3.5 py-2 rounded-xl text-[12.5px] font-semibold transition-all"
                      style={{
                        background: isDark ? "#22201E" : "#F5EFE9",
                        color: isDark ? "#C5C0B8" : "#5C5650",
                        border: `1px solid ${isDark ? "#2A2826" : "#E2DDD7"}`,
                      }}
                    >
                      {ar ? "← السابق" : "← Prev"}
                    </button>
                  )}
                  <button
                    onClick={handleNext}
                    className="flex-1 py-2 rounded-xl text-[12.5px] font-bold text-white transition-all hover:opacity-90"
                    style={{
                      background: `linear-gradient(135deg, ${ORANGE} 0%, #c0300a 100%)`,
                      boxShadow: `0 3px 10px ${ORANGE}33`,
                    }}
                  >
                    {isLast
                      ? (ar ? "ابدأ الآن! 🚀" : "Let's Go! 🚀")
                      : (ar ? "التالي ←" : "Next →")}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

/* ── Tour Manager ──────────────────────────────────────────────────────────── */
export function TourManager() {
  const [location] = useLocation();
  const [showTour, setShowTour] = useState(false);
  const [showIdlePrompt, setShowIdlePrompt] = useState(false);
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "ar");
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasShownIdleRef = useRef(false);
  const savedTheme = localStorage.getItem("app-theme");
  const isDark = savedTheme === null ? true : savedTheme === "dark";

  const session = getSession();
  const userId = session?.user?.id || "guest";
  const doneKey = `flyt_tour_done_${userId}`;

  useEffect(() => {
    const h = (e: any) => setLang(e.detail?.lang || "ar");
    window.addEventListener("lang-change", h);
    return () => window.removeEventListener("lang-change", h);
  }, []);

  const isDashboard =
    location.startsWith("/dashboard") ||
    location === "/settings" ||
    location === "/notifications";

  // First-time show after login
  useEffect(() => {
    if (!isDashboard) return;
    const done = localStorage.getItem(doneKey);
    if (!done) {
      const t = setTimeout(() => setShowTour(true), 2000);
      return () => clearTimeout(t);
    }
  }, [isDashboard, doneKey]);

  // Idle detection — 4 minutes
  const resetIdleTimer = useCallback(() => {
    if (hasShownIdleRef.current || showTour) return;
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => {
      const done = localStorage.getItem(doneKey);
      if (done && isDashboard && !hasShownIdleRef.current) {
        hasShownIdleRef.current = true;
        setShowIdlePrompt(true);
      }
    }, 4 * 60 * 1000);
  }, [showTour, isDashboard, doneKey]);

  useEffect(() => {
    const events = ["mousemove", "mousedown", "keydown", "scroll", "touchstart"];
    events.forEach(e => window.addEventListener(e, resetIdleTimer, { passive: true }));
    resetIdleTimer();
    return () => {
      events.forEach(e => window.removeEventListener(e, resetIdleTimer));
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, [resetIdleTimer]);

  const ar = lang !== "en";

  return (
    <>
      {showTour && (
        <TourDemo
          lang={lang}
          onClose={() => {
            setShowTour(false);
            localStorage.setItem(doneKey, "1");
          }}
        />
      )}

      {showIdlePrompt && !showTour && (
        <div
          className="fixed bottom-6 right-6 z-[9998] rounded-2xl overflow-hidden"
          style={{
            background: isDark ? "#141312" : "#FFFFFF",
            border: `1px solid ${isDark ? "#282624" : "#E8E3DD"}`,
            boxShadow: "0 20px 56px rgba(0,0,0,0.3), 0 4px 16px rgba(0,0,0,0.12)",
            width: 312,
            animation: "tour-idle-in 0.4s ease forwards",
          }}
        >
          <style>{`
            @keyframes tour-idle-in {
              from { opacity:0; transform: translateY(16px); }
              to   { opacity:1; transform: translateY(0);    }
            }
          `}</style>
          <div style={{ height: 3, background: `linear-gradient(90deg, ${ORANGE}, #ff7b52)` }} />
          <div className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-lg">😊</span>
              <p
                className="text-[13px] font-bold"
                dir="rtl"
                style={{ color: isDark ? "#ECE8E2" : "#1C1B1A" }}
              >
                تبدو تائهاً في استخدام البوت؟
              </p>
            </div>
            <p
              className="text-[11.5px] mb-3"
              style={{ color: isDark ? "#7A746E" : "#8A847F", fontStyle: "italic" }}
            >
              Feeling lost? Would you like a quick tour?
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setShowIdlePrompt(false);
                  setShowTour(true);
                }}
                className="flex-1 py-2 rounded-xl text-[12px] font-bold text-white transition-opacity hover:opacity-90"
                style={{ background: ORANGE }}
              >
                {ar ? "نعم، أرني الشرح" : "Yes, show me"}
              </button>
              <button
                onClick={() => setShowIdlePrompt(false)}
                className="px-3 py-2 rounded-xl text-[12px] font-medium transition-opacity hover:opacity-70"
                style={{
                  background: isDark ? "#22201E" : "#F5EFE9",
                  color: isDark ? "#7A746E" : "#6E6862",
                  border: `1px solid ${isDark ? "#2A2826" : "#E2DDD7"}`,
                }}
              >
                {ar ? "لا، شكراً" : "No thanks"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
