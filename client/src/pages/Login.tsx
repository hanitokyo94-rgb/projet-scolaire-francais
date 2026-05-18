import { useState, useEffect, useRef, ReactNode } from "react";
import { motion, useScroll, useTransform, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";
import { Menu, X, ArrowRight, ArrowLeft, Plus, Minus, Globe, Bot, Wrench, UserPlus, MessageSquare, Shield, FileCode, BookOpen, Star } from "lucide-react";
import { isAuthenticated } from "@/lib/auth";
import flytLogo from "./drox.png";

interface BotGuild {
  id: string;
  name: string;
  icon: string | null;
  memberCount: number;
}

function formatCount(n: number): string {
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "K";
  return n.toString();
}

function GuildTicker() {
  const [guilds, setGuilds] = useState<BotGuild[]>([]);

  useEffect(() => {
    fetch("/api/public/bot-guilds")
      .then(r => r.json())
      .then(data => { if (Array.isArray(data) && data.length > 0) setGuilds(data); })
      .catch(() => {});
  }, []);

  if (guilds.length === 0) return null;

  const doubled = [...guilds, ...guilds];

  return (
    <div
      className="overflow-hidden w-full"
      style={{ maskImage: "linear-gradient(to right, transparent, black 6%, black 94%, transparent)" }}
    >
      <motion.div
        className="flex gap-5 w-max"
        animate={{ x: ["0%", "-50%"] }}
        transition={{ duration: guilds.length * 3.5, ease: "linear", repeat: Infinity }}
      >
        {doubled.map((g, i) => (
          <div
            key={`${g.id}-${i}`}
            className="flex items-center gap-3.5 flex-shrink-0 px-5"
          >
            {g.icon ? (
              <img
                src={g.icon}
                alt={g.name}
                className="w-12 h-12 rounded-full flex-shrink-0 object-cover"
              />
            ) : (
              <div
                className="w-12 h-12 rounded-full flex-shrink-0 flex items-center justify-center text-base font-bold"
                style={{ background: ORANGE, color: "white" }}
              >
                {g.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex flex-col min-w-0">
              <span className="text-[15px] font-bold leading-tight truncate max-w-[140px]"
                style={{ color: DARK }}>
                {g.name}
              </span>
              <span className="text-[12px] font-medium leading-tight mt-0.5" style={{ color: `${DARK}55` }}>
                {formatCount(g.memberCount)} عضو
              </span>
            </div>
          </div>
        ))}
      </motion.div>
    </div>
  );
}

const ORANGE = "#E8380D";
const BG = "#F0EBE3";
const DARK = "#1A1A1A";
const PEACH = "#F5C4AF";
const GRAY_CARD = "#E2DDD8";
const DARK_CARD = "#2A2A2A";

function useScrollReveal(threshold = 0.15) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisible(true); obs.disconnect(); } }, { threshold });
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return { ref, visible };
}

function AgentChatSVG() {
  return (
    <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
      {/* Main chat window */}
      <rect x="16" y="12" width="288" height="176" rx="16" fill="rgba(255,255,255,0.07)" stroke="rgba(255,255,255,0.12)" strokeWidth="1"/>
      {/* Topbar */}
      <rect x="16" y="12" width="288" height="32" rx="16" fill="rgba(255,255,255,0.05)"/>
      <rect x="16" y="32" width="288" height="12" fill="rgba(255,255,255,0.05)"/>
      <circle cx="32" cy="28" r="5" fill="rgba(255,255,255,0.15)"/>
      <rect x="100" y="20" width="120" height="16" rx="8" fill="rgba(255,255,255,0.07)"/>
      <text x="160" y="32" fill="rgba(255,255,255,0.3)" fontSize="8" textAnchor="middle" fontFamily="system-ui" fontWeight="600">Drox Agent</text>
      {/* User message bubble */}
      <rect x="120" y="56" width="170" height="26" rx="13" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.1)" strokeWidth="1"/>
      <text x="136" y="73" fill="rgba(255,255,255,0.65)" fontSize="9" fontFamily="system-ui">أضف رول Moderator لـ Ahmed</text>
      {/* Bot response */}
      <circle cx="32" cy="108" r="10" fill={ORANGE} fillOpacity="0.2" stroke={ORANGE} strokeWidth="1"/>
      <text x="32" y="112" fill={ORANGE} fontSize="8" textAnchor="middle" fontFamily="system-ui" fontWeight="700">D</text>
      <rect x="48" y="94" width="180" height="42" rx="12" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.1)" strokeWidth="1"/>
      <rect x="58" y="102" width="100" height="6" rx="3" fill="rgba(255,255,255,0.2)"/>
      <rect x="58" y="114" width="140" height="5" rx="2.5" fill="rgba(255,255,255,0.1)"/>
      <rect x="58" y="124" width="80" height="5" rx="2.5" fill="rgba(255,255,255,0.08)"/>
      {/* Action pill */}
      <rect x="48" y="146" width="110" height="22" rx="11" fill={ORANGE} fillOpacity="0.15" stroke={ORANGE} strokeWidth="1"/>
      <circle cx="66" cy="157" r="4" fill={ORANGE} fillOpacity="0.6"/>
      <text x="76" y="161" fill={ORANGE} fontSize="8" fontFamily="system-ui" fontWeight="600">تم إضافة الرول ✓</text>
    </svg>
  );
}

function DiscordBotSVG() {
  return (
    <svg viewBox="0 0 300 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
      {/* Server sidebar */}
      <rect x="12" y="12" width="52" height="176" rx="12" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.1)" strokeWidth="1"/>
      {[0,1,2,3].map(i => (
        <circle key={i} cx="38" cy={32 + i * 36} r="14" fill={i === 0 ? "#5865F2" : "rgba(255,255,255,0.06)"} stroke="rgba(255,255,255,0.08)" strokeWidth="1"/>
      ))}
      {/* Main channel */}
      <rect x="72" y="12" width="216" height="176" rx="12" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.08)" strokeWidth="1"/>
      {/* Channel header */}
      <rect x="84" y="22" width="80" height="10" rx="5" fill="rgba(255,255,255,0.15)"/>
      <rect x="84" y="38" width="120" height="6" rx="3" fill="rgba(255,255,255,0.06)"/>
      {/* Messages */}
      <circle cx="90" cy="72" r="8" fill="rgba(255,255,255,0.1)"/>
      <rect x="104" y="65" width="90" height="6" rx="3" fill="rgba(255,255,255,0.2)"/>
      <rect x="104" y="76" width="140" height="5" rx="2.5" fill="rgba(255,255,255,0.08)"/>
      <circle cx="90" cy="106" r="8" fill={ORANGE} fillOpacity="0.3"/>
      <text x="90" y="110" fill={ORANGE} fontSize="7" textAnchor="middle" fontWeight="700">D</text>
      <rect x="104" y="98" width="60" height="6" rx="3" fill={ORANGE} fillOpacity="0.5"/>
      <rect x="104" y="109" width="150" height="5" rx="2.5" fill="rgba(255,255,255,0.12)"/>
      <rect x="104" y="119" width="110" height="5" rx="2.5" fill="rgba(255,255,255,0.08)"/>
      {/* Command input */}
      <rect x="84" y="156" width="192" height="22" rx="11" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.1)" strokeWidth="1"/>
      <text x="96" y="171" fill="rgba(255,255,255,0.2)" fontSize="9" fontFamily="system-ui">/أضف-رول @user Moderator</text>
      {/* Send button */}
      <circle cx="268" cy="167" r="8" fill={ORANGE}/>
      <path d="M264 167 l5-3 0 6z" fill="white"/>
    </svg>
  );
}

