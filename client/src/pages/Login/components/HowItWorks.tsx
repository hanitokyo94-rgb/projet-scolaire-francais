import { motion, useReducedMotion } from "framer-motion";
import { LayoutDashboard, Link2, MousePointerClick } from "@/components/ui/glass-icons";

interface Step {
  number: string;
  title: string;
  desc: string;
  icon: typeof MousePointerClick;
}

const STEPS: Step[] = [
  {
    number: "01",
    title: "أضف البوت",
    desc: "اضغط زر الإضافة وامنح الأذونات في أقل من دقيقة.",
    icon: MousePointerClick,
  },
  {
    number: "02",
    title: "اربط سيرفرك",
    desc: "اختر سيرفرك من لوحة التحكم وفعّل الأنظمة التي تحتاجها.",
    icon: Link2,
  },
  {
    number: "03",
    title: "أدر كل شيء",
    desc: "أوامر داخل Discord أو من لوحة التحكم، وأنت مرتاح.",
    icon: LayoutDashboard,
  },
];

export function HowItWorks() {
  const reduceMotion = useReducedMotion();
  const hidden = reduceMotion ? { opacity: 0 } : { opacity: 0, y: 26 };
  const shown = reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 };
  const ease = [0.22, 1, 0.36, 1] as const;

  return (
    <section id="how-it-works" style={{ background: "#0a0a0a", padding: "140px 0" }}>
      <div style={{ maxWidth: 1160, margin: "0 auto", padding: "0 24px" }}>
        <motion.div
          initial={hidden}
          whileInView={shown}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.7, ease }}
          style={{ textAlign: "center", marginBottom: 72 }}
        >
          <h2
            style={{
              fontSize: "clamp(30px, 4.5vw, 54px)",
              fontWeight: 900,
              color: "#fff",
              letterSpacing: "-2px",
              lineHeight: 1.05,
              margin: 0,
            }}
          >
            ثلاث خطوات فقط.
            <br />
            <span style={{ color: "rgba(255,255,255,0.3)" }}>
              من التثبيت إلى الإدارة الكاملة في دقائق.
            </span>
          </h2>
        </motion.div>

        <div className="relative">
          {/* خط رابط أفقي رفيع خلف البطاقات على الديسكتوب */}
          <div
            aria-hidden="true"
            className="hidden md:block"
            style={{
              position: "absolute",
              top: 68,
              left: "16.666%",
              width: "66.666%",
              height: 1,
              background: "rgba(255,255,255,0.06)",
              pointerEvents: "none",
            }}
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {STEPS.map((step, i) => {
              const Icon = step.icon;
              return (
                <motion.div
                  key={step.number}
                  initial={hidden}
                  whileInView={shown}
                  viewport={{ once: true, margin: "-80px" }}
                  transition={{ duration: 0.7, delay: i * 0.1, ease }}
                  style={{
                    position: "relative",
                    background: "#0A0A0B",
                    border: "1px solid rgba(255,255,255,0.06)",
                    borderRadius: 26,
                    padding: "36px 32px 40px",
                  }}
                >
                  <div
                    aria-hidden="true"
                    style={{
                      fontSize: 64,
                      fontWeight: 900,
                      lineHeight: 1,
                      color: "rgba(255,255,255,0.14)",
                      letterSpacing: "-2px",
                      userSelect: "none",
                    }}
                  >
                    {step.number}
                  </div>
                  <div
                    className="flex items-center justify-center"
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 14,
                      background: "rgba(255,255,255,0.04)",
                      border: "1px solid rgba(255,255,255,0.08)",
                      marginTop: 28,
                    }}
                  >
                    <Icon size={20} strokeWidth={1.8} color="rgba(255,255,255,0.75)" />
                  </div>
                  <h3
                    style={{
                      fontSize: 17,
                      fontWeight: 700,
                      color: "rgba(255,255,255,0.92)",
                      margin: "24px 0 0",
                      letterSpacing: "-0.3px",
                    }}
                  >
                    {step.title}
                  </h3>
                  <p
                    style={{
                      fontSize: 14,
                      lineHeight: 1.75,
                      color: "rgba(255,255,255,0.55)",
                      margin: "10px 0 0",
                    }}
                  >
                    {step.desc}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
