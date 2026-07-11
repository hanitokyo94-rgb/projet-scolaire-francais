import { useState, useEffect, useRef } from "react";
import {
  motion,
  useScroll,
  useTransform,
  useSpring,
  AnimatePresence,
  useInView,
} from "framer-motion";
import { useLocation } from "wouter";
import { Menu, X, Bot, ShieldCheck, Ticket, Music2, Lock, Activity, Search, User, Check, AlertTriangle, Send, Terminal, ArrowRight, ArrowLeft } from "lucide-react";
import { isAuthenticated } from "@/lib/auth";
import { useTranslation } from "@/hooks/use-translation";
import flytLogo from "../drox.png";
import { ORANGE } from "./constants";
import Lenis from "@studio-freight/lenis";

import GuildTicker from "./components/GuildTicker";
import CardCarousel from "./components/CardCarousel";
import FullScreenMenu from "./components/Navigation";

// ─── Spring config ────────────────────────────────────────────────────────────
const SPRING_SMOOTH = { stiffness: 38, damping: 28, mass: 1.6 };
const SPRING_FAST = { stiffness: 80, damping: 26, mass: 1.0 };

// Premium "expo-out" easing — used across every scroll reveal for a
// consistent, high-end feel (same curve Linear / Vercel-style sites use).
const EASE = [0.16, 1, 0.3, 1] as const;

// ─── Section reveal wrapper — reusable, scroll-triggered (not timer-based) ──
function Reveal({
  children,
  className,
  style,
  id,
  margin = "-12% 0px -12% 0px",
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  id?: string;
  margin?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: margin as any });
  return (
    <motion.section
      id={id}
      ref={ref}
      initial={{ opacity: 0, y: 46, filter: "blur(8px)" }}
      animate={isInView ? { opacity: 1, y: 0, filter: "blur(0px)" } : {}}
      transition={{ duration: 1, ease: EASE }}
      className={className}
      style={style}
    >
      {children}
    </motion.section>
  );
}

// ─── Scroll-brightness paragraph ─────────────────────────────────────────────
function IntroPara({ text, last = false }: { text: string; last?: boolean }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const isInView = useInView(ref, {
    once: false,
    margin: "-36% 0px -36% 0px",
  });
  return (
    <motion.p
      ref={ref}
      animate={{
        color: isInView ? "rgba(255,255,255,0.92)" : "rgba(255,255,255,0.2)",
        fontWeight: isInView ? 600 : 400,
      }}
      transition={{ duration: 0.5, ease: "easeInOut" }}
      style={{
        fontSize: "clamp(17px, 1.45vw, 19px)",
        letterSpacing: "-0.15px",
        lineHeight: 1.72,
        marginBottom: last ? 0 : "1.8rem",
      }}
    >
      {text}
    </motion.p>
  );
}

// ─── Simple fade-up on viewport enter ────────────────────────────────────────
function FadeUp({
  children,
  delay = 0,
  className,
  style,
  distance = 28,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  style?: React.CSSProperties;
  distance?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-10% 0px" });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: distance, filter: "blur(4px)" }}
      animate={isInView ? { opacity: 1, y: 0, filter: "blur(0px)" } : {}}
      transition={{ duration: 0.85, delay, ease: EASE }}
      className={className}
      style={style}
    >
      {children}
    </motion.div>
  );
}

