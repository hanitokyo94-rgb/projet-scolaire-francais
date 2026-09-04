import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown } from "lucide-react";

interface FaqItem {
  q: string;
  a: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    q: "هل Drox مجاني؟",
    a: "نعم. الخطة المجانية تشمل الوكيل الذكي الأساسي والتذاكر وسيرفرًا واحدًا، ويمكنك الترقية في أي وقت.",
  },
  {
    q: "كيف أضيف البوت إلى سيرفري؟",
    a: "اضغط زر أضف البوت إلى سيرفرك، سجّل الدخول عبر Discord، ثم اختر سيرفرك وامنح الأذونات.",
  },
  {
    q: "هل الوكيل الذكي يفهم العربية؟",
    a: "نعم، يفهم العربية والإنجليزية ويستجيب بلغة الأمر نفسه.",
  },
  {
    q: "ماذا تشمل الحماية التلقائية؟",
    a: "حجب السبام والروابط المشبوهة، وكشف الحسابات الوهمية، ومنع الاختراقات والتخريب تلقائيًا.",
  },
  {
    q: "هل يمكنني إلغاء اشتراكي؟",
    a: "نعم، يمكنك الإلغاء في أي وقت من صفحة الفواتير والاشتراك دون شروط إضافية.",
  },
  {
    q: "هل بيانات سيرفري آمنة؟",
    a: "نخزّن الحد الأدنى من البيانات اللازمة لتشغيل الأنظمة فقط، ولا نشاركها مع أي طرف ثالث.",
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const reduceMotion = useReducedMotion();
  const ease = [0.22, 1, 0.36, 1] as const;

  return (
    <section id="faq" style={{ background: "#0a0a0a", padding: "140px 0" }}>
      <motion.div
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 26 }}
        whileInView={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.7, ease }}
        style={{ maxWidth: 760, margin: "0 auto", padding: "0 24px" }}
      >
        <div style={{ textAlign: "center", marginBottom: 56 }}>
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
            الأسئلة الشائعة
          </h2>
          <p
            style={{
              fontSize: 15,
              color: "rgba(255,255,255,0.45)",
              margin: "18px 0 0",
              letterSpacing: "-0.2px",
            }}
          >
            كل ما تحتاج معرفته قبل أن تبدأ.
          </p>
        </div>

        <div>
          {FAQ_ITEMS.map((item, i) => {
            const isOpen = openIndex === i;
            return (
              <div
                key={item.q}
                style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : i)}
                  aria-expanded={isOpen}
                  aria-controls={`faq-panel-${i}`}
                  className="flex w-full items-center justify-between gap-4 text-right transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                  style={{
                    background: "none",
                    border: "none",
                    padding: "26px 12px",
                    borderRadius: 14,
                    cursor: "pointer",
                    color: isOpen ? "#fff" : "rgba(255,255,255,0.85)",
                    fontSize: 16,
                    fontWeight: 600,
                    letterSpacing: "-0.2px",
                  }}
                >
                  <span>{item.q}</span>
                  <motion.span
                    animate={{ rotate: isOpen ? 180 : 0 }}
                    transition={{ duration: 0.3, ease }}
                    className="flex-shrink-0"
                    style={{ color: isOpen ? "#E8380D" : "rgba(255,255,255,0.65)", display: "inline-flex" }}
                  >
                    <ChevronDown size={22} strokeWidth={2.4} />
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      key="faq-panel"
                      id={`faq-panel-${i}`}
                      role="region"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={
                        reduceMotion
                          ? { duration: 0.15, ease }
                          : { duration: 0.4, ease }
                      }
                      style={{ overflow: "hidden" }}
                    >
                      <p
                        style={{
                          fontSize: 14.5,
                          lineHeight: 1.85,
                          color: "rgba(255,255,255,0.5)",
                          margin: "0 0 26px",
                          padding: "0 4px",
                          maxWidth: "92%",
                        }}
                      >
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </motion.div>
    </section>
  );
}
