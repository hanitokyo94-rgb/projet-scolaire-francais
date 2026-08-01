import { motion } from "framer-motion";
import { ORANGE } from "../constants";
import { HeroDashboard } from "./HeroDashboard";
export const HeroSection = ({
  isAuthenticated,
  navigate,
  handleLogin,
  loading,
}: any) => {
  return (
    <section className="relative flex-1 flex flex-col items-center text-center px-6 pt-[120px] pb-0 z-10">
      {" "}
      <div className="flex flex-col items-center w-full">
        {" "}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.6,
            delay: 0.05,
            ease: [0.22, 1, 0.36, 1] as const,
          }}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold mb-6"
          style={{
            background: "rgba(232,56,13,0.08)",
            border: "1px solid rgba(232,56,13,0.22)",
            color: ORANGE,
          }}
        >
          {" "}
          <span className="w-1.5 h-1.5 rounded-full bg-[#E8380D] animate-ping" />{" "}
          ✦ وكيل ذكاء اصطناعي لـ Discord{" "}
        </motion.div>{" "}
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.6,
            delay: 0.1,
            ease: [0.25, 0.1, 0.25, 1] as const,
          }}
          className="text-center font-semibold text-5xl md:text-6xl lg:text-[62px] leading-[1.1] tracking-[-0.02em] text-white max-w-4xl mt-0 mb-4"
        >
          {" "}
          أدِر سيرفرك بالكامل <br />{" "}
          <span style={{ color: ORANGE }} className="italic">
            بكلمة واحدة.
          </span>{" "}
        </motion.h1>{" "}
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.6,
            delay: 0.2,
            ease: [0.25, 0.1, 0.25, 1] as const,
          }}
          className="text-center text-base md:text-lg text-white/80 max-w-[480px] leading-relaxed mb-8"
        >
          {" "}
          وكيل ذكاء اصطناعي يعيش داخل سيرفرك — ينفّذ أوامرك بالكلام مع حماية
          وتذاكر ومستويات في بوت واحد.{" "}
        </motion.p>{" "}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.6,
            delay: 0.3,
            ease: [0.25, 0.1, 0.25, 1] as const,
          }}
          className="flex flex-col items-center gap-3"
        >
          {" "}
          {isAuthenticated() ? (
            <button
              onClick={() => navigate("/dashboard")}
              className="rounded-full px-10 py-4 text-base font-semibold bg-white/10 backdrop-blur-lg border border-white/20 text-white hover:bg-white/20 transition-all shadow-2xl hover:scale-105 active:scale-95"
              style={{ boxShadow: "0 8px 32px 0 rgba(31, 38, 135, 0.37)" }}
            >
              {" "}
              لوحة التحكم{" "}
            </button>
          ) : (
            <button
              onClick={handleLogin}
              disabled={loading}
              className="rounded-full px-10 py-4 text-base font-semibold bg-white/10 backdrop-blur-lg border border-white/20 text-white hover:bg-white/20 transition-all shadow-2xl hover:scale-105 active:scale-95 disabled:opacity-50"
              style={{ boxShadow: "0 8px 32px 0 rgba(31, 38, 135, 0.37)" }}
            >
              {" "}
              {loading ? "جارٍ..." : "ابدأ مجاناً بـ Discord"}{" "}
            </button>
          )}{" "}
          <span className="text-sm text-white/60">
            لا يلزم بطاقة ائتمان
          </span>{" "}
        </motion.div>{" "}
        <div className="mt-10 w-full pb-0">
          {" "}
          <HeroDashboard />{" "}
        </div>{" "}
      </div>{" "}
    </section>
  );
};