// ─── Staggered grid reveal — cascades children in on scroll ──────────────────
const staggerParent = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.04 } },
};
const staggerChild = {
  hidden: { opacity: 0, y: 24, filter: "blur(4px)" },
  show: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.7, ease: EASE } },
};
function StaggerGrid({ children, className, style }: { children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-10% 0px" });
  return (
    <motion.div ref={ref} className={className} style={style} variants={staggerParent} initial="hidden" animate={isInView ? "show" : "hidden"}>
      {children}
    </motion.div>
  );
}

// ─── Hero mockup — clean preview frame, no sidebar, no overlay card ─────────
const PREVIEW_IMAGE_SRC = "/drox-perview.png";

function HeroMockup() {
  return (
    <div
      className="relative rounded-2xl overflow-hidden mx-auto"
      style={{
        maxWidth: 1180,
        border: "1px solid rgba(255,255,255,0.10)",
        boxShadow: "0 -30px 120px rgba(0,0,0,0.55), 0 60px 120px rgba(0,0,0,0.95)",
        background: "#0A0A0A",
      }}
    >
      <div className="h-12 flex items-center justify-between px-5" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="h-2 w-24 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
        <Search className="w-3.5 h-3.5" style={{ color: "rgba(255,255,255,0.22)" }} />
      </div>

      <div className="relative overflow-hidden" style={{ minHeight: "min(680px, 64vh)", background: "#0D0D0F" }}>
        <img
          src={PREVIEW_IMAGE_SRC}
          alt="Drox Dashboard"
          className="w-full h-full object-cover object-top select-none"
          draggable={false}
        />
      </div>
    </div>
  );
}

// ─── Bot preview placeholder ──────────────────────────────────────────────────
function BotPreviewPlaceholder({ label, aspect = "16/9" }: { label: string; aspect?: string }) {
  const isAgent = label.toLowerCase().includes("agent") || label.includes("الوكيل");
  const isProtection = label.toLowerCase().includes("protection") || label.includes("الحماية");
  const isTickets = label.toLowerCase().includes("ticket") || label.includes("التذاكر");
  const isLevels = label.toLowerCase().includes("level") || label.includes("المستويات");

  const containerStyle: React.CSSProperties = {
    width: "100%",
    height: "100%",
    borderRadius: 20,
    background: "#0A0A0C",
    border: "1px solid rgba(255,255,255,0.05)",
    overflow: "hidden",
    fontFamily: "Inter, system-ui, sans-serif",
    display: "flex",
    flexDirection: "column",
    aspectRatio: aspect === "auto" ? undefined : aspect,
  };

  if (isAgent) {
    return (
      <div style={containerStyle} className="text-right select-none" dir="rtl">
        {/* Chat screen layout */}
        <div style={{ display: "flex", height: "100%", width: "100%" }}>
          {/* Side column */}
          <div style={{ width: "30%", background: "#070709", borderLeft: "1px solid rgba(255,255,255,0.05)", padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "0 6px 8px", borderBottom: "1px solid rgba(255,255,255,0.03)" }}>
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#10b981" }} />
              <span style={{ fontSize: 10, fontWeight: 700, color: "rgba(255,255,255,0.3)", letterSpacing: "0.1em" }}>سيرفر التجربة</span>
            </div>
            {["#عام", "#الأوامر", "#سجلات-الوكيل"].map((ch, idx) => (
              <div key={idx} style={{
                display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 8, fontSize: 12,
                background: idx === 1 ? "rgba(255,255,255,0.04)" : "transparent",
                color: idx === 1 ? "#fff" : "rgba(255,255,255,0.4)"
              }}>
                <span style={{ color: "rgba(255,255,255,0.2)" }}>#</span>
                <span style={{ fontWeight: 500 }} className="truncate">{ch.substring(1)}</span>
              </div>
            ))}
          </div>
          {/* Chat pane */}
          <div style={{ flex: 1, padding: 16, display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#0A0A0C" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {/* Message 1 */}
              <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                <div style={{ width: 32, height: 32, borderRadius: "50%", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: "bold", color: "rgba(255,255,255,0.6)" }} className="flex justify-center items-center">
                  M
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: "rgba(255,255,255,0.8)" }}>Malek</span>
                    <span style={{ fontSize: 9, color: "rgba(255,255,255,0.2)" }}>منذ ثانيتين</span>
                  </div>
                  <div style={{
                    fontSize: 12, color: "rgba(255,255,255,0.75)", background: "rgba(255,255,255,0.03)",
                    border: "1px solid rgba(255,255,255,0.05)", padding: "8px 12px", borderRadius: "14px 0 14px 14px",
                    display: "inline-block", maxWidth: "90%", lineHeight: 1.6
                  }}>
                    drox! ban @spammer for raiding
                  </div>
                </div>
              </div>
              {/* Message 2 */}
              <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                <div style={{ width: 32, height: 32, borderRadius: "50%", background: "rgba(232,56,13,0.08)", border: "1px solid rgba(232,56,13,0.18)", display: "flex", alignItems: "center", justifyContent: "center", color: ORANGE }} className="flex justify-center items-center">
                  <Bot className="w-4 h-4" />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: "#fff", display: "flex", alignItems: "center", gap: 4 }}>
                      Drox Bot
                      <span style={{ fontSize: 8, background: "rgba(232,56,13,0.15)", color: ORANGE, padding: "1px 4px", borderRadius: 4 }}>وكيل ذكي</span>
                    </span>
                    <span style={{ fontSize: 9, color: "rgba(255,255,255,0.2)" }}>الآن</span>
                  </div>
                  <div style={{
                    fontSize: 12, color: ORANGE, background: "rgba(232,56,13,0.03)",
                    border: "1px solid rgba(232,56,13,0.12)", padding: "10px 14px", borderRadius: "14px 0 14px 14px",
                    display: "inline-block", maxWidth: "90%", lineHeight: 1.6
                  }}>
                    <div style={{ fontWeight: 700, display: "flex", alignItems: "center", gap: 6, marginBottom: 4, color: "#fff" }}>
                      <Check className="w-4 h-4 text-green-500" strokeWidth={3} />
                      تم حظر العضو @spammer بنجاح.
                    </div>
                    <div style={{ fontSize: 10, color: "rgba(255,255,255,0.4)" }}>تم تنظيف 42 رسالة مرسلة وحفظ السجل الفني.</div>
                  </div>
                </div>
              </div>
            </div>
            {/* Input bar */}
            <div style={{ position: "relative", marginTop: 12 }}>
              <div style={{
                width: "100%", background: "#08080A", border: "1px solid rgba(255,255,255,0.05)",
                borderRadius: 10, padding: "8px 12px", fontSize: 12, color: "rgba(255,255,255,0.2)",
                display: "flex", justifyContent: "space-between", alignItems: "center"
              }}>
                <span>اكتب أمراً للوكيل هنا...</span>
                <Send className="w-3.5 h-3.5 text-white/20" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (isProtection) {
    return (
      <div style={containerStyle} className="text-right p-4 select-none" dir="rtl">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: 10, marginBottom: 12 }} className="justify-between items-center flex">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#10b981" }} className="animate-pulse" />
            <span style={{ fontSize: 12, fontWeight: 700, color: "rgba(255,255,255,0.9)" }}>نظام الحماية والدرع النشط</span>
          </div>
          <span style={{ fontSize: 9, fontWeight: 700, color: ORANGE, background: "rgba(232,56,13,0.08)", border: "1px solid rgba(232,56,13,0.18)", padding: "2px 8px", borderRadius: 999 }}>درع الحماية: فعال</span>
        </div>
        {/* Terminal log logs */}
        <div style={{
          flex: 1, background: "#070709", border: "1px solid rgba(255,255,255,0.05)",
          borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", gap: 8,
          fontFamily: "monospace", fontSize: 10, overflow: "hidden"
        }} dir="ltr" className="text-left">
          <div style={{ display: "flex", alignItems: "center", gap: 6, borderBottom: "1px solid rgba(255,255,255,0.04)", paddingBottom: 6, marginBottom: 4, color: "rgba(255,255,255,0.25)" }}>
            <Terminal className="w-3.5 h-3.5" />
            <span>PROTECTION SHIELD SCAN LOGS</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#f87171" }} className="items-center flex">
            <span style={{ color: "rgba(255,255,255,0.15)" }}>[09:21:44]</span>
            <span style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.18)", padding: "1px 4px", borderRadius: 4, fontSize: 8, fontWeight: "bold" }}>BLOCKED</span>
            <span>Suspicious spam account registration attempt blocked</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#fbbf24" }} className="items-center flex">
            <span style={{ color: "rgba(255,255,255,0.15)" }}>[09:21:40]</span>
            <span style={{ background: "rgba(251,191,36,0.08)", border: "1px solid rgba(251,191,36,0.18)", padding: "1px 4px", borderRadius: 4, fontSize: 8, fontWeight: "bold" }}>WARN</span>
            <span>Malicious hyperlink detected in #general and auto-deleted</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#34d399" }} className="items-center flex">
            <span style={{ color: "rgba(255,255,255,0.15)" }}>[09:21:02]</span>
            <span style={{ background: "rgba(52,211,153,0.08)", border: "1px solid rgba(52,211,153,0.18)", padding: "1px 4px", borderRadius: 4, fontSize: 8, fontWeight: "bold" }}>SECURED</span>
            <span>Anti-Raid verification challenge passed by @user</span>
          </div>
        </div>
      </div>
    );
  }

  if (isTickets) {
    return (
      <div style={containerStyle} className="text-right select-none" dir="rtl">
        {/* Ticket Header */}
        <div style={{ padding: 12, background: "#08080A", borderBottom: "1px solid rgba(255,255,255,0.05)", display: "flex", justifyContent: "space-between", alignItems: "center" }} className="justify-between items-center flex">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Ticket className="w-4 h-4" style={{ color: ORANGE }} />
            <span style={{ fontSize: 12, fontWeight: 700, color: "rgba(255,255,255,0.9)" }}>تذكرة دعم #0042</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#eab308" }} />
            <span style={{ fontSize: 10, color: "rgba(255,255,255,0.35)" }}>قيد الانتظار</span>
          </div>
        </div>
        {/* Messages */}
        <div style={{ flex: 1, padding: 14, display: "flex", flexDirection: "column", gap: 12, justifyContent: "center" }}>
          <div>
            <span style={{ fontSize: 9, color: "rgba(255,255,255,0.2)", display: "block", marginBottom: 3 }}>المشرف المساعد (Drox AI)</span>
            <p style={{
              fontSize: 12, background: "rgba(232,56,13,0.03)", border: "1px solid rgba(232,56,13,0.08)",
              color: "rgba(255,255,255,0.8)", padding: "8px 12px", borderRadius: "14px 0 14px 14px",
              display: "inline-block", maxWidth: "85%", lineHeight: 1.5
            }}>
              مرحباً بك! يرجى وصف المشكلة التي تواجهك وسيقوم الدعم الفني بالرد فوراً.
            </p>
          </div>
          <div style={{ textAlign: "left" }} dir="ltr">
            <span style={{ fontSize: 9, color: "rgba(255,255,255,0.2)", display: "block", marginBottom: 3, textAlign: "left" }}>العضو (@user)</span>
            <p style={{
              fontSize: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.05)",
              color: "rgba(255,255,255,0.8)", padding: "8px 12px", borderRadius: "14px 14px 14px 0",
              display: "inline-block", maxWidth: "85%", lineHeight: 1.5, textAlign: "right"
            }} dir="rtl">
              لدي استفسار عن ربط الخادم الخارجي، هل يتوفر خيار الربط المباشر؟
            </p>
          </div>
        </div>
        {/* Buttons footer */}
        <div style={{ padding: 10, background: "#08080A", borderTop: "1px solid rgba(255,255,255,0.05)", display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button style={{
            padding: "5px 12px", borderRadius: 6, fontSize: 10, fontWeight: 700,
            background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.18)",
            color: "#f87171", cursor: "pointer"
          }}>إغلاق التذكرة</button>
          <button style={{
            padding: "5px 12px", borderRadius: 6, fontSize: 10, fontWeight: 700,
            background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)",
            color: "rgba(255,255,255,0.6)", cursor: "pointer"
          }}>حفظ المحادثة</button>
        </div>
      </div>
    );
  }

  if (isLevels) {
    return (
      <div style={containerStyle} className="text-right p-4 select-none" dir="rtl">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: 10, marginBottom: 12 }} className="justify-between items-center flex">
          <span style={{ fontSize: 12, fontWeight: 700, color: "rgba(255,255,255,0.9)" }}>لوحة متصدري السيرفر</span>
          <span style={{ fontSize: 10, color: "rgba(255,255,255,0.3)" }}>محدثة</span>
        </div>
        {/* Leaderboard entries */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8, justifyContent: "center" }}>
          {[
            { rank: 1, name: "عبدالرحمن", lvl: 42, color: "linear-gradient(135deg, #f59e0b, #d97706)", xp: 90 },
            { rank: 2, name: "يوسف", lvl: 38, color: "linear-gradient(135deg, #94a3b8, #475569)", xp: 75 },
            { rank: 3, name: "ريان", lvl: 35, color: "linear-gradient(135deg, #b45309, #78350f)", xp: 55 },
          ].map((u) => (
            <div key={u.rank} style={{
              display: "flex", alignItems: "center", justifyContent: "space-between",
              background: "rgba(255,255,255,0.015)", border: "1px solid rgba(255,255,255,0.04)",
              padding: "8px 12px", borderRadius: 12
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{
                  width: 22, height: 22, borderRadius: "50%", display: "flex", alignItems: "center",
                  justifyContent: "center", fontSize: 10, fontWeight: "bold", background: u.color, color: "#fff"
                }} className="flex items-center justify-center">
                  {u.rank}
                </div>
                <span style={{ fontSize: 12, fontWeight: 700, color: "rgba(255,255,255,0.8)" }}>{u.name}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 60, height: 4, borderRadius: 2, background: "rgba(255,255,255,0.04)", overflow: "hidden" }}>
                  <div style={{ height: "100%", background: ORANGE, width: `${u.xp}%`, borderRadius: 2 }} />
                </div>
                <span style={{ fontSize: 10, color: "rgba(255,255,255,0.35)" }}>مستوى <b style={{ color: ORANGE }}>{u.lvl}</b></span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Fallback
  return (
    <div
      className="w-full rounded-2xl flex flex-col items-center justify-center gap-3 select-none"
      style={{
        aspectRatio: aspect === "auto" ? "1.6/9" : aspect,
        background: "#0D0D0F",
        border: "1px solid rgba(255,255,255,0.07)",
      }}
    >
      <div
        className="w-10 h-10 rounded-full flex items-center justify-center"
        style={{
          background: "rgba(232,56,13,0.1)",
          border: "1px solid rgba(232,56,13,0.18)",
        }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#E8380D" strokeWidth="2">
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <path d="M3 9h18M9 21V9" />
        </svg>
      </div>
      <span style={{ color: "rgba(255,255,255,0.18)", fontSize: 11, fontWeight: 600, letterSpacing: "0.06em" }}>
        {label}
      </span>
    </div>
  );
}

// ─── Features tab data ────────────────────────────────────────────────────────
const FEATURES = [
  {
    id: "agent",
    label: "الوكيل الذكي",
    heading: "بوت يسمع ويُنفّذ.",
    sub: "اكتب طلبك بالعربي أو الإنجليزي — الوكيل يفهم السياق ويُنفّذ الإجراء الإداري مباشرةً داخل السيرفر.",
    preview: <BotPreviewPlaceholder label="Bot Preview — AI Agent" />,
    tag: "AI Agent",
  },
  {
    id: "protection",
    label: "الحماية",
    heading: "حماية تعمل وحدها.",
    sub: "حجب السبام، الروابط المشبوهة، ورفع الرواتب المفاجئ — حماية ذكية تحرس سيرفرك على مدار الساعة.",
    preview: <BotPreviewPlaceholder label="Bot Preview — Protection System" />,
    tag: "Protection",
  },
  {
    id: "tickets",
    label: "التذاكر",
    heading: "دعم منظّم لأعضائك.",
    sub: "تذاكر بضغطة زر، استلام وإغلاق وأرشفة، وحفظ تلقائي لنسخة كل محادثة. دعم احترافي بلا فوضى.",
    preview: <BotPreviewPlaceholder label="Bot Preview — Ticket System" />,
    tag: "Tickets",
  },
  {
    id: "levels",
    label: "المستويات",
    heading: "تفاعل يكافئ أعضاءك.",
    sub: "نقاط خبرة، مستويات، ولوحة متصدرين تشجّع النشاط — مع أدوار تلقائية لكل مستوى يصله العضو.",
    preview: <BotPreviewPlaceholder label="Bot Preview — Levels System" />,
    tag: "Levels",
  },
];

const SYSTEMS_CARDS = [
  {
    badge: "✦ لوحة التحكم الكاملة",
    heading: "نظرة عامة\nتبيع نفسها.",
    desc: "لوحة تحكم كاملة تعرض نشاط السيرفر، سجلات الاستخدام، والإحصائيات في واجهة واحدة نظيفة.",
    bullets: ["نظرة عامة بالأرقام", "إعدادات سريعة", "سجلات مباشرة"],
    previewSrc: "/bot-overview-image.png",
  },
  {
    badge: "✦ درع الحماية المتطور",
    heading: "حماية ذكية\nعلى مدار الساعة.",
    desc: "حجب السبام، حظر الحسابات الوهمية، ومنع الاختراقات والتخريب تلقائياً لتأمين خادمك بالكامل.",
    bullets: ["درع حماية فعال", "سجلات فورية", "حظر تلقائي للتهديدات"],
    previewSrc: "/bot-protection-image.png",
  },
  {
    badge: "✦ الوكيل الذكي",
    heading: "خصائص الوكيل\nتحت يدك.",
    desc: "لوحة متكاملة لتهيئة شخصية الذكاء الاصطناعي، تحديد صلاحياته، وضبط قنوات وأسلوب استجابته.",
    bullets: ["تهيئة شخصية مخصصة", "تحديد القنوات المسموحة", "تحكم بالصلاحيات الكترونياً"],
    previewSrc: "/bot-ai-char-image.png",
  },
];

function SystemsCard({ item, index }: { item: typeof SYSTEMS_CARDS[0]; index: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-8% 0px" as any });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 72 }}
      animate={isInView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1], delay: 0.04 }}
      style={{
        maxWidth: 1200,
        margin: "0 auto 40px",
        padding: "0 24px",
        position: "sticky",
        top: `calc(120px + ${index * 36}px)`,
        zIndex: 10 + index,
        boxShadow: "0 -20px 40px rgba(0, 0, 0, 0.9), 0 20px 40px rgba(0,0,0,0.6)",
      }}
    >
      <div style={{
        borderRadius: 28, overflow: "hidden",
        background: "#0D0D0F",
        border: "1px solid rgba(255,255,255,0.07)",
        display: "grid",
        gridTemplateColumns: index % 2 === 0 ? "1fr 1.4fr" : "1.4fr 1fr",
      }}>
        {/* Text column */}
        <div style={{
          padding: "56px 52px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          order: index % 2 === 0 ? 1 : 2,
          borderLeft: index % 2 === 0 ? "1px solid rgba(255,255,255,0.04)" : "none",
          borderRight: index % 2 !== 0 ? "1px solid rgba(255,255,255,0.04)" : "none",
        }}>
          <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.08em", color: "rgba(255,255,255,0.35)", marginBottom: 20, display: "block" }}>
            {item.badge}
          </span>
          <h3 style={{ fontSize: "clamp(24px, 2.8vw, 40px)", fontWeight: 900, color: "#fff", letterSpacing: "-1.5px", lineHeight: 1.1, marginBottom: 18, whiteSpace: "pre-line" }}>
            {item.heading}
          </h3>
          <p style={{ fontSize: 14, color: "rgba(255,255,255,0.38)", lineHeight: 1.8, marginBottom: 28, maxWidth: 290 }}>
            {item.desc}
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {item.bullets.map((b, bi) => (
              <div key={bi} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ width: 5, height: 5, borderRadius: 9999, background: ORANGE, flexShrink: 0 }} />
                <span style={{ fontSize: 13, fontWeight: 500, color: "rgba(255,255,255,0.55)" }}>{b}</span>
              </div>
            ))}
          </div>
        </div>
        {/* Preview column */}
        <div style={{
          position: "relative",
          minHeight: 340,
          background: "#0A0A0C",
          order: index % 2 === 0 ? 2 : 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "36px",
        }}>
          {item.previewSrc ? (
            <img src={item.previewSrc} alt={item.badge}
              style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top", opacity: 0.9, borderRadius: "16px", border: "1px solid rgba(255,255,255,0.06)" }} />
          ) : (
            <BotPreviewPlaceholder label={item.badge} aspect="auto" />
          )}
        </div>
      </div>
    </motion.div>
  );
}

function SystemsStack() {
  return (
    <section id="systems" style={{ background: "#000", padding: "96px 0 120px" }}>
      {/* Header */}
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 24px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-end", gap: 24, marginBottom: 72 }}>
          <div>
            <div style={{
              display: "inline-flex", alignItems: "center", gap: 8, padding: "4px 12px",
              borderRadius: 9999, fontSize: 12, fontWeight: 600, marginBottom: 18,
              background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.45)"
            }}>
              ✦ معاينة البوت
            </div>
            <h2 style={{ fontSize: "clamp(26px, 4vw, 50px)", fontWeight: 900, color: "#fff", letterSpacing: "-2px", lineHeight: 1.05, margin: 0 }}>
              اضبطه مرة.<br />
              <span style={{ color: "rgba(255,255,255,0.3)" }}>شغّله كما تريد.</span>
            </h2>
          </div>
          <p style={{ color: "rgba(255,255,255,0.32)", maxWidth: 300, fontSize: 15, lineHeight: 1.75 }}>
            Drox مبني حتى تقضي وقتك مع مجتمعك — لا مع الإعدادات.
          </p>
        </div>
      </div>
      {/* Cards */}
      {SYSTEMS_CARDS.map((item, i) => (
        <SystemsCard key={i} item={item} index={i} />
      ))}
    </section>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function LoginPage() {

  const [, navigate] = useLocation();
  const [loading, setLoading] = useState(false);
  const { lang, isAr } = useTranslation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeFeature, setActiveFeature] = useState(0);
  const [tabProgress, setTabProgress] = useState(0);

  // Auto-advance features tabs every 4 seconds with a progress bar
  useEffect(() => {
    setTabProgress(0);
    const DURATION = 4000;
    const TICK = 100;
    let elapsed = 0;
    const interval = setInterval(() => {
      elapsed += TICK;
      const pct = Math.min((elapsed / DURATION) * 100, 100);
      setTabProgress(pct);
      if (elapsed >= DURATION) {
        setActiveFeature(prev => (prev + 1) % FEATURES.length);
        elapsed = 0;
      }
    }, TICK);
    return () => clearInterval(interval);
  }, [activeFeature]);



  useEffect(() => {
    document.body.style.background = "#000";
    return () => { document.body.style.background = ""; };
  }, []);

  // Lenis smooth scroll configuration for a premium unified scroll feel
  useEffect(() => {
    const lenis = new (Lenis as any)({
      duration: 1.1,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: true,
      wheelMultiplier: 1.0,
    });

    let rafId = 0;
    function raf(time: number) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  // ── Force page to start at the top + disable native scroll restoration ────
  // (kept as a defensive measure; the main fix is removing overflow-x-hidden
  // from the root wrapper below, see comment there)
  useEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 30);
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);

  const goToDocs = (section?: string) => navigate(section ? `/docs/${section}` : "/docs");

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

  // ── Parallax: hero section scroll transforms ──────────────────────────────
  const heroRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end end"],
  });

  // Back/mid hills — slow upward drift
  const rawBgY = useTransform(scrollYProgress, [0, 1], [0, -50]);
  const rawHillsY = useTransform(scrollYProgress, [0, 1], [0, -26]);
  const bgY = useSpring(rawBgY, SPRING_SMOOTH);
  const hillsY = useSpring(rawHillsY, SPRING_SMOOTH);

  // ── Fora-style preview scroll animation ─────────────────────────────────────
  // صورة 1 (scroll=0): النص فوق + الداشبورد يبان من الأسفل جزء بسيط منه
  // صورة 2 (scroll ~25%): الداشبورد يطلع بالكامل فوق الأشجار، النص اختفى
  // صورة 3 (scroll ~70%+): الداشبورد ينزل تحت الأشجار بشكل طبيعي
  //
  // Section = 250vh. y unit = pixels relative to natural flex position.
  // Natural flex position: card is at bottom of flex (after text+spacer).
  //   ↑ +y  = card pushed DOWN (more hidden below viewport / into trees)
  //   ↑ -y  = card pushed UP  (rises above trees, more visible)
  const rawPreviewY = useTransform(
    scrollYProgress,
    [0,   0.28,  0.62,  0.88],
    [80,  -380,  -380,  180],   // peek → fully visible + high → hold → sink into trees
  );
  // No fade-in. Opacity stays 1 through most of the animation.
  // Trees (z:10) cover the card naturally at bottom; just a final fade at exit.
  const rawPreviewOpacity = useTransform(scrollYProgress, [0.84, 0.96], [1, 0]);
  const previewY       = useSpring(rawPreviewY,       { stiffness: 22, damping: 30, mass: 2.4 });
  const previewOpacity = useSpring(rawPreviewOpacity, { stiffness: 55, damping: 28, mass: 1.0 });

  // Text: stays fully visible until ~18%, then gradually fades out + drifts up
  const rawTextOpacity = useTransform(scrollYProgress, [0, 0.16, 0.30], [1, 1, 0]);
  const rawTextY       = useTransform(scrollYProgress, [0, 0.30], [0, -40]);
  const textOpacity = useSpring(rawTextOpacity, { stiffness: 75, damping: 24, mass: 0.8 });
  const textY       = useSpring(rawTextY, SPRING_SMOOTH);

  return (
    <div
      dir="rtl"
      style={{
        background: "#000",
        color: "#fff",
        fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
        // IMPORTANT: do NOT use overflow-x: hidden here. Per the CSS spec,
        // setting overflow-x to `hidden`/`scroll` on an ancestor forces the
        // browser to also treat overflow-y as a scrolling container (even if
        // it's not explicitly set), which breaks `position: sticky` for any
        // descendant — like the hero scene below. That mismatch is exactly
        // what produced the giant black gap that only "fixed itself" once
        // you scrolled manually (forcing a sticky recalculation).
        // `overflow-x: clip` gives the same horizontal-scrollbar protection
        // without that side effect.
        overflowX: "clip",
      }}
      className="min-h-screen"
    >



      {/* ── Navbar ── */}
      <header
        className="fixed top-0 left-0 right-0 z-50 transition-all duration-300"
        style={{
          background: scrolled && !mobileMenuOpen ? "rgba(0,0,0,0.18)" : "transparent",
          backdropFilter: scrolled ? "blur(16px)" : "none",
          borderBottom: scrolled ? "1px solid rgba(255,255,255,0.05)" : "none",
        }}
      >
        <nav className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src={flytLogo} className="w-7 h-7" alt="Drox" />
            <span className="font-bold text-lg tracking-tight hidden sm:block text-white">drox</span>
          </div>

          <div className="hidden lg:flex items-center gap-1">
            {[
              { label: "المميزات", href: "#features" },
              { label: "الأنظمة", href: "#systems" },
              { label: "الأسعار", href: "#" },
              { label: "Docs", href: "#" },
            ].map(item => (
              <a key={item.label} href={item.href}
                className="px-4 py-2 rounded-full text-sm font-medium text-white/45 hover:text-white transition-colors duration-200">
                {item.label}
              </a>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            {isAuthenticated() ? (
              <button onClick={() => navigate("/dashboard")}
                className="hidden lg:flex px-5 py-2 rounded-full text-sm font-semibold transition-all hover:opacity-90"
                style={{ background: "#fff", color: "#000" }}>
                لوحة التحكم
              </button>
            ) : (
              <>
                <button onClick={handleLogin}
                  className="hidden lg:flex px-4 py-2 rounded-full text-sm font-medium text-white/50 hover:text-white transition-colors">
                  تسجيل الدخول
                </button>
                <button onClick={handleLogin} disabled={loading}
                  className="hidden lg:flex px-5 py-2 rounded-full text-sm font-semibold transition-all hover:opacity-90 disabled:opacity-50"
                  style={{ background: "#fff", color: "#000" }}>
                  {loading ? "جارٍ..." : "ابدأ مجاناً"}
                </button>
              </>
            )}
            <button onClick={() => setMobileMenuOpen(v => !v)}
              className="lg:hidden w-9 h-9 rounded-full flex items-center justify-center"
              style={{ border: "1.5px solid rgba(255,255,255,0.12)", background: mobileMenuOpen ? "rgba(255,255,255,0.1)" : "transparent", color: "#fff" }}>
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </nav>
      </header>

      {/* ── Mobile Menu ── */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
            className="fixed inset-0 z-40 flex flex-col overflow-y-auto"
            style={{ background: "#000", paddingTop: 56 }}
          >
            <FullScreenMenu
              isAr={isAr} onLogin={handleLogin} loading={loading}
              authenticated={isAuthenticated()}
              onDashboard={() => { setMobileMenuOpen(false); navigate("/dashboard"); }}
              onClose={() => setMobileMenuOpen(false)}
              onDocsPage={() => { setMobileMenuOpen(false); goToDocs(); }}
              onDocsAgent={() => { setMobileMenuOpen(false); goToDocs("agent-overview"); }}
              onDocsPro={() => { setMobileMenuOpen(false); goToDocs("plans"); }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ══════════════════════════════════════════════════════════════════
          ── HERO — 250vh + 100vh sticky inner scene ──
      ══════════════════════════════════════════════════════════════════ */}
      <section
        ref={heroRef}
        className="relative"
        style={{ minHeight: "250vh", background: "#000" }}
      >
        {/* Sticky 100vh scene — always fills viewport */}
        <div className="sticky top-0 overflow-hidden" style={{ height: "100vh" }}>

          {/* Sky gradient */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ background: "linear-gradient(180deg, #1a0d08 0%, #2e1a10 28%, #3d2516 52%, #1e0e07 75%, #000 100%)" }}
          />

          {/* Back hills — slow drift */}
          <motion.div
            style={{ y: bgY, willChange: "transform" }}
            className="absolute inset-x-0 bottom-0 pointer-events-none"
          >
            <img
              src="/asst/image copy 2.png" alt=""
              className="w-full object-cover object-top select-none"
              draggable={false}
              style={{ opacity: 0.5, transform: "scale(1.08)", transformOrigin: "bottom center" }}
            />
          </motion.div>

          {/* Middle hills */}
          <motion.div
            style={{ y: hillsY, willChange: "transform" }}
            className="absolute inset-x-0 bottom-0 pointer-events-none"
          >
            <img
              src="/asst/image.png" alt=""
              className="w-full object-cover object-top select-none"
              draggable={false}
              style={{ opacity: 0.88 }}
            />
          </motion.div>

          {/* ── Foreground stack: hero text pinned near the top, then a small
              spacer, then the preview which is visible (mostly) right away —
              matching the Fora reference layout. ── */}
          <div className="absolute inset-0 flex flex-col items-center px-6 pointer-events-none">

            {/* Hero text — sits right under the navbar, fades + drifts up as you scroll */}
            <motion.div
              style={{ opacity: textOpacity, y: textY, willChange: "opacity, transform", zIndex: 20 }}
              className="flex flex-col items-center text-center w-full pointer-events-auto"
              initial={false}
            >
              <div style={{ paddingTop: "clamp(76px, 10vh, 104px)" }}>
                {/* Badge */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
                  className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold mb-5"
                  style={{ background: "rgba(232,56,13,0.08)", border: "1px solid rgba(232,56,13,0.22)", color: "#E8380D" }}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E8380D] animate-ping" />
                  ✦ وكيل ذكاء اصطناعي لـ Discord
                </motion.div>

                {/* H1 */}
                <motion.h1
                  initial={{ opacity: 0, y: 22 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.75, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
                  className="font-black text-white"
                  style={{ fontSize: "clamp(42px, 6.8vw, 90px)", letterSpacing: "-3px", lineHeight: 1.03 }}
                >
                  أدِر سيرفرك بالكامل
                  <br />
                  <span style={{ color: ORANGE }}>بكلمة واحدة.</span>
                </motion.h1>

                {/* Subtitle */}
                <motion.p
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="leading-relaxed mt-3 mb-6 mx-auto"
                  style={{ fontSize: "clamp(14px, 1.5vw, 18px)", color: "rgba(255,255,255,0.4)", maxWidth: 460 }}
                >
                  وكيل ذكاء اصطناعي يعيش داخل سيرفرك — ينفّذ أوامرك بالكلام
                  مع حماية وتذاكر ومستويات في بوت واحد.
                </motion.p>

                {/* Single CTA button */}
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.65, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
                >
                  {isAuthenticated() ? (
                    <button onClick={() => navigate("/dashboard")}
                      className="px-10 py-3.5 rounded-full font-semibold transition-all hover:opacity-90 active:scale-[0.98]"
                      style={{ background: "#fff", color: "#000", fontSize: 15 }}>
                      لوحة التحكم
                    </button>
                  ) : (
                    <button onClick={handleLogin} disabled={loading}
                      className="px-10 py-3.5 rounded-full font-semibold transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-40"
                      style={{ background: "#fff", color: "#000", fontSize: 15 }}>
                      {loading ? "جارٍ..." : "ابدأ مجاناً"}
                    </button>
                  )}
                </motion.div>
              </div>
            </motion.div>

            {/* Small spacer — just enough to separate text from the preview
                below it, without pushing the image far down the page. */}
            <div style={{ flex: "1 1 auto", minHeight: 8 }} />

            {/* Dashboard preview — z:5, peeks from below on page load.
                y is driven by scroll (rawPreviewY). No mount opacity animation
                — the card must be visible from the very first frame so the
                "peeking" effect is immediately obvious. */}
            <motion.div
              style={{ y: previewY, opacity: previewOpacity, willChange: "transform, opacity", zIndex: 5 }}
              className="w-full"
            >
              <HeroMockup />
            </motion.div>
          </div>

          {/* Front forest — z:10, always in front of preview */}
          <div className="absolute inset-x-0 bottom-0 pointer-events-none" style={{ zIndex: 10 }}>
            <img src="/asst/image copy.png" alt=""
              className="w-full object-cover object-top select-none" draggable={false} />
          </div>

          {/* Bottom fade to black */}
          <div className="absolute inset-x-0 bottom-0 h-28 pointer-events-none"
            style={{ zIndex: 11, background: "linear-gradient(to bottom, transparent, #000)" }} />

        </div>{/* end sticky scene */}
      </section>


      {/* ── Guild Ticker ── */}
      <Reveal
        className="py-10 overflow-hidden"
        style={{ background: "#000", borderTop: "1px solid rgba(255,255,255,0.05)", borderBottom: "1px solid rgba(255,255,255,0.05)" }}
        margin="-5% 0px"
      >
        <p className="text-[10px] font-semibold uppercase tracking-widest text-center mb-6" style={{ color: "rgba(255,255,255,0.2)" }}>
          سيرفرات تستخدم DROX
        </p>
        <GuildTicker />
      </Reveal>


      {/* ── Main content sections starting after Guild Ticker, wrapped to limit grid lines ── */}
      <div className="relative">
        {/* Left and Right absolute vertical lines running only in the black sections (1200px width) */}
        <div style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: "50%",
          transform: "translateX(-600px)",
          width: "1px",
          background: "linear-gradient(to bottom, rgba(255,255,255,0), rgba(255,255,255,0.06) 50px, rgba(255,255,255,0.06) calc(100% - 100px), rgba(255,255,255,0))",
          pointerEvents: "none",
          zIndex: 40,
        }} className="hidden lg:block" />

        <div style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: "50%",
          transform: "translateX(600px)",
          width: "1px",
          background: "linear-gradient(to bottom, rgba(255,255,255,0), rgba(255,255,255,0.06) 50px, rgba(255,255,255,0.06) calc(100% - 100px), rgba(255,255,255,0))",
          pointerEvents: "none",
          zIndex: 40,
        }} className="hidden lg:block" />

      {/* ══════════════════════════════════════════════════════════════════
          ── INTRO — scroll-brightness reveal ──
      ══════════════════════════════════════════════════════════════════ */}
      <section className="px-6" style={{ background: "#000", paddingTop: 130, paddingBottom: 130 }}>
        <div style={{ maxWidth: 640, margin: "0 auto" }}>
          <FadeUp>
            <div
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold mb-12"
              style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.45)" }}
            >
              ● مقدمة
            </div>
          </FadeUp>
          <IntroPara text="Drox بوت Discord مبني للمجتمعات التي تحتاج بوتاً ذكياً. وكيل ذكاء اصطناعي، حماية، تذاكر، مستويات وموسيقى — كل شيء في مكان واحد." />
          <IntroPara text="الوكيل يفهمك. تكتب طلبك بالكلام العادي — عربي أو إنجليزي — وينفّذه فوراً داخل السيرفر. بدون أوامر معقدة، بدون إعدادات، بدون حفظ." />
          <IntroPara text="وكل الأنظمة الأخرى تعمل في الخلفية — تحمي سيرفرك، تنظّم دعم أعضائك، تكافئ الأكثر نشاطاً. أنت تدير، والبوت يُنفّذ." last />
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          ── CORE FEATURES — auto-advance tabs + centered ──
      ══════════════════════════════════════════════════════════════════ */}
      <section id="features" style={{ background: "#000", padding: "96px 0" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 24px" }}>

          {/* Header — Two columns layout (RTL) */}
          <FadeUp>
            <div className="flex flex-col md:flex-row gap-8 justify-between items-stretch mb-14" style={{ textAlign: "right" }}>
              <div style={{ flex: "1 1 50%" }}>
                <div style={{
                  display: "inline-flex", alignItems: "center", gap: 8, padding: "4px 14px",
                  borderRadius: 9999, fontSize: 12, fontWeight: 600, marginBottom: 20,
                  background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.5)"
                }}>
                  ✦ الميزات الأساسية
                </div>
                <h2 style={{ fontSize: "clamp(26px, 3.8vw, 44px)", fontWeight: 900, color: "#fff", letterSpacing: "-1.8px", lineHeight: 1.1, margin: 0 }}>
                  بوت واحد يدير<br />
                  <span style={{ color: "rgba(255,255,255,0.3)" }}>سيرفرك بالكامل.</span>
                </h2>
              </div>
              <div style={{ flex: "1 1 50%", display: "flex", alignItems: "flex-end", paddingBottom: 10 }}>
                <p style={{ fontSize: 15, color: "rgba(255,255,255,0.35)", lineHeight: 1.8, maxWidth: 440, margin: 0 }}>
                  Drox يجمع لك الوكيل الذكي، ونظام الحماية، ولوحات تذاكر الدعم، وتفاعل الأعضاء في مكان واحد لتتوقف عن التنقل وتدير مجتمعك باحترافية وسلاسة.
                </p>
              </div>
            </div>
          </FadeUp>

          {/* Tab bar — centered, with orange progress bar on active */}
          <FadeUp delay={0.08}>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 32 }}>
              <div style={{
                display: "inline-flex",
                background: "rgba(255,255,255,0.04)",
                backdropFilter: "blur(24px)", WebkitBackdropFilter: "blur(24px)",
                border: "1px solid rgba(255,255,255,0.09)",
                borderRadius: 9999, padding: 5, gap: 3,
              }}>
                {FEATURES.map((f, i) => (
                  <button
                    key={f.id}
                    onClick={() => { setActiveFeature(i); setTabProgress(0); }}
                    style={{
                      position: "relative", padding: "9px 24px", borderRadius: 9999,
                      background: "none", border: "none",
                      color: activeFeature === i ? "#fff" : "rgba(255,255,255,0.4)",
                      fontWeight: activeFeature === i ? 600 : 400,
                      fontSize: 14, cursor: "pointer", transition: "color 0.25s",
                      letterSpacing: "-0.2px", overflow: "hidden",
                    }}
                  >
                    {activeFeature === i && (
                      <motion.span layoutId="glassTabPill" style={{
                        position: "absolute", inset: 0, borderRadius: 9999,
                        background: "rgba(255,255,255,0.09)",
                        backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)",
                        border: "1px solid rgba(255,255,255,0.14)",
                      }} transition={{ type: "spring", stiffness: 380, damping: 32 }} />
                    )}
                    {/* Auto-progress bar */}
                    {activeFeature === i && (
                      <span style={{
                        position: "absolute", bottom: 0, left: 0, height: 2,
                        background: ORANGE, borderRadius: 9999, zIndex: 2,
                        width: `${tabProgress}%`, transition: "width 0.1s linear",
                      }} />
                    )}
                    <span style={{ position: "relative", zIndex: 1 }}>{f.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </FadeUp>

          {/* Feature Preview Card - Single Huge Square Container */}
          <FadeUp delay={0.14}>
            <div style={{
              background: "#0C0C10",
              border: "1px solid rgba(255,255,255,0.07)",
              borderRadius: 28,
              overflow: "hidden",
              padding: "36px",
              width: "100%",
              height: 480,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              position: "relative"
            }}>
              <AnimatePresence mode="wait">
                <motion.div key={activeFeature}
                  initial={{ opacity: 0, scale: 0.97, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97, y: -10 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}
                >
                  {FEATURES[activeFeature].preview}
                </motion.div>
              </AnimatePresence>
            </div>
          </FadeUp>

          {/* Slider Footer controls and details */}
          <div className="flex items-center justify-between mt-8 select-none gap-4" style={{ direction: "rtl" }}>
            {/* Right Arrow Button (Previous Tab) */}
            <button
              onClick={() => {
                setActiveFeature(prev => (prev === 0 ? FEATURES.length - 1 : prev - 1));
                setTabProgress(0);
              }}
              className="w-11 h-11 rounded-full border border-white/8 hover:border-white/20 flex items-center justify-center text-white/50 hover:text-white transition-all cursor-pointer flex-shrink-0"
              style={{ background: "rgba(255,255,255,0.02)" }}
            >
              <ArrowRight className="w-4 h-4" />
            </button>

            {/* Active Feature text in center - unified and spacious */}
            <div style={{ textAlign: "center", padding: "0 20px", flex: 1, maxWidth: 620, margin: "0 auto" }}>
              <p style={{ fontSize: 11, fontWeight: 700, color: ORANGE, letterSpacing: "0.05em", textTransform: "uppercase", margin: "0 0 4px" }}>
                ✦ {FEATURES[activeFeature].tag}
              </p>
              <p style={{ fontSize: 14, fontWeight: 600, color: "#fff", lineHeight: 1.6, margin: 0 }}>
                {FEATURES[activeFeature].heading} — <span style={{ color: "rgba(255,255,255,0.4)", fontWeight: 400 }}>{FEATURES[activeFeature].sub}</span>
              </p>
            </div>

            {/* Left Arrow Button (Next Tab) */}
            <button
              onClick={() => {
                setActiveFeature(prev => (prev === FEATURES.length - 1 ? 0 : prev + 1));
                setTabProgress(0);
              }}
              className="w-11 h-11 rounded-full border border-white/8 hover:border-white/20 flex items-center justify-center text-white/50 hover:text-white transition-all cursor-pointer flex-shrink-0"
              style={{ background: "rgba(255,255,255,0.02)" }}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>

        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          ── SYSTEMS — Fora-style scroll-card-stack ──
      ══════════════════════════════════════════════════════════════════ */}
      <SystemsStack />


      {/* ══════════════════════════════════════════════════════════════════
          ── BENTO — what you get ──
      ══════════════════════════════════════════════════════════════════ */}
      {/* ══════════════════════════════════════════════════════════════════
          ── PRICING — clear plans that scale ──
      ══════════════════════════════════════════════════════════════════ */}
      <Reveal id="pricing" className="py-24 px-6 relative" style={{ background: "#000" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 24px" }}>
          {/* Header */}
          <FadeUp>
            <div style={{ textAlign: "center", marginBottom: 56 }}>
              <div style={{
                display: "inline-flex", alignItems: "center", gap: 8, padding: "4px 14px",
                borderRadius: 9999, fontSize: 12, fontWeight: 600, marginBottom: 20,
                background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.5)"
              }}>
                ✦ خطط الأسعار
              </div>
              <h2 style={{ fontSize: "clamp(30px, 4.5vw, 54px)", fontWeight: 900, color: "#fff", letterSpacing: "-2px", lineHeight: 1.05, margin: 0 }}>
                خطط تسعير واضحة<br />
                <span style={{ color: "rgba(255,255,255,0.3)" }}>تناسب نمو سيرفرك.</span>
              </h2>
            </div>
          </FadeUp>

          {/* Pricing cards grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch max-w-5xl mx-auto">
            {/* Card 1: Free */}
            <div style={{
              background: "#0C0C0E",
              border: "1px solid rgba(255,255,255,0.06)",
              borderRadius: 24,
              padding: "40px 32px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }} className="transition-all hover:border-white/10">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-white/40 block mb-4">مجاني / Starter</span>
                <div className="flex items-baseline gap-1.5 mb-2">
                  <span className="text-4xl font-extrabold text-white">$0</span>
                  <span className="text-xs text-white/40">/ شهرياً</span>
                </div>
                <p className="text-xs text-white/35 mb-8 leading-relaxed">كل ما تحتاجه لتجربة البوت وإدارة خادمك الأساسي.</p>
                
                <div className="h-px bg-white/5 mb-8" />
                
                <ul className="space-y-4 mb-8">
                  {["استجابة ذكاء اصطناعي أساسية", "سيرفر واحد كحد أقصى", "لوحة تذاكر دعم واحدة"].map((f, fi) => (
                    <li key={fi} className="flex items-center gap-3 text-xs text-white/60">
                      <Check className="w-3.5 h-3.5 text-green-500 flex-shrink-0" strokeWidth={3} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                onClick={isAuthenticated() ? () => navigate("/dashboard") : handleLogin}
                style={{
                  width: "100%", padding: "12px 24px", borderRadius: 9999,
                  background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)",
                  color: "rgba(255,255,255,0.8)", fontSize: 13, fontWeight: 600, cursor: "pointer", transition: "all 0.2s"
                }}
                onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.08)")}
                onMouseLeave={e => (e.currentTarget.style.background = "rgba(255,255,255,0.04)")}
              >
                {isAuthenticated() ? "الخطة الحالية" : "ابدأ الآن مجاناً"}
              </button>
            </div>

            {/* Card 2: Pro (Monthly) */}
            <div style={{
              background: "#0E0E12",
              border: "1px solid rgba(232,56,13,0.3)",
              borderRadius: 24,
              padding: "48px 32px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              position: "relative",
              transform: "scale(1.02)",
              boxShadow: "0 10px 30px rgba(232,56,13,0.05)",
            }} className="z-10">
              <div style={{
                position: "absolute", top: 16, left: 24,
                background: "rgba(232,56,13,0.15)", border: "1px solid rgba(232,56,13,0.25)",
                color: ORANGE, fontSize: 10, fontWeight: 700, padding: "3px 10px", borderRadius: 999
              }}>
                الأكثر شعبية
              </div>

              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-white/50 block mb-4">شهري / Pro</span>
                <div className="flex items-baseline gap-1.5 mb-2">
                  <span className="text-4xl font-extrabold text-white">$7.00</span>
                  <span className="text-xs text-white/40">/ شهرياً</span>
                  <span className="text-xs text-white/30 line-through mr-1">$10.00</span>
                </div>
                <p className="text-xs text-white/40 mb-8 leading-relaxed">مثالية للسيرفرات النشطة والمجتمعات الباحثة عن احترافية كاملة.</p>
                
                <div className="h-px bg-white/5 mb-8" />
                
                <ul className="space-y-4 mb-8">
                  {["جميع وحدات الذكاء الاصطناعي PRO", "دعم فني ذو أولوية فائقة", "عدد 3 لوحات تذاكر دعم", "إزالة العلامة التجارية المخصصة"].map((f, fi) => (
                    <li key={fi} className="flex items-center gap-3 text-xs text-white/70">
                      <Check className="w-3.5 h-3.5 text-green-500 flex-shrink-0" strokeWidth={3} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                onClick={isAuthenticated() ? () => navigate("/dashboard") : handleLogin}
                style={{
                  width: "100%", padding: "12px 24px", borderRadius: 9999,
                  background: "#fff", border: "none",
                  color: "#000", fontSize: 13, fontWeight: 700, cursor: "pointer", transition: "all 0.2s"
                }}
                onMouseEnter={e => (e.currentTarget.style.opacity = "0.9")}
                onMouseLeave={e => (e.currentTarget.style.opacity = "1")}
              >
                اشترك الآن
              </button>
            </div>

            {/* Card 3: Yearly */}
            <div style={{
              background: "#0C0C0E",
              border: "1px solid rgba(255,255,255,0.06)",
              borderRadius: 24,
              padding: "40px 32px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }} className="transition-all hover:border-white/10">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-white/40 block mb-4">سنوي / Premium</span>
                <div className="flex items-baseline gap-1.5 mb-2">
                  <span className="text-4xl font-extrabold text-white">$70.00</span>
                  <span className="text-xs text-white/40">/ سنوياً</span>
                </div>
                <p className="text-xs text-white/35 mb-8 leading-relaxed">للمجتمعات الكبرى التي تبحث عن أقصى درجات الثبات والوصول الدائم.</p>
                
                <div className="h-px bg-white/5 mb-8" />
                
                <ul className="space-y-4 mb-8">
                  {["كل ما تشمله الخطة الشهرية PRO", "حفظ كامل لسجل الرسائل دائم", "وصول مبكر للميزات الحصرية"].map((f, fi) => (
                    <li key={fi} className="flex items-center gap-3 text-xs text-white/60">
                      <Check className="w-3.5 h-3.5 text-green-500 flex-shrink-0" strokeWidth={3} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                onClick={isAuthenticated() ? () => navigate("/dashboard") : handleLogin}
                style={{
                  width: "100%", padding: "12px 24px", borderRadius: 9999,
                  background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)",
                  color: "rgba(255,255,255,0.8)", fontSize: 13, fontWeight: 600, cursor: "pointer", transition: "all 0.2s"
                }}
                onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.08)")}
                onMouseLeave={e => (e.currentTarget.style.background = "rgba(255,255,255,0.04)")}
              >
                اشترك الآن
              </button>
            </div>
          </div>
        </div>
      </Reveal>

      {/* ══════════════════════════════════════════════════════════════════
          ── CTA ──
      ══════════════════════════════════════════════════════════════════ */}
      <Reveal
        className="relative py-36 px-5 text-center overflow-hidden"
        style={{ background: "#000" }}
      >
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: "radial-gradient(ellipse 55% 45% at 50% 100%, rgba(232,56,13,0.06) 0%, transparent 70%)" }} />

        <FadeUp>
          <p className="text-xs font-semibold uppercase tracking-widest mb-5" style={{ color: "rgba(255,255,255,0.28)" }}>ابدأ الآن</p>
          <h2 className="font-black text-white mb-5" style={{ fontSize: "clamp(34px, 7vw, 72px)", letterSpacing: "-2.5px", lineHeight: 1.04 }}>
            سيرفرك يستحق
            <br /><span style={{ color: "rgba(255,255,255,0.3)" }}>وكيلاً ذكياً.</span>
          </h2>
          <p className="text-base mb-12 max-w-sm mx-auto" style={{ color: "rgba(255,255,255,0.32)" }}>
            أضف Drox لسيرفرك وابدأ مجاناً — وكيل ذكي وحماية وتذاكر ومستويات في بوت واحد.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            {isAuthenticated() ? (
              <motion.button onClick={() => navigate("/dashboard")}
                className="px-9 py-3.5 rounded-full font-semibold text-sm"
                style={{ background: "#fff", color: "#000" }}
                whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                الذهاب إلى لوحة التحكم
              </motion.button>
            ) : (
              <motion.button onClick={handleLogin} disabled={loading}
                className="px-9 py-3.5 rounded-full font-semibold text-sm disabled:opacity-40"
                style={{ background: "#fff", color: "#000" }}
                whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                {loading ? "جارٍ التحميل..." : "ابدأ مجاناً بـ Discord"}
              </motion.button>
            )}
            <motion.button
              onClick={() => window.open("https://discord.com/oauth2/authorize?client_id=1317358560669208607&permissions=8&integration_type=0&scope=bot", "_blank")}
              className="px-7 py-3.5 rounded-full font-semibold text-sm"
              style={{ background: "#111", color: "rgba(255,255,255,0.6)", border: "1px solid rgba(255,255,255,0.1)" }}
              whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
              أضف البوت للسيرفر
            </motion.button>
          </div>
        </FadeUp>
      </Reveal>

      {/* ══════════════════════════════════════════════════════════════════
          ── FOOTER ──
      ══════════════════════════════════════════════════════════════════ */}
      {/* ── FOOTER ── */}
      <Reveal margin="-5% 0px">
        <footer className="relative pt-24 pb-12 px-6" style={{ background: "#000" }}>
          {/* Hairline top border with a subtle brand-color glow at center */}
          <div className="absolute top-0 left-0 right-0 h-px" style={{
            background: "rgba(255,255,255,0.06)",
          }} />

          <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 24px" }}>
            {/* Brand + link columns */}
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-16 mb-16">
              {/* Left column: Logo */}
              <FadeUp className="flex-shrink-0" distance={16}>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "#fff" }}>
                    <img src={flytLogo} className="w-6 h-6" alt="Drox" />
                  </div>
                  <p className="font-extrabold text-2xl tracking-tight text-white">drox</p>
                </div>
              </FadeUp>

              {/* Right columns: Multi-column links */}
              <StaggerGrid className="grid grid-cols-2 sm:grid-cols-3 gap-x-12 gap-y-10 text-sm flex-1 lg:max-w-2xl lg:justify-end" style={{ direction: "ltr" }}>
                {[
                  {
                    heading: "Product",
                    links: [
                      { label: "About", href: "#" },
                      { label: "Pricing", href: "#pricing" },
                      { label: "Blog", href: "#" },
                      { label: "Contact", href: "#" },
                      { label: "Changelog", href: "#" }
                    ]
                  },
                  {
                    heading: "Legal",
                    links: [
                      { label: "Terms of use", href: "#" },
                      { label: "Privacy policy", href: "#" },
                      { label: "Cookie Policy", href: "#" }
                    ]
                  },
                  {
                    heading: "Compare",
                    links: [
                      { label: "Skool", href: "#" },
                      { label: "Circle", href: "#" },
                      { label: "Mighty Networks", href: "#" }
                    ]
                  }
                ].map(col => (
                  <motion.div key={col.heading} variants={staggerChild} className="flex flex-col gap-3 text-left">
                    <p className="font-bold text-xs uppercase tracking-widest mb-1 text-white/50">{col.heading}</p>
                    {col.links.map(l => (
                      <a key={l.label} href={l.href}
                        className="text-[13px] text-white/40 hover:text-white transition-colors duration-200"
                      >
                        {l.label}
                      </a>
                    ))}
                  </motion.div>
                ))}
              </StaggerGrid>
            </div>

            {/* Bottom bar */}
            <div className="pt-8 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs select-none"
              style={{ borderTop: "1px solid rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.25)" }}>
              <p>صُنع لمجتمعات Discord العربية 🛡️</p>
              <p>.Drox AI 2026. All rights reserved ©</p>
            </div>
          </div>
        </footer>
      </Reveal>
      </div> {/* end main sections relative wrapper */}
    </div>
  );
}

// ── Kept for potential reuse ──────────────────────────────────────────────────
export function DiscordMockup({ isAr }: { isAr: boolean }) { return null; }