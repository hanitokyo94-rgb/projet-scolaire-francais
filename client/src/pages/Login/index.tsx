import { useState, useEffect, useRef } from "react";
import { motion, useScroll, useTransform, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";
import { Menu, X, ArrowRight, ArrowLeft, Plus, Minus } from "lucide-react";
import { isAuthenticated } from "@/lib/auth";
import flytLogo from "../drox.png";
import { ORANGE, BG, DARK, PEACH, GRAY_CARD, DARK_CARD } from "./constants";
import { AgentChatSVG, DiscordBotSVG, ProtectionSVG, TicketsSVG, LevelsSVG } from "./components/svgs";
import { useScrollReveal } from "./hooks/useScrollReveal";
import GuildTicker from "./components/GuildTicker";
import CardCarousel from "./components/CardCarousel";
import DetailCard from "./components/DetailCard";
import FullScreenMenu from "./components/Navigation";

const cards = [
  { tag: "وكيل الذكاء الاصطناعي", title: "كلّمه. ينفّذ فوراً.", desc: "وكيل ذكاء اصطناعي يعيش داخل سيرفرك — يضيف رول، يحجب عضو، يرسل رسالة. كل شيء بكلمة واحدة.", bg: DARK_CARD, textColor: "white", svg: <AgentChatSVG /> },
  { tag: "الأوامر والإدارة", title: "سيرفرك يدار بالكلام", desc: "اكتب طلبك بالعربي أو الإنجليزي — البوت يفهم، ينفّذ، ويبلّغك بالنتيجة في ثوانٍ. بدون لمس أي إعداد.", bg: "#5865F2", textColor: "white", svg: <DiscordBotSVG /> },
  { tag: "نظام الحماية", title: "حماية تعمل وحدها", desc: "حجب السبام، الروابط المشبوهة، ورفع الرتب المفاجئ — حماية ذكية تحرس سيرفرك على مدار الساعة.", bg: PEACH, textColor: DARK, svg: <ProtectionSVG /> },
  { tag: "نظام التذاكر", title: "دعم منظّم لأعضائك", desc: "تذاكر بضغطة زر، استلام وإغلاق وأرشفة، وحفظ تلقائي لنسخة كل محادثة. دعم احترافي بلا فوضى.", bg: ORANGE, textColor: "white", svg: <TicketsSVG /> },
  { tag: "نظام المستويات", title: "تفاعل يكافئ أعضاءك", desc: "نقاط خبرة، مستويات، ولوحة متصدرين تشجّع النشاط — مع أدوار تلقائية لكل مستوى يصله العضو.", bg: GRAY_CARD, textColor: DARK, svg: <LevelsSVG /> },
];

const bentoItems = [
  { label: "وكيل ذكاء اصطناعي", bg: "#5865F2", text: "white" },
  { label: "حماية متقدمة", bg: GRAY_CARD, text: DARK },
  { label: "تذاكر وترحيب", bg: DARK_CARD, text: "white" },
  { label: "مستويات وموسيقى", bg: PEACH, text: DARK },
];

export default function LoginPage() {
  const [, navigate] = useLocation();
  const [loading, setLoading] = useState(false);
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const isAr = lang === "ar";
  const ForwardIcon = isAr ? ArrowLeft : ArrowRight;
  useEffect(() => {
    const handler = () => setLang(localStorage.getItem("ui-lang") || "en");
    window.addEventListener("lang-change", handler);
    return () => window.removeEventListener("lang-change", handler);
  }, []);

  const goToDocs = (section?: string) => {
    navigate(section ? `/docs/${section}` : "/docs");
  };
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const heroRef = useRef<HTMLDivElement>(null);
  const { scrollY } = useScroll();
  const heroY = useTransform(scrollY, [0, 400], [0, -60]);

  useEffect(() => {
    if (isAuthenticated()) navigate("/dashboard");
  }, [navigate]);

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 30);
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);

  const discordAuthUrl = new URL("https://discord.com/api/oauth2/authorize");
  discordAuthUrl.searchParams.append("client_id", import.meta.env.VITE_DISCORD_CLIENT_ID || "");
  discordAuthUrl.searchParams.append("response_type", "code");
  discordAuthUrl.searchParams.append("redirect_uri", import.meta.env.VITE_DISCORD_REDIRECT_URI || `${window.location.origin}/api/auth/discord/callback`);
  discordAuthUrl.searchParams.append("scope", "identify email guilds");

  const handleLogin = async () => {
    setLoading(true);
    await new Promise(r => setTimeout(r, 800));
    window.location.href = discordAuthUrl.toString();
  };

  const { ref: bentoRef, visible: bentoVisible } = useScrollReveal(0.1);
  const { ref: ctaRef, visible: ctaVisible } = useScrollReveal(0.2);

  return (
    <div dir={isAr ? "rtl" : "ltr"} style={{ background: BG, color: DARK, fontFamily: "system-ui, -apple-system, sans-serif" }} className="min-h-screen">

      {/* ── Navbar ── */}
      <header
        className="sticky top-0 z-50 transition-all duration-300"
        style={{
          background: scrolled && !mobileMenuOpen ? "rgba(240,235,227,0.94)" : "transparent",
          backdropFilter: scrolled && !mobileMenuOpen ? "blur(16px)" : "none",
          borderBottom: scrolled && !mobileMenuOpen ? "1px solid rgba(0,0,0,0.07)" : "1px solid transparent",
        }}
      >
        <nav className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-2.5">
            <img src={flytLogo} className="w-8 h-8" alt="Drox" />
            <span className="font-bold text-lg tracking-tight hidden sm:block">drox</span>
          </div>

          {/* Desktop nav links */}
          <div className="hidden lg:flex items-center gap-1">
            {[
              { label: "المميزات", href: "#" },
              { label: "الأنظمة", href: "#" },
              { label: "الأسعار", href: "#" },
              { label: "Docs", href: "#" },
            ].map(item => (
              <a
                key={item.label}
                href={item.href}
                className="px-4 py-2 rounded-full text-sm font-medium opacity-60 hover:opacity-100 transition-opacity"
              >
                {item.label}
              </a>
            ))}
          </div>

          {/* Right side */}
          <div className="flex items-center gap-2.5">
            {/* Desktop login */}
            <button
              onClick={handleLogin}
              disabled={loading}
              className="hidden lg:flex items-center gap-2 px-5 py-2 rounded-full text-sm font-semibold transition-all hover:opacity-90 disabled:opacity-60"
              style={{ background: ORANGE, color: "white" }}
            >
              {loading ? "جارٍ..." : "ابدأ مجاناً"}
            </button>
            <button
              onClick={handleLogin}
              className="hidden lg:flex px-4 py-2 rounded-full text-sm font-medium opacity-60 hover:opacity-100 transition-opacity"
            >
              تسجيل الدخول
            </button>

            {/* Mobile hamburger */}
            <button
              onClick={() => setMobileMenuOpen(v => !v)}
              className="lg:hidden w-9 h-9 rounded-full flex items-center justify-center transition-colors"
              style={{
                border: "1.5px solid rgba(0,0,0,0.14)",
                background: mobileMenuOpen ? DARK : "transparent",
                color: mobileMenuOpen ? "white" : DARK,
              }}
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </nav>
      </header>

      {/* ── Full-Screen Menu ── */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
            className="fixed inset-0 z-40 flex flex-col overflow-y-auto"
            style={{ background: BG, paddingTop: 56 }}
          >
            <FullScreenMenu
              isAr={isAr}
              onLogin={handleLogin}
              loading={loading}
              onClose={() => setMobileMenuOpen(false)}
              onDocsPage={() => { setMobileMenuOpen(false); goToDocs(); }}
              onDocsAgent={() => { setMobileMenuOpen(false); goToDocs("agent-overview"); }}
              onDocsPro={() => { setMobileMenuOpen(false); goToDocs("plans"); }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Hero ── */}
      <section className="relative overflow-hidden" ref={heroRef}>

        {/* Orange panel — desktop: right side | mobile: bottom */}
        <div
          className="absolute bottom-0 left-0 right-0 h-[58%] rounded-t-[48px] lg:hidden"
          style={{ background: ORANGE, zIndex: 0 }}
        />
        <div
          className="hidden lg:block absolute top-0 right-0 h-full w-[44%] rounded-l-[64px]"
          style={{ background: ORANGE, zIndex: 0 }}
        />
        {/* Glow */}
        <div
          className="hidden lg:block absolute top-1/2 right-0 -translate-y-1/2 w-[50%] h-[80%] rounded-l-full opacity-20 blur-3xl"
          style={{ background: ORANGE, zIndex: 0 }}
        />

        <div className="max-w-6xl mx-auto px-6 relative" style={{ zIndex: 1 }}>

          {/* Desktop: two-column | Mobile: stacked */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:min-h-[88vh] gap-12 lg:gap-16 pt-16 pb-20 lg:pt-0 lg:pb-0">

            {/* Left: Text */}
            <motion.div
              style={{ y: heroY }}
              className={`flex-1 text-center lg:${isAr ? "text-right" : "text-left"}`}
            >
              <motion.div
                initial={{ opacity: 0, y: 28 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, ease: [0.4, 0, 0.2, 1] }}
              >
                <p className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold mb-6"
                  style={{ background: `${ORANGE}15`, color: ORANGE }}>
                  ✦ بوت Discord بذكاء اصطناعي
                </p>

                <h1 className="font-bold leading-[0.95] mb-6"
                  style={{ fontSize: "clamp(52px, 9vw, 100px)", letterSpacing: "-3px" }}>
                  <span style={{ color: ORANGE }}>Drox</span><br />
                  Bot
                </h1>

                <p className="text-base lg:text-lg leading-relaxed opacity-60 max-w-md lg:max-w-lg mx-auto lg:mx-0 mb-10">
                  بوت Discord واحد يدير سيرفرك بالكامل — وكيل ذكاء اصطناعي ينفّذ أوامرك بالكلام، مع حماية وتذاكر وترحيب ومستويات وموسيقى. كل شيء في مكان واحد.
                </p>

                <div className="flex flex-col sm:flex-row items-center lg:items-start justify-center lg:justify-start gap-3">
                  <button
                    onClick={handleLogin}
                    disabled={loading}
                    className="px-8 py-3.5 rounded-full font-semibold text-base transition-all active:scale-95 disabled:opacity-60 hover:opacity-90"
                    style={{ background: ORANGE, color: "white", boxShadow: `0 8px 32px ${ORANGE}44` }}
                  >
                    {loading ? "جارٍ التحميل..." : "ابدأ مجاناً"}
                  </button>
                  <button
                    onClick={() => window.open("https://discord.com/oauth2/authorize?client_id=1317358560669208607&permissions=8&integration_type=0&scope=bot", "_blank")}
                    className="px-6 py-3.5 rounded-full font-semibold text-base transition-all hover:opacity-90 flex items-center gap-2"
                    style={{ background: "#D6D0C9", color: DARK }}
                  >
                    <span style={{ color: ORANGE }}>أضف البوت لسيرفرك</span>
                    <ForwardIcon className="w-4 h-4" style={{ color: ORANGE }} />
                  </button>
                </div>

                {/* Stats row — desktop */}
                <div className="hidden lg:flex items-center gap-8 mt-12">
                  {[
                    { n: "Discord", label: "متكامل مع" },
                    { n: "+10", label: "أنظمة متكاملة" },
                    { n: "∞", label: "سيرفرات بلا حد" },
                  ].map(s => (
                    <div key={s.n}>
                      <p className="font-bold text-xl" style={{ color: ORANGE }}>{s.n}</p>
                      <p className="text-xs opacity-40 mt-0.5">{s.label}</p>
                    </div>
                  ))}
                </div>
              </motion.div>
            </motion.div>

            {/* Right: Preview cards — sits on the orange panel */}
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.9, ease: [0.4, 0, 0.2, 1] }}
              className={`flex-1 flex flex-col gap-4 max-w-sm mx-auto lg:max-w-none lg:mx-0 lg:py-14 ${isAr ? "lg:pr-6" : "lg:pl-6"}`}
            >
              {/* Agent card */}
              <div
                className={`rounded-3xl p-6 ${isAr ? "text-right" : "text-left"} relative overflow-hidden`}
                style={{
                  background: DARK_CARD,
                  color: "white",
                  boxShadow: "0 12px 48px rgba(0,0,0,0.28)",
                }}
              >
                <p className="text-xs font-semibold mb-1 uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.4)" }}>Drox Bot</p>
                <h3 className="text-xl lg:text-2xl font-bold mb-2">
                  وكيل ذكاء اصطناعي<br />
                  <span style={{ color: ORANGE }}>لسيرفر Discord</span>
                </h3>
                <p className="text-sm leading-relaxed mb-4" style={{ color: "rgba(255,255,255,0.5)" }}>اكتب طلبك — البوت ينفّذه في سيرفرك فوراً.</p>
                <div className="h-28 lg:h-36">
                  <AgentChatSVG />
                </div>
                <button
                  onClick={handleLogin}
                  className={`absolute bottom-4 ${isAr ? "left-4" : "right-4"} px-4 py-2 rounded-full text-xs font-semibold transition-all hover:opacity-90`}
                  style={{ background: ORANGE, color: "white" }}
                >
                  ابدأ الآن →
                </button>
              </div>

              {/* Protection mini-card */}
              <div
                className={`rounded-3xl p-5 ${isAr ? "text-right" : "text-left"} relative overflow-hidden flex gap-4 items-center`}
                style={{
                  background: "white",
                  boxShadow: "0 4px 24px rgba(0,0,0,0.14)",
                }}
              >
                <div className="flex-1">
                  <p className="text-xs font-semibold mb-1 uppercase tracking-wider" style={{ color: ORANGE }}>نظام الحماية</p>
                  <p className="font-bold text-lg leading-tight" style={{ color: DARK }}>
                    حماية ذكية<br />
                    <span style={{ color: ORANGE }}>على مدار الساعة</span>
                  </p>
                </div>
                <div className="w-28 h-20 flex-shrink-0">
                  <ProtectionSVG />
                </div>
              </div>

              {/* Bottom tag row */}
              <div className="hidden lg:flex items-center gap-2 flex-wrap">
                {["وكيل ذكي", "حماية", "تذاكر", "مستويات", "موسيقى"].map(tag => (
                  <span
                    key={tag}
                    className="px-3 py-1.5 rounded-full text-xs font-semibold"
                    style={{ background: "white", color: DARK }}
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </motion.div>

          </div>
        </div>
      </section>

      {/* ── Guild Ticker ── */}
      <section className="py-10 px-0 overflow-hidden" style={{ background: BG }}>
        <p className="text-[11px] font-semibold uppercase tracking-widest text-center mb-5" style={{ color: `${DARK}40` }}>
          سيرفرات تستخدم Drox
        </p>
        <GuildTicker />
      </section>

      {/* ── Feature Cards ── */}
      <section className="py-20">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          viewport={{ once: true }}
          className="px-6 mb-10 max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4"
        >
          <div>
            <p className="text-xs font-semibold opacity-40 uppercase tracking-wider mb-2">المميزات</p>
            <h2 className="text-3xl lg:text-4xl font-bold" style={{ letterSpacing: "-1px" }}>بوت واحد. كل ما يحتاجه سيرفرك.</h2>
          </div>
          <p className="opacity-40 text-sm sm:text-base pb-1">مرّر أو تصفّح</p>
        </motion.div>

        {/* Mobile: carousel | Desktop: grid */}
        <div className="lg:hidden">
          <CardCarousel />
        </div>
        <div className="hidden lg:grid grid-cols-3 gap-4 px-6 max-w-6xl mx-auto">
          {cards.map((card, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: i * 0.07 }}
              viewport={{ once: true }}
              className="rounded-3xl overflow-hidden cursor-pointer hover:scale-[1.02] transition-transform"
              style={{ background: card.bg, color: card.textColor, minHeight: 360 }}
              onClick={handleLogin}
            >
              <div className="p-6 flex flex-col h-full">
                <p className="text-xs font-semibold opacity-60 mb-2">{card.tag}</p>
                <h3 className="text-xl font-bold leading-tight mb-3">{card.title}</h3>
                <p className="text-sm opacity-70 leading-relaxed mb-4 flex-1">{card.desc}</p>
                <div className="h-40">{card.svg}</div>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── Bento Grid ── */}
      <section className="py-20 px-6 max-w-6xl mx-auto" ref={bentoRef}>
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={bentoVisible ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
          className="mb-10"
        >
          <p className="text-xs font-semibold opacity-40 uppercase tracking-wider mb-2">Drox Bot</p>
          <h2 className="text-3xl lg:text-4xl font-bold" style={{ letterSpacing: "-1px" }}>كل شيء في مكان واحد</h2>
        </motion.div>

        {/* Desktop: row of 4 + big card | Mobile: 2-col */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
          {bentoItems.map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={bentoVisible ? { opacity: 1, y: 0, scale: 1 } : {}}
              transition={{ duration: 0.5, delay: i * 0.08 }}
              className="rounded-3xl p-6 flex flex-col justify-end cursor-pointer transition-transform hover:scale-[1.02] active:scale-[0.98]"
              style={{ background: item.bg, color: item.text, minHeight: 160 }}
              onClick={handleLogin}
            >
              <p className="font-bold text-base leading-tight">{item.label}</p>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={bentoVisible ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.5, delay: 0.35 }}
          className="rounded-3xl p-8 lg:p-10 relative overflow-hidden flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6"
          style={{ background: DARK_CARD, color: "white", minHeight: 180 }}
        >
          <div>
            <p className="text-xs font-semibold opacity-40 uppercase tracking-wider mb-2">Drox Bot</p>
            <h3 className="text-2xl lg:text-3xl font-bold leading-tight">
              بوت واحد يدير{" "}
              <span style={{ color: ORANGE }}>سيرفرك بالكامل</span>
            </h3>
            <p className="text-sm opacity-50 mt-2">وكيل ذكي · حماية · تذاكر · ترحيب · مستويات · موسيقى</p>
          </div>
          <button
            onClick={handleLogin}
            className="flex-shrink-0 px-6 py-3 rounded-full font-semibold text-sm transition-all hover:opacity-90"
            style={{ background: ORANGE, color: "white" }}
          >
            ابدأ الآن →
          </button>
          <div className="absolute bottom-0 right-0 opacity-10">
            <svg width="200" height="200" viewBox="0 0 120 120" fill="none">
              <circle cx="100" cy="100" r="80" fill={ORANGE}/>
            </svg>
          </div>
        </motion.div>
      </section>

      {/* ── Detail Section ── */}
      <section className="py-20 px-6 max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          viewport={{ once: true }}
          className="mb-10"
        >
          <p className="text-xs font-semibold opacity-40 uppercase tracking-wider mb-2">الأنظمة</p>
          <h2 className="text-3xl lg:text-4xl font-bold" style={{ letterSpacing: "-1px" }}>أنظمة كثيرة. سيرفر واحد.</h2>
        </motion.div>

        {/* Mobile: stacked | Desktop: 2-col top row + full-width bottom */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
          <DetailCard
            tag="الوكيل الذكي — إدارة بالكلام"
            title="كلّمه. ينفّذ فوراً."
            desc="البوت يعيش داخل سيرفرك ويحوّل طلباتك إلى إجراءات حقيقية — يضيف رول، يحجب عضو، يرسل رسالة، يعدّل القناة. كل هذا بكلمة واحدة."
            bg={DARK_CARD}
            svg={<AgentChatSVG />}
            textColor="white"
          />
          <DetailCard
            tag="نظام التذاكر — دعم منظّم"
            title="دعم احترافي بضغطة زر"
            desc="تذاكر دعم بأزرار استلام وإغلاق وأرشفة، مع حفظ تلقائي لنسخة كل محادثة. نظّم دعم أعضائك بدون أي فوضى."
            bg="#5865F2"
            svg={<TicketsSVG />}
            textColor="white"
          />
        </div>
        <DetailCard
          tag="الحماية والمستويات — سيرفر آمن ونشط"
          title="احمِ. كافئ. راقب."
          desc="حماية ذكية تحجب السبام والروابط المشبوهة على مدار الساعة، ونظام مستويات بنقاط خبرة ولوحة متصدرين وأدوار تلقائية يكافئ أنشط أعضائك."
          bg={PEACH}
          svg={<LevelsSVG />}
          textColor={DARK}
        />
      </section>

      {/* ── CTA ── */}
      <section className="py-24 px-5 text-center" ref={ctaRef}>
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={ctaVisible ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
        >
          <h2 className="font-bold mb-4" style={{ fontSize: "clamp(36px, 8vw, 60px)", letterSpacing: "-1.5px" }}>
            سيرفرك يستحق وكيلاً.
          </h2>
          <p className="text-base opacity-50 mb-8 max-w-sm mx-auto">
            أضف Drox لسيرفرك وابدأ مجاناً — وكيل ذكي وحماية وتذاكر ومستويات في بوت واحد.
          </p>
          <button
            onClick={handleLogin}
            disabled={loading}
            className="px-10 py-4 rounded-full font-semibold text-base transition-all active:scale-95 disabled:opacity-60 hover:opacity-90"
            style={{ background: ORANGE, color: "white", fontSize: 16, boxShadow: `0 12px 40px ${ORANGE}50` }}
          >
            {loading ? "جارٍ التحميل..." : "ابدأ مجاناً بـ Discord"}
          </button>
        </motion.div>
      </section>

      {/* ── Footer ── */}
      <footer className="py-16 px-6" style={{ borderTop: "1px solid rgba(0,0,0,0.08)" }}>
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-10 mb-12">
            {/* Brand */}
            <div className="flex-shrink-0">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: ORANGE }}>
                  <img src={flytLogo} className="w-6 h-6" alt="Drox" style={{ filter: "invert(1)" }} />
                </div>
                <p className="font-bold text-lg tracking-tight">drox</p>
              </div>
              <p className="text-sm opacity-40 max-w-xs">بوت Discord متكامل بذكاء اصطناعي — إدارة وحماية وتذاكر ومستويات.</p>
            </div>

            {/* Links grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 text-sm flex-1 lg:max-w-xl">
              <div className="flex flex-col gap-2.5">
                <p className="font-semibold text-xs opacity-40 uppercase tracking-wider mb-1">المميزات</p>
                {["الوكيل الذكي", "إضافة البوت", "إدارة الأعضاء", "الأوامر"].map(l => (
                  <a key={l} href="#" className="opacity-60 hover:opacity-100 transition-opacity">{l}</a>
                ))}
              </div>
              <div className="flex flex-col gap-2.5">
                <p className="font-semibold text-xs opacity-40 uppercase tracking-wider mb-1">الأنظمة</p>
                {["نظام الحماية", "نظام التذاكر", "المستويات", "الترحيب والموسيقى"].map(l => (
                  <a key={l} href="#" className="opacity-60 hover:opacity-100 transition-opacity">{l}</a>
                ))}
              </div>
              <div className="flex flex-col gap-2.5">
                <p className="font-semibold text-xs opacity-40 uppercase tracking-wider mb-1">المصادر</p>
                {["Docs", "الأسعار", "الدعم", "لوحة التحكم"].map(l => (
                  <a key={l} href="#" className="opacity-60 hover:opacity-100 transition-opacity">{l}</a>
                ))}
              </div>
              <div className="flex flex-col gap-2.5">
                <p className="font-semibold text-xs opacity-40 uppercase tracking-wider mb-1">Company</p>
                {["About", "Blog", "Privacy", "Terms"].map(l => (
                  <a key={l} href="#" className="opacity-60 hover:opacity-100 transition-opacity">{l}</a>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-xs opacity-40"
            style={{ borderTop: "1px solid rgba(0,0,0,0.08)" }}>
            <p>© 2026 Drox AI. All rights reserved.</p>
            <p>Made with ❤️ for creators</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
