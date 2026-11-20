import { motion } from "framer-motion";
import { ORANGE } from "../constants";
import { HeroDashboard } from "./HeroDashboard";
import { Button } from "@/components/ui/button";

const DISCORD_INVITE_URL = "https://invite.droxbot.online/";

export const HeroSection = ({
  isAuthenticated,
  navigate,
  handleLogin,
  loading,
}: any) => {
  return (
    <section className="relative flex min-h-[760px] flex-1 flex-col items-center px-5 pb-0 pt-28 text-center sm:px-6 sm:pt-32 md:min-h-[850px] lg:pt-36">
      <div className="flex w-full flex-col items-center">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.6,
            delay: 0.05,
            ease: [0.22, 1, 0.36, 1] as const,
          }}
          className="mb-6 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold sm:px-4"
          style={{
            background: "rgba(232,56,13,0.1)",
            borderColor: "rgba(232,56,13,0.28)",
            color: ORANGE,
          }}
        >
          <span className="h-1.5 w-1.5 animate-ping rounded-full bg-[#E8380D]" />
          <span>وكيل ذكاء اصطناعي لـ Discord</span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.6,
            delay: 0.1,
            ease: [0.25, 0.1, 0.25, 1] as const,
          }}
          className="mt-0 mb-5 max-w-4xl text-center text-[clamp(2.35rem,8vw,4.1rem)] font-semibold leading-[1.08] tracking-[-0.035em] text-white"
        >
          أدِر سيرفرك بالكامل
          <br />
          <span style={{ color: ORANGE }} className="italic">
            بكلمة واحدة.
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.6,
            delay: 0.2,
            ease: [0.25, 0.1, 0.25, 1] as const,
          }}
          className="mb-8 max-w-[31rem] text-center text-[15px] leading-7 text-white/75 sm:text-base md:text-lg"
        >
          وكيل ذكاء اصطناعي يعيش داخل سيرفرك — ينفّذ أوامرك بالكلام مع حماية
          وتذاكر ومستويات في بوت واحد.
        </motion.p>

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
          <div className="flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row">
            {isAuthenticated() ? (
              <Button
                size="lg"
                onClick={() => navigate("/dashboard")}
                className="min-w-[190px]"
              >
                لوحة التحكم
              </Button>
            ) : (
              <Button
                size="lg"
                onClick={handleLogin}
                disabled={loading}
                aria-busy={loading}
                className="min-w-[190px]"
              >
                {loading ? "جارٍ التحميل..." : "ابدأ مجاناً بـ Discord"}
              </Button>
            )}
            <Button asChild variant="secondary" size="lg" className="min-w-[190px]">
              <a href={DISCORD_INVITE_URL} target="_blank" rel="noreferrer">
                أضف البوت للسيرفر
              </a>
            </Button>
          </div>
          <span className="text-sm text-white/55">لا يلزم بطاقة ائتمان</span>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-[11px] text-white/50 sm:gap-3">
            {[
              "إعداد سريع",
              "يدعم العربية",
              "خطة مجانية",
            ].map((item) => (
              <span
                key={item}
                className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5"
              >
                {item}
              </span>
            ))}
          </div>
        </motion.div>

        <div className="mt-10 w-full pb-0 sm:mt-12">
          <HeroDashboard />
        </div>
      </div>
    </section>
  );
};