function CodexSVG() {
  return (
    <svg viewBox="0 0 300 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
      {/* Left panel: AI chat */}
      <rect x="10" y="10" width="130" height="180" rx="14" fill="rgba(0,0,0,0.06)" stroke="rgba(0,0,0,0.1)" strokeWidth="1"/>
      <rect x="10" y="10" width="130" height="26" rx="14" fill="rgba(0,0,0,0.05)"/>
      <rect x="10" y="28" width="130" height="8" fill="rgba(0,0,0,0.05)"/>
      <text x="75" y="28" fill="rgba(0,0,0,0.3)" fontSize="8" textAnchor="middle" fontFamily="system-ui" fontWeight="600">Drox Codex</text>
      {/* Chat bubbles */}
      <rect x="18" y="48" width="114" height="20" rx="10" fill="rgba(0,0,0,0.07)"/>
      <text x="26" y="62" fill="rgba(0,0,0,0.45)" fontSize="8" fontFamily="system-ui">ابنِ موقع portfolio</text>
      <rect x="18" y="75" width="114" height="44" rx="10" fill={ORANGE} fillOpacity="0.12" stroke={ORANGE} strokeWidth="0.8" strokeOpacity="0.3"/>
      <rect x="26" y="83" width="70" height="5" rx="2.5" fill={ORANGE} fillOpacity="0.5"/>
      <rect x="26" y="93" width="95" height="4" rx="2" fill="rgba(0,0,0,0.1)"/>
      <rect x="26" y="102" width="80" height="4" rx="2" fill="rgba(0,0,0,0.08)"/>
      {/* Step indicators */}
      {["index.html","style.css","app.js"].map((f,i) => (
        <g key={f}>
          <circle cx="22" cy={132 + i * 16} r="4" fill={i === 0 ? "#22c55e" : i === 1 ? ORANGE : "rgba(0,0,0,0.1)"}/>
          <text x="30" y={136 + i * 16} fill="rgba(0,0,0,0.4)" fontSize="7" fontFamily="monospace">{f}</text>
        </g>
      ))}
      {/* Right panel: preview */}
      <rect x="148" y="10" width="142" height="180" rx="14" fill={DARK_CARD}/>
      <rect x="148" y="10" width="142" height="22" rx="14" fill="#2A2A2A"/>
      <rect x="148" y="24" width="142" height="8" fill="#2A2A2A"/>
      <circle cx="162" cy="21" r="3.5" fill="#FF5F57"/>
      <circle cx="172" cy="21" r="3.5" fill="#FFBD2E"/>
      <circle cx="182" cy="21" r="3.5" fill="#28CA42"/>
      <rect x="200" y="15" width="60" height="12" rx="6" fill="#333"/>
      <text x="230" y="25" fill="#555" fontSize="7" textAnchor="middle" fontFamily="system-ui">drox.app</text>
      <rect x="156" y="40" width="126" height="80" rx="8" fill="#1A1A2E"/>
      <rect x="164" y="50" width="50" height="6" rx="3" fill={ORANGE} fillOpacity="0.7"/>
      <rect x="164" y="62" width="80" height="4" rx="2" fill="rgba(255,255,255,0.1)"/>
      <rect x="164" y="72" width="64" height="4" rx="2" fill="rgba(255,255,255,0.07)"/>
      <rect x="164" y="88" width="44" height="16" rx="8" fill={ORANGE}/>
      <text x="186" y="100" fill="white" fontSize="7" textAnchor="middle" fontFamily="system-ui">ابدأ</text>
      <rect x="156" y="130" width="126" height="50" rx="8" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.06)" strokeWidth="1"/>
      <rect x="164" y="140" width="60" height="5" rx="2.5" fill="rgba(255,255,255,0.08)"/>
      <rect x="164" y="151" width="100" height="4" rx="2" fill="rgba(255,255,255,0.05)"/>
      <rect x="164" y="161" width="80" height="4" rx="2" fill="rgba(255,255,255,0.04)"/>
    </svg>
  );
}

function WebsiteSVG() {
  return (
    <svg viewBox="0 0 300 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
      {/* Phone frame */}
      <rect x="90" y="8" width="120" height="184" rx="24" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5"/>
      <rect x="98" y="20" width="104" height="160" rx="12" fill="rgba(255,255,255,0.08)"/>
      {/* Status bar */}
      <rect x="120" y="12" width="60" height="6" rx="3" fill="rgba(255,255,255,0.1)"/>
      {/* Website content inside phone */}
      <rect x="100" y="24" width="100" height="18" rx="0" fill="rgba(255,255,255,0.05)"/>
      <rect x="108" y="29" width="30" height="6" rx="3" fill="rgba(255,255,255,0.3)"/>
      <rect x="150" y="30" width="20" height="4" rx="2" fill="rgba(255,255,255,0.1)"/>
      <rect x="174" y="30" width="20" height="4" rx="2" fill="rgba(255,255,255,0.1)"/>
      {/* Hero section */}
      <rect x="100" y="46" width="100" height="60" rx="0" fill="rgba(255,255,255,0.04)"/>
      <rect x="108" y="54" width="60" height="8" rx="4" fill="rgba(255,255,255,0.5)"/>
      <rect x="108" y="67" width="84" height="5" rx="2.5" fill="rgba(255,255,255,0.15)"/>
      <rect x="108" y="77" width="70" height="5" rx="2.5" fill="rgba(255,255,255,0.1)"/>
      <rect x="108" y="90" width="50" height="14" rx="7" fill="rgba(255,255,255,0.9)"/>
      <rect x="116" y="95" width="34" height="4" rx="2" fill={ORANGE}/>
      {/* Cards grid */}
      <rect x="100" y="110" width="48" height="38" rx="6" fill="rgba(255,255,255,0.07)" stroke="rgba(255,255,255,0.08)" strokeWidth="1"/>
      <rect x="152" y="110" width="48" height="38" rx="6" fill="rgba(255,255,255,0.07)" stroke="rgba(255,255,255,0.08)" strokeWidth="1"/>
      <rect x="108" y="118" width="30" height="4" rx="2" fill="rgba(255,255,255,0.2)"/>
      <rect x="108" y="127" width="24" height="4" rx="2" fill="rgba(255,255,255,0.1)"/>
      <rect x="160" y="118" width="30" height="4" rx="2" fill="rgba(255,255,255,0.2)"/>
      <rect x="160" y="127" width="24" height="4" rx="2" fill="rgba(255,255,255,0.1)"/>
      {/* Bottom bar */}
      <rect x="100" y="154" width="100" height="26" rx="0" fill="rgba(255,255,255,0.04)"/>
      <circle cx="120" cy="167" r="4" fill="rgba(255,255,255,0.15)"/>
      <circle cx="150" cy="167" r="4" fill="rgba(255,255,255,0.15)"/>
      <circle cx="180" cy="167" r="4" fill="rgba(255,255,255,0.15)"/>
      {/* Deploy badge outside phone */}
      <rect x="12" y="70" width="66" height="36" rx="12" fill="rgba(255,255,255,0.9)" style={{filter:"drop-shadow(0 4px 12px rgba(0,0,0,0.2));"}}/>
      <circle cx="28" cy="82" r="5" fill="#22c55e"/>
      <rect x="38" y="78" width="32" height="5" rx="2.5" fill={DARK} fillOpacity="0.7"/>
      <rect x="38" y="88" width="24" height="4" rx="2" fill={DARK} fillOpacity="0.3"/>
      <text x="26" y="100" fill={DARK} fontSize="7" fontFamily="system-ui" opacity="0.4" fontWeight="600">Live ✓</text>
      {/* Speed badge */}
      <rect x="222" y="90" width="66" height="36" rx="12" fill="rgba(255,255,255,0.9)" style={{filter:"drop-shadow(0 4px 12px rgba(0,0,0,0.2));"}}/>
      <text x="255" y="106" fill={ORANGE} fontSize="11" textAnchor="middle" fontFamily="system-ui" fontWeight="800">⚡</text>
      <rect x="232" y="112" width="46" height="4" rx="2" fill={DARK} fillOpacity="0.2"/>
    </svg>
  );
}

function InfraSVG() {
  return (
    <svg viewBox="0 0 300 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
      {/* Terminal / editor window */}
      <rect x="12" y="12" width="276" height="176" rx="16" fill="rgba(0,0,0,0.05)" stroke="rgba(0,0,0,0.08)" strokeWidth="1"/>
      <rect x="12" y="12" width="276" height="28" rx="16" fill="rgba(0,0,0,0.04)"/>
      <rect x="12" y="28" width="276" height="12" fill="rgba(0,0,0,0.04)"/>
      <circle cx="30" cy="26" r="4" fill="rgba(0,0,0,0.1)"/>
      <circle cx="44" cy="26" r="4" fill="rgba(0,0,0,0.1)"/>
      <circle cx="58" cy="26" r="4" fill="rgba(0,0,0,0.1)"/>
      {/* File tabs */}
      <rect x="72" y="18" width="60" height="16" rx="8" fill={ORANGE} fillOpacity="0.15"/>
      <text x="102" y="30" fill={ORANGE} fontSize="8" textAnchor="middle" fontFamily="monospace" fontWeight="600">bot.js</text>
      <rect x="136" y="18" width="60" height="16" rx="8" fill="rgba(0,0,0,0.05)"/>
      <text x="166" y="30" fill="rgba(0,0,0,0.3)" fontSize="8" textAnchor="middle" fontFamily="monospace">index.js</text>
      {/* Code lines */}
      {[
        { indent: 0, w: 80, c: "#5865F2", o: 0.7 },
        { indent: 16, w: 100, c: "rgba(0,0,0,0.15)", o: 1 },
        { indent: 16, w: 130, c: ORANGE, o: 0.6 },
        { indent: 16, w: 90, c: "rgba(0,0,0,0.15)", o: 1 },
        { indent: 16, w: 110, c: "#22c55e", o: 0.6 },
        { indent: 16, w: 80, c: "rgba(0,0,0,0.1)", o: 1 },
        { indent: 0, w: 60, c: "rgba(0,0,0,0.2)", o: 1 },
        { indent: 16, w: 120, c: ORANGE, o: 0.5 },
        { indent: 16, w: 90, c: "rgba(0,0,0,0.12)", o: 1 },
      ].map((l, i) => (
        <rect key={i} x={20 + l.indent} y={50 + i * 13} width={l.w} height="5" rx="2.5" fill={l.c} fillOpacity={l.o}/>
      ))}
      {/* Status bar */}
      <rect x="12" y="164" width="276" height="24" rx="0" fill="rgba(0,0,0,0.04)"/>
      <rect x="12" y="164" width="276" height="3" fill="rgba(0,0,0,0.05)"/>
      <circle cx="28" cy="176" r="4" fill="#22c55e" fillOpacity="0.8"/>
      <text x="38" y="180" fill="rgba(0,0,0,0.3)" fontSize="7.5" fontFamily="system-ui">Bot Online · 42ms</text>
      <rect x="220" y="169" width="56" height="14" rx="7" fill={ORANGE} fillOpacity="0.15"/>
      <text x="248" y="180" fill={ORANGE} fontSize="7.5" textAnchor="middle" fontFamily="system-ui" fontWeight="600">نشر ✓</text>
    </svg>
  );
}

const cards = [
  {
    tag: "Drox Agent",
    title: "كلّمه. ينفّذ فوراً.",
    desc: "وكيل ذكاء اصطناعي يعيش داخل سيرفرك — يضيف رول، يحجب عضو، يرسل رسالة. كل شيء بكلمة واحدة.",
    bg: DARK_CARD,
    textColor: "white",
    svg: <AgentChatSVG />,
  },
  {
    tag: "Drox Agent",
    title: "سيرفرك يدار بالكلام",
    desc: "اكتب طلبك بالعربي أو الإنجليزي — الوكيل يفهم، ينفّذ، ويبلّغك بالنتيجة في ثوانٍ. بدون لمس أي إعداد.",
    bg: "#5865F2",
    textColor: "white",
    svg: <DiscordBotSVG />,
  },
  {
    tag: "Drox Codex",
    title: "ابنِ بحرية مع الذكاء",
    desc: "صف مشروعك — الذكاء الاصطناعي يكتب الكود، يثبّت الحزم، ويشغّل المشروع في الوقت نفسه وأنت تراقب.",
    bg: PEACH,
    textColor: DARK,
    svg: <CodexSVG />,
  },
  {
    tag: "Drox Codex",
    title: "أطلق موقعك في ثوانٍ",
    desc: "من فكرة إلى موقع React احترافي مع Vite وTailwind — جاهز للنشر وبين يدي زوارك فوراً.",
    bg: ORANGE,
    textColor: "white",
    svg: <WebsiteSVG />,
  },
  {
    tag: "Drox Codex",
    title: "بوتات Discord باحتراف",
    desc: "اطلب بوتاً بأوامر مخصصة ومعالجة أحداث — الكود يُكتب ويُنشر مباشرة على سيرفرك بدون أي إعداد يدوي.",
    bg: GRAY_CARD,
    textColor: DARK,
    svg: <InfraSVG />,
  },
];

const bentoItems = [
  { label: "وكيل سيرفر Discord", bg: "#5865F2", text: "white" },
  { label: "صانع مواقع React", bg: GRAY_CARD, text: DARK },
  { label: "بوتات Discord احترافية", bg: DARK_CARD, text: "white" },
  { label: "مشاريع بالذكاء الاصطناعي", bg: PEACH, text: DARK },
];

function CardCarousel() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  const scrollTo = (i: number) => {
    const el = containerRef.current;
    if (!el) return;
    const card = el.children[i] as HTMLElement;
    if (card) card.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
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
      <div
        ref={containerRef}
        className="flex overflow-x-auto snap-x snap-mandatory gap-4 px-4 pb-2 scrollbar-hide"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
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
            <div className="p-7 flex flex-col h-full" style={{ minHeight: 520 }}>
              <p className="text-sm font-semibold mb-3 opacity-70">{card.tag}</p>
              <h3 className="text-3xl font-bold leading-tight mb-4" style={{ fontFamily: "system-ui" }}>
                {card.title}
              </h3>
              <p className="text-sm leading-relaxed opacity-75 mb-6 max-w-xs">{card.desc}</p>
              <div className="flex-1 flex items-center justify-center" style={{ minHeight: 200 }}>
                {card.svg}
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="flex justify-center gap-2 mt-5">
        {cards.map((_, i) => (
          <button
            key={i}
            onClick={() => scrollTo(i)}
            className="transition-all duration-300 rounded-full"
            style={{
              width: active === i ? 24 : 8,
              height: 8,
              background: active === i ? ORANGE : "#C8BFB5",
            }}
          />
        ))}
      </div>
    </div>
  );
}

function MenuSection({
  title,
  children,
  defaultOpen = false,
  isAr = false,
}: {
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
  isAr?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div style={{ borderBottom: "1px solid rgba(0,0,0,0.08)" }}>
      <button
        onClick={() => setOpen(v => !v)}
        className={`w-full flex items-center justify-between py-5 px-5 ${isAr ? "text-right" : "text-left"}`}
      >
        <span className="text-2xl font-bold tracking-tight">{title}</span>
        <span
          className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
          style={{ background: open ? DARK : "rgba(0,0,0,0.07)", color: open ? "white" : DARK }}
        >
          {open ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
            className="overflow-hidden"
          >
            <div className="pb-5">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MenuItem({
  icon,
  title,
  desc,
  onClick,
  isAr = false,
}: {
  icon: ReactNode;
  title: string;
  desc: string;
  onClick?: () => void;
  isAr?: boolean;
}) {
  const ForwardIcon = isAr ? ArrowLeft : ArrowRight;
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-4 px-5 py-3 ${isAr ? "text-right" : "text-left"} transition-colors active:bg-black/5`}
    >
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ background: "rgba(0,0,0,0.06)" }}
      >
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-base flex items-center gap-1">
          {title} <ForwardIcon className="w-3.5 h-3.5 opacity-40" />
        </p>
        <p className="text-sm opacity-50 truncate">{desc}</p>
      </div>
    </button>
  );
}

function SimpleLink({ label, onClick, isAr = false }: { label: string; onClick?: () => void; isAr?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`block w-full ${isAr ? "text-right" : "text-left"} px-5 py-2 text-base opacity-60 hover:opacity-100 transition-opacity`}
    >
      {label}
    </button>
  );
}

function FullScreenMenu({
  onLogin,
  loading,
  onClose,
  onDocsPage,
  onDocsAgent,
  onDocsPro,
  onDocsCodex,
  isAr = false,
}: {
  onLogin: () => void;
  loading: boolean;
  onClose: () => void;
  onDocsPage: () => void;
  onDocsAgent: () => void;
  onDocsPro: () => void;
  onDocsCodex: () => void;
  isAr?: boolean;
}) {
  return (
    <div className="flex flex-col flex-1">
      <div className="flex-1">

        {/* Drox Codex */}
        <MenuSection title="Drox Codex" defaultOpen>
          <MenuItem
            icon={<Globe className="w-5 h-5" style={{ color: ORANGE }} />}
            title="Codex Builder"
            desc="صانع مواقع ويب وتطبيقات كاملة"
            onClick={onLogin}
            isAr={isAr}
          />
          <MenuItem
            icon={<Bot className="w-5 h-5" style={{ color: "#5865F2" }} />}
            title="Codex Discord"
            desc="بناء بوتات Discord احترافية"
            onClick={onLogin}
            isAr={isAr}
          />
          <MenuItem
            icon={<Wrench className="w-5 h-5 opacity-60" />}
            title="Codex Tools"
            desc="أدوات Node.js وسكريبتات قوية"
            onClick={onLogin}
            isAr={isAr}
          />
        </MenuSection>

        {/* Drox Agent */}
        <MenuSection title="Drox Agent">
          <MenuItem
            icon={<UserPlus className="w-5 h-5" style={{ color: ORANGE }} />}
            title="أضف البوت لسيرفرك"
            desc="أضف Drox Agent مباشرةً إلى Discord"
            onClick={() => window.open("https://discord.com/oauth2/authorize?client_id=1317358560669208607&permissions=8&integration_type=0&scope=bot", "_blank")}
            isAr={isAr}
          />
          <MenuItem
            icon={<MessageSquare className="w-5 h-5 opacity-60" />}
            title="وكيل السيرفر"
            desc="أوامر تتحوّل إلى إجراءات فعلية"
            onClick={onLogin}
            isAr={isAr}
          />
          <MenuItem
            icon={<Shield className="w-5 h-5 opacity-60" />}
            title="إدارة السيرفر"
            desc="أدوار، أعضاء، قنوات — كل شيء بالكلام"
            onClick={onLogin}
            isAr={isAr}
          />
        </MenuSection>

        {/* Drox Docs */}
        <MenuSection title="Drox Docs">
          <MenuItem
            icon={<BookOpen className="w-5 h-5" style={{ color: ORANGE }} />}
            title="Docs page"
            desc="صفحة المستندات الكاملة"
            onClick={onDocsPage}
            isAr={isAr}
          />
          <MenuItem
            icon={<Bot className="w-5 h-5 opacity-60" />}
            title="دليل Drox Agent"
            desc="شرح كامل لأوامر وكيل السيرفر"
            onClick={onDocsAgent}
            isAr={isAr}
          />
          <MenuItem
            icon={<Star className="w-5 h-5 opacity-60" />}
            title="نظام الاشتراكات"
            desc="الفرق بين المجاني وPRO وكيف تفعّل"
            onClick={onDocsPro}
            isAr={isAr}
          />
          <MenuItem
            icon={<FileCode className="w-5 h-5 opacity-60" />}
            title="Drox Codex"
            desc="دليل بناء المشاريع بالذكاء الاصطناعي"
            onClick={onDocsCodex}
            isAr={isAr}
          />
        </MenuSection>

        {/* روابط سريعة */}
        <div className="px-5 pt-6 pb-2">
          <p className="text-xs font-semibold opacity-40 uppercase tracking-wider mb-3">روابط سريعة</p>
          <SimpleLink label="الأسعار" onClick={onClose} isAr={isAr} />
          <SimpleLink label="المدونة" onClick={onClose} isAr={isAr} />
          <SimpleLink label="الدعم" onClick={onClose} isAr={isAr} />
        </div>
      </div>

      {/* Bottom Bar */}
      <div
        className="sticky bottom-0 px-5 py-4 flex gap-3"
        style={{ background: BG, borderTop: "1px solid rgba(0,0,0,0.08)" }}
      >
        <button
          onClick={onLogin}
          disabled={loading}
          className="flex-1 py-3 rounded-full font-semibold text-sm transition-all active:scale-95 disabled:opacity-60"
          style={{ background: ORANGE, color: "white" }}
        >
          {loading ? "جارٍ التحميل..." : "تسجيل الدخول بـ Discord"}
        </button>
        <button
          onClick={onLogin}
          className="px-5 py-3 rounded-full font-semibold text-sm"
          style={{ background: "rgba(0,0,0,0.07)", color: DARK }}
        >
          ابدأ مجاناً
        </button>
      </div>
    </div>
  );
}

function DetailCard({
  tag,
  title,
  desc,
  bg,
  svg,
  textColor,
}: {
  tag: string;
  title: string;
  desc: string;
  bg: string;
  svg: ReactNode;
  textColor: string;
}) {
  const { ref, visible } = useScrollReveal(0.1);
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 30 }}
      animate={visible ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.6 }}
      className="rounded-3xl overflow-hidden mb-4"
      style={{ background: bg, color: textColor }}
    >
      <div className="p-7 flex flex-col md:flex-row gap-6 items-center">
        <div className="flex-1">
          <p className="text-xs font-semibold opacity-50 uppercase tracking-wider mb-2">{tag}</p>
          <h3 className="text-2xl font-bold leading-tight mb-3">{title}</h3>
          <p className="text-sm leading-relaxed opacity-70 max-w-sm">{desc}</p>
        </div>
        <div className="w-full md:w-64 h-48 flex-shrink-0">{svg}</div>
      </div>
    </motion.div>
  );
}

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
              { label: "Drox Agent", href: "#" },
              { label: "Drox Codex", href: "#" },
              { label: "Developers", href: "#" },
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
              onDocsCodex={() => { setMobileMenuOpen(false); goToDocs("codex-overview"); }}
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
                  ✦ وكيل ذكاء اصطناعي لسيرفرك
                </p>

                <h1 className="font-bold leading-[0.95] mb-6"
                  style={{ fontSize: "clamp(52px, 9vw, 100px)", letterSpacing: "-3px" }}>
                  <span style={{ color: ORANGE }}>Drox</span><br />
                  Agent
                </h1>

                <p className="text-base lg:text-lg leading-relaxed opacity-60 max-w-md lg:max-w-lg mx-auto lg:mx-0 mb-10">
                  حوّل كلامك إلى إجراء فعلي داخل سيرفر Discord — الوكيل يفهم طلبك وينفّذه مباشرةً. وأيضاً يبني مشاريعك مع <strong>Drox Codex</strong>.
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
                    onClick={handleLogin}
                    className="px-6 py-3.5 rounded-full font-semibold text-base transition-all hover:opacity-90 flex items-center gap-2"
                    style={{ background: "#D6D0C9", color: DARK }}
                  >
                    <span style={{ color: ORANGE }}>Drox Codex</span>
                    <ForwardIcon className="w-4 h-4" style={{ color: ORANGE }} />
                  </button>
                </div>

                {/* Stats row — desktop */}
                <div className="hidden lg:flex items-center gap-8 mt-12">
                  {[
                    { n: "Discord", label: "متكامل مع" },
                    { n: "2 منتج", label: "Agent + Codex" },
                    { n: "∞", label: "مشاريع بلا حد" },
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
                <p className="text-xs font-semibold mb-1 uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.4)" }}>Drox Agent</p>
                <h3 className="text-xl lg:text-2xl font-bold mb-2">
                  وكيل ذكاء اصطناعي<br />
                  <span style={{ color: ORANGE }}>لسيرفر Discord</span>
                </h3>
                <p className="text-sm leading-relaxed mb-4" style={{ color: "rgba(255,255,255,0.5)" }}>اكتب طلبك — الوكيل ينفّذه في سيرفرك فوراً.</p>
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

              {/* Codex mini-card */}
              <div
                className={`rounded-3xl p-5 ${isAr ? "text-right" : "text-left"} relative overflow-hidden flex gap-4 items-center`}
                style={{
                  background: "white",
                  boxShadow: "0 4px 24px rgba(0,0,0,0.14)",
                }}
              >
                <div className="flex-1">
                  <p className="text-xs font-semibold mb-1 uppercase tracking-wider" style={{ color: ORANGE }}>Drox Codex</p>
                  <p className="font-bold text-lg leading-tight" style={{ color: DARK }}>
                    صانع المشاريع<br />
                    <span style={{ color: ORANGE }}>بالذكاء الاصطناعي</span>
                  </p>
                </div>
                <div className="w-28 h-20 flex-shrink-0">
                  <CodexSVG />
                </div>
              </div>

              {/* Bottom tag row */}
              <div className="hidden lg:flex items-center gap-2 flex-wrap">
                {["Discord Bot", "Websites", "Node.js Tools", "AI Agent"].map(tag => (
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
            <p className="text-xs font-semibold opacity-40 uppercase tracking-wider mb-2">المنتجات</p>
            <h2 className="text-3xl lg:text-4xl font-bold" style={{ letterSpacing: "-1px" }}>قدرتان. منصة واحدة.</h2>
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
          <p className="text-xs font-semibold opacity-40 uppercase tracking-wider mb-2">Drox Platform</p>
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
            <p className="text-xs font-semibold opacity-40 uppercase tracking-wider mb-2">Drox Platform</p>
            <h3 className="text-2xl lg:text-3xl font-bold leading-tight">
              وكيل سيرفرك +{" "}
              <span style={{ color: ORANGE }}>صانع مشاريعك</span>
            </h3>
            <p className="text-sm opacity-50 mt-2">Drox Agent · Drox Codex · مواقع · بوتات Discord</p>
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
          <p className="text-xs font-semibold opacity-40 uppercase tracking-wider mb-2">المنتجات</p>
          <h2 className="text-3xl lg:text-4xl font-bold" style={{ letterSpacing: "-1px" }}>اثنان. هدف واحد.</h2>
        </motion.div>

        {/* Mobile: stacked | Desktop: 2-col top row + full-width bottom */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
          <DetailCard
            tag="Drox Agent — وكيل سيرفر Discord"
            title="كلّمه. ينفّذ فوراً."
            desc="الوكيل يعيش داخل سيرفرك ويحوّل طلباتك إلى إجراءات حقيقية — يضيف رول، يحجب عضو، يرسل رسالة، يعدّل القناة. كل هذا بكلمة واحدة."
            bg={DARK_CARD}
            svg={<AgentChatSVG />}
            textColor="white"
          />
          <DetailCard
            tag="Drox Codex — بوتات Discord"
            title="ابنِ بوت في ثوانٍ"
            desc="من فكرة إلى بوت Discord شغّال — أوامر مخصصة، معالجة أحداث، ونشر فوري. الذكاء الاصطناعي يكتب الكود ويشغّله مباشرة على سيرفرك."
            bg="#5865F2"
            svg={<DiscordBotSVG />}
            textColor="white"
          />
        </div>
        <DetailCard
          tag="Drox Codex — ابنِ بحرية"
          title="صف. شوف. أطلق."
          desc="صف مشروعك بلغتك — الذكاء الاصطناعي يكتب الكود ويثبّت الحزم ويشغّل المشروع أمام عينيك. مواقع، بوتات، أدوات — كل شيء في مكان واحد."
          bg={PEACH}
          svg={<CodexSVG />}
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
            ابدأ مجاناً — سواء أردت وكيل Discord أو صانع مشاريع بالذكاء الاصطناعي.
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
              <p className="text-sm opacity-40 max-w-xs">منصة ذكاء اصطناعي متكاملة — وكيل Discord وصانع مشاريع.</p>
            </div>

            {/* Links grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 text-sm flex-1 lg:max-w-xl">
              <div className="flex flex-col gap-2.5">
                <p className="font-semibold text-xs opacity-40 uppercase tracking-wider mb-1">Drox Agent</p>
                {["وكيل السيرفر", "إضافة البوت", "إدارة الأعضاء", "الأوامر"].map(l => (
                  <a key={l} href="#" className="opacity-60 hover:opacity-100 transition-opacity">{l}</a>
                ))}
              </div>
              <div className="flex flex-col gap-2.5">
                <p className="font-semibold text-xs opacity-40 uppercase tracking-wider mb-1">Drox Codex</p>
                {["Codex Builder", "Codex Discord", "Codex Tools", "المشاريع"].map(l => (
                  <a key={l} href="#" className="opacity-60 hover:opacity-100 transition-opacity">{l}</a>
                ))}
              </div>
              <div className="flex flex-col gap-2.5">
                <p className="font-semibold text-xs opacity-40 uppercase tracking-wider mb-1">Developers</p>
                {["API Docs", "Webhooks", "SDK", "Open Source"].map(l => (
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
