import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { ORANGE, DARK_CARD, PEACH, DARK, GRAY_CARD } from "../constants";
import {
  AgentChatSVG,
  DiscordBotSVG,
  ProtectionSVG,
  TicketsSVG,
  LevelsSVG,
} from "./svgs";
const cards = [
  {
    tag: "وكيل الذكاء الاصطناعي",
    title: "كلّمه. ينفّذ فوراً.",
    desc: "وكيل ذكاء اصطناعي يعيش داخل سيرفرك — يضيف رول، يحجب عضو، يرسل رسالة. كل شيء بكلمة واحدة.",
    bg: "#161618",
    textColor: "white",
    svg: <AgentChatSVG />,
  },
  {
    tag: "الأوامر والإدارة",
    title: "سيرفرك يدار بالكلام",
    desc: "اكتب طلبك بالعربي أو الإنجليزي — البوت يفهم، ينفّذ، ويبلّغك بالنتيجة في ثوانٍ. بدون لمس أي إعداد.",
    bg: "#5865F2",
    textColor: "white",
    svg: <DiscordBotSVG />,
  },
  {
    tag: "نظام الحماية",
    title: "حماية تعمل وحدها",
    desc: "حجب السبام، الروابط المشبوهة، ورفع الرواتب المفاجئ — حماية ذكية تحرس سيرفرك على مدار الساعة.",
    bg: "rgba(232,56,13,0.15)",
    textColor: "white",
    svg: <ProtectionSVG />,
  },
  {
    tag: "نظام التذاكر",
    title: "دعم منظّم لأعضائك",
    desc: "تذاكر بضغطة زر، استلام وإغلاق وأرشفة، وحفظ تلقائي لنسخة كل محادثة. دعم احترافي بلا فوضى.",
    bg: "#1F1F23",
    textColor: "white",
    svg: <TicketsSVG />,
  },
  {
    tag: "نظام المستويات",
    title: "تفاعل يكافئ أعضاءك",
    desc: "نقاط خبرة، مستويات، ولوحة متصدرين تشجّع النشاط — مع أدوار تلقائية لكل مستوى يصله العضو.",
    bg: "#1E1E22",
    textColor: "white",
    svg: <LevelsSVG />,
  },
];
export default function CardCarousel() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const scrollTo = (i: number) => {
    const el = containerRef.current;
    if (!el) return;
    const card = el.children[i] as HTMLElement;
    if (card)
      card.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "start",
      });
    setActive(i);
  };
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onScroll = () => {
      const scrollLeft = el.scrollLeft;
      const cardWidth = el.offsetWidth;
      setActive(Math.round(scrollLeft / cardWidth));
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <div className="relative">
      {" "}
      <div
        ref={containerRef}
        className="flex overflow-x-auto snap-x snap-mandatory gap-4 px-4 pb-2 scrollbar-hide"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {" "}
        {cards.map((card, i) => (
          <motion.div
            key={i}
            className="snap-start flex-shrink-0 rounded-3xl overflow-hidden"
            style={{
              width: "calc(100vw - 48px)",
              minHeight: 520,
              background: card.bg,
              color: card.textColor,
            }}
            initial={{ opacity: 0, scale: 0.97 }}
            whileInView={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: [0.4, 0, 0.2, 1] }}
            viewport={{ once: true, margin: "-10%" }}
          >
            {" "}
            <div
              className="p-7 flex flex-col h-full"
              style={{ minHeight: 520 }}
            >
              {" "}
              <p className="text-sm font-semibold mb-3 opacity-70">
                {card.tag}
              </p>{" "}
              <h3
                className="text-3xl font-bold leading-tight mb-4"
                style={{ fontFamily: "system-ui" }}
              >
                {card.title}
              </h3>{" "}
              <p className="text-sm leading-relaxed opacity-75 mb-6 max-w-xs">
                {card.desc}
              </p>{" "}
              <div
                className="flex-1 flex items-center justify-center"
                style={{ minHeight: 200 }}
              >
                {card.svg}
              </div>{" "}
            </div>{" "}
          </motion.div>
        ))}{" "}
      </div>{" "}
      <div className="flex justify-center gap-2 mt-5">
        {" "}
        {cards.map((_, i) => (
          <button
            key={i}
            onClick={() => scrollTo(i)}
            className="transition-all duration-300 rounded-full"
            style={{
              width: active === i ? 24 : 8,
              height: 8,
              background: active === i ? "#FFFFFF" : "rgba(255,255,255,0.2)",
            }}
          />
        ))}{" "}
      </div>{" "}
    </div>
  );
}
