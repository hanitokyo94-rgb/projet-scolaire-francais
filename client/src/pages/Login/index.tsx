import { useState, useEffect, useRef } from "react";
import { useTranslation } from "@/hooks/use-translation";
import { useLogin } from "./hooks/useLogin";
import { useFeatureTabs } from "./hooks/useFeatureTabs";
import { Navbar } from "./components/Navbar";
import { HeroSection } from "./components/HeroSection";
import { FeatureSection } from "./components/FeatureSection";
import { PricingSection } from "./components/PricingSection";
import { Footer } from "./components/Footer";
import { SystemsStack } from "./components/SystemsStack";
import { isAuthenticated } from "@/lib/auth";
import flytLogo from "../drox.png";
import GuildTicker from "./components/GuildTicker";
import { IntroPara } from "./components/IntroPara";
import { motion } from "framer-motion";

export default function LoginPage() {
  const { navigate, loading, handleLogin } = useLogin();
  const { lang, isAr } = useTranslation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const { activeFeature, setActiveFeature, tabProgress, setTabProgress } = useFeatureTabs();

  // Slow down the background video
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = 0.6;
    }
  }, []);

  useEffect(() => {
    document.body.style.background = "#000";
    return () => {
      document.body.style.background = "";
    };
  }, []);

  useEffect(() => {
    document.documentElement.style.scrollBehavior = "auto";
    return () => {
      document.documentElement.style.scrollBehavior = "";
    };
  }, []);

  useEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
    window.scrollTo(0, 0);
  }, []);

  return (
    <div
      dir="rtl"
      style={{
        background: "#000",
        color: "#fff",
        fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
        overflowX: "clip",
      }}
      className="min-h-screen"
    >
      {/* KELO-STYLE HERO */}
      <section
        className="relative flex flex-col"
        style={{ background: "#000", fontFamily: "'DM Sans', 'Inter', sans-serif" }}
      >
        <video
          ref={videoRef}
          autoPlay
          muted
          loop
          playsInline
          className="absolute inset-0 w-full h-full object-cover z-0"
        >
          <source src="/video/bg.mp4" type="video/mp4" />
        </video>

        <div className="absolute inset-0 bg-black/30 z-[1]" />

        <div
          className="absolute bottom-0 left-0 right-0 h-64 z-[2] pointer-events-none"
          style={{ background: "linear-gradient(to bottom, transparent, #000)" }}
        />

        <Navbar
          navigate={navigate}
          loading={loading}
          handleLogin={handleLogin}
          mobileMenuOpen={mobileMenuOpen}
          setMobileMenuOpen={setMobileMenuOpen}
        />

        <HeroSection
          isAuthenticated={isAuthenticated}
          navigate={navigate}
          handleLogin={handleLogin}
          loading={loading}
        />
      </section>

      <GuildTicker />

      <div className="relative">
        <div
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: "50%",
            transform: "translateX(-600px)",
            width: "1px",
            background: "linear-gradient(to bottom, rgba(255,255,255,0), rgba(255,255,255,0.06) 50px, rgba(255,255,255,0.06) calc(100% - 100px), rgba(255,255,255,0))",
            pointerEvents: "none",
            zIndex: 40,
          }}
          className="hidden lg:block"
        />
        <div
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: "50%",
            transform: "translateX(600px)",
            width: "1px",
            background: "linear-gradient(to bottom, rgba(255,255,255,0), rgba(255,255,255,0.06) 50px, rgba(255,255,255,0.06) calc(100% - 100px), rgba(255,255,255,0))",
            pointerEvents: "none",
            zIndex: 40,
          }}
          className="hidden lg:block"
        />

        <section className="px-6" style={{ background: "#000", paddingTop: 130, paddingBottom: 130 }}>
          <div style={{ maxWidth: 640, margin: "0 auto" }}>
            <IntroPara text="Drox بوت Discord مبني للمجتمعات التي تحتاج بوتاً ذكياً. وكيل ذكاء اصطناعي، حماية، تذاكر، مستويات وموسيقى — كل شيء في مكان واحد." />
            <IntroPara text="الوكيل يفهمك. تكتب طلبك بالكلام العادي — عربي أو إنجليزي — وينفّذه فوراً داخل السيرفر. بدون أوامر معقدة، بدون إعدادات، بدون حفظ." />
            <IntroPara text="وكل الأنظمة الأخرى تعمل في الخلفية — تحمي سيرفرك، تنظّم دعم أعضائك، تكافئ الأكثر نشاطاً. أنت تدير، والبوت يُنفّذ." last />
          </div>
        </section>

        <FeatureSection
          activeFeature={activeFeature}
          setActiveFeature={setActiveFeature}
          tabProgress={tabProgress}
          setTabProgress={setTabProgress}
        />

        <SystemsStack />

        <PricingSection
          isAuthenticated={isAuthenticated}
          handleLogin={handleLogin}
          navigate={navigate}
        />

        <div className="relative py-36 px-5 text-center overflow-hidden" style={{ background: "#000" }}>
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ background: "radial-gradient(ellipse 55% 45% at 50% 100%, rgba(232,56,13,0.06) 0%, transparent 70%)" }}
          />
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest mb-5" style={{ color: "rgba(255,255,255,0.28)" }}>
              ابدأ الآن
            </p>
            <h2 className="font-black text-white mb-5" style={{ fontSize: "clamp(34px, 7vw, 72px)", letterSpacing: "-2.5px", lineHeight: 1.04 }}>
              سيرفرك يستحق <br /><span style={{ color: "rgba(255,255,255,0.3)" }}>وكيلاً ذكياً.</span>
            </h2>
            <p className="text-base mb-12 max-w-sm mx-auto" style={{ color: "rgba(255,255,255,0.32)" }}>
              أضف Drox لسيرفرك وابدأ مجاناً — وكيل ذكي وحماية وتذاكر ومستويات في بوت واحد.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              {isAuthenticated() ? (
                <motion.button
                  onClick={() => navigate("/dashboard")}
                  className="px-9 py-3.5 rounded-full font-semibold text-sm"
                  style={{ background: "#fff", color: "#000" }}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                >
                  الذهاب إلى لوحة التحكم
                </motion.button>
              ) : (
                <motion.button
                  onClick={handleLogin}
                  disabled={loading}
                  className="px-9 py-3.5 rounded-full font-semibold text-sm disabled:opacity-40"
                  style={{ background: "#fff", color: "#000" }}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                >
                  {loading ? "جارٍ التحميل..." : "ابدأ مجاناً بـ Discord"}
                </motion.button>
              )}
              <motion.button
                onClick={() => window.open("https://discord.com/oauth2/authorize?client_id=1317358560669208607&permissions=8&integration_type=0&scope=bot", "_blank")}
                className="px-7 py-3.5 rounded-full font-semibold text-sm"
                style={{ background: "#111", color: "rgba(255,255,255,0.6)", border: "1px solid rgba(255,255,255,0.1)" }}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
              >
                أضف البوت للسيرفر
              </motion.button>
            </div>
          </div>
        </div>

        <Footer flytLogo={flytLogo} />
      </div>
    </div>
  );
}

export function DiscordMockup({ isAr }: { isAr: boolean }) {
  return null;
}