import { useState, useEffect } from "react";
import { Link, useParams } from "wouter";
import { Plus, ChevronRight, ChevronLeft } from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
function DeadComputerSVG({ isDark }: { isDark: boolean }) {
  const screenBg = isDark ? "#1a1a2e" : "#dde8ff";
  const bodyColor = isDark ? "#2a2a3e" : "#c8d8f0";
  const borderColor = isDark ? "#4a4a6a" : "#8aaad0";
  const eyeColor = isDark ? "#ff6b6b" : "#e05555";
  const faceColor = isDark ? "#ff9f9f" : "#e07070";
  const standColor = isDark ? "#1e1e30" : "#b0c4de";
  const glowColor = isDark ? "rgba(255,107,107,0.18)" : "rgba(224,85,85,0.12)";
  return (
    <svg
      viewBox="0 0 220 200"
      width="180"
      height="160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ filter: `drop-shadow(0 8px 32px ${glowColor})` }}
    >
      {" "}
      {/* Monitor body */}{" "}
      <rect
        x="20"
        y="10"
        width="180"
        height="130"
        rx="14"
        fill={bodyColor}
        stroke={borderColor}
        strokeWidth="2.5"
      />{" "}
      {/* Screen */}{" "}
      <rect x="34" y="24" width="152" height="102" rx="8" fill={screenBg} />{" "}
      {/* Screen glare */}{" "}
      <rect
        x="38"
        y="28"
        width="40"
        height="6"
        rx="3"
        fill="white"
        opacity="0.07"
      />{" "}
      {/* X eyes */} {/* Left eye X */}{" "}
      <line
        x1="72"
        y1="55"
        x2="86"
        y2="69"
        stroke={eyeColor}
        strokeWidth="5"
        strokeLinecap="round"
      />{" "}
      <line
        x1="86"
        y1="55"
        x2="72"
        y2="69"
        stroke={eyeColor}
        strokeWidth="5"
        strokeLinecap="round"
      />{" "}
      {/* Right eye X */}{" "}
      <line
        x1="134"
        y1="55"
        x2="148"
        y2="69"
        stroke={eyeColor}
        strokeWidth="5"
        strokeLinecap="round"
      />{" "}
      <line
        x1="148"
        y1="55"
        x2="134"
        y2="69"
        stroke={eyeColor}
        strokeWidth="5"
        strokeLinecap="round"
      />{" "}
      {/* Sad mouth */}{" "}
      <path
        d="M82 96 Q110 84 138 96"
        stroke={faceColor}
        strokeWidth="4.5"
        strokeLinecap="round"
        fill="none"
      />{" "}
      {/* Error code on screen */}{" "}
      <rect
        x="44"
        y="108"
        width="46"
        height="10"
        rx="3"
        fill={eyeColor}
        opacity="0.18"
      />{" "}
      <rect
        x="96"
        y="108"
        width="30"
        height="10"
        rx="3"
        fill={eyeColor}
        opacity="0.12"
      />{" "}
      <rect
        x="132"
        y="108"
        width="46"
        height="10"
        rx="3"
        fill={eyeColor}
        opacity="0.08"
      />{" "}
      {/* Monitor stand neck */}{" "}
      <rect x="98" y="140" width="24" height="18" rx="4" fill={standColor} />{" "}
      {/* Monitor base */}{" "}
      <rect
        x="72"
        y="156"
        width="76"
        height="14"
        rx="7"
        fill={standColor}
        stroke={borderColor}
        strokeWidth="1.5"
      />{" "}
      {/* Power button */}{" "}
      <circle cx="110" cy="18" r="3" fill={isDark ? "#3a3a5a" : "#a0b8d0"} />{" "}
      {/* Small sparks / crash indicators */}{" "}
      <text x="155" y="36" fontSize="14" fill={eyeColor} opacity="0.7">
        !
      </text>{" "}
      <text x="40" y="52" fontSize="11" fill={eyeColor} opacity="0.5">
        ✕
      </text>{" "}
      {/* Keyboard */}{" "}
      <rect
        x="55"
        y="176"
        width="110"
        height="20"
        rx="5"
        fill={standColor}
        stroke={borderColor}
        strokeWidth="1.2"
        opacity="0.7"
      />{" "}
      <rect
        x="63"
        y="180"
        width="12"
        height="6"
        rx="2"
        fill={isDark ? "#3a3a5a" : "#a0b8d0"}
        opacity="0.8"
      />{" "}
      <rect
        x="79"
        y="180"
        width="12"
        height="6"
        rx="2"
        fill={isDark ? "#3a3a5a" : "#a0b8d0"}
        opacity="0.8"
      />{" "}
      <rect
        x="95"
        y="180"
        width="12"
        height="6"
        rx="2"
        fill={isDark ? "#3a3a5a" : "#a0b8d0"}
        opacity="0.8"
      />{" "}
      <rect
        x="111"
        y="180"
        width="12"
        height="6"
        rx="2"
        fill={isDark ? "#3a3a5a" : "#a0b8d0"}
        opacity="0.8"
      />{" "}
      <rect
        x="127"
        y="180"
        width="12"
        height="6"
        rx="2"
        fill={isDark ? "#3a3a5a" : "#a0b8d0"}
        opacity="0.8"
      />{" "}
      <rect
        x="143"
        y="180"
        width="12"
        height="6"
        rx="2"
        fill={isDark ? "#3a3a5a" : "#a0b8d0"}
        opacity="0.8"
      />{" "}
    </svg>
  );
}
export default function NotFound() {
  const { guildId } = useParams<{ guildId?: string }>();
  const { isDark, colors } = useAppTheme();
  const [lang, setLang] = useState(
    () => localStorage.getItem("ui-lang") || "en",
  );
  const isAr = lang === "ar";
  useEffect(() => {
    const handle = (e: CustomEvent) => setLang(e.detail || "en");
    window.addEventListener("lang-change", handle as EventListener);
    return () =>
      window.removeEventListener("lang-change", handle as EventListener);
  }, []);
  const Arrow = isAr ? ChevronLeft : ChevronRight;
  const handleAddBot = () => {
    if (guildId) {
      const clientId = import.meta.env.VITE_DISCORD_CLIENT_ID || "1268503538523181101";
      const redirectUri = encodeURIComponent(
        window.location.origin + "/api/auth/discord/callback",
      );
      const permissions = "8";
      window.open(
        `https://discord.com/api/oauth2/authorize?client_id=${clientId}&permissions=${permissions}&scope=bot%20applications.commands&guild_id=${guildId}&disable_guild_select=true&redirect_uri=${redirectUri}&response_type=code`,
        "_blank",
      );
    }
  };
  return (
    <div
      dir={isAr ? "rtl" : "ltr"}
      style={{
        minHeight: "100vh",
        width: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: colors.bg,
        color: colors.text,
        fontFamily: "inherit",
        transition: "background 0.25s, color 0.25s",
      }}
    >
      {" "}
      <div
        style={{
          maxWidth: 520,
          width: "100%",
          padding: "0 24px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          gap: 0,
        }}
      >
        {" "}
        {/* Icon */}{" "}
        <div style={{ marginBottom: 28 }}>
          {" "}
          <DeadComputerSVG isDark={isDark} />{" "}
        </div>{" "}
        {/* 404 / title */}{" "}
        <div
          style={{
            fontSize: 13,
            fontWeight: 600,
            letterSpacing: "0.12em",
            color: isDark ? "rgba(255,255,255,0.28)" : "rgba(0,0,0,0.28)",
            textTransform: "uppercase",
            marginBottom: 12,
          }}
        >
          {" "}
          {guildId
            ? isAr
              ? "403 — ممنوع الوصول"
              : "403 — Access Denied"
            : isAr
              ? "404 — غير موجود"
              : "404 — Not Found"}{" "}
        </div>{" "}
        <h1
          style={{
            fontSize: "clamp(28px, 6vw, 48px)",
            fontWeight: 800,
            letterSpacing: "-0.02em",
            lineHeight: 1.15,
            color: colors.text,
            margin: "0 0 14px",
          }}
        >
          {" "}
          {guildId
            ? isAr
              ? "البوت غير موجود"
              : "Bot Not Found"
            : isAr
              ? "الصفحة اختفت"
              : "Page Not Found"}{" "}
        </h1>{" "}
        <p
          style={{
            fontSize: 16,
            color: colors.sub,
            lineHeight: 1.7,
            maxWidth: 380,
            margin: "0 0 36px",
          }}
        >
          {" "}
          {guildId
            ? isAr
              ? "البوت يحتاج إلى إضافته لهذا السيرفر للوصول إلى هذه الصفحة."
              : "The bot needs to be added to this server to access this page."
            : isAr
              ? "الصفحة التي تبحث عنها غير موجودة أو تم نقلها."
              : "The page you're looking for doesn't exist or was moved."}{" "}
        </p>{" "}
        {/* Buttons */}{" "}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 12,
            alignItems: "center",
            width: "100%",
          }}
        >
          {" "}
          {guildId && (
            <button
              onClick={handleAddBot}
              data-testid="button-add-bot"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                padding: "13px 32px",
                borderRadius: 50,
                fontSize: 15,
                fontWeight: 600,
                background: isDark ? "#ffffff" : "#111111",
                color: isDark ? "#111111" : "#ffffff",
                border: "none",
                cursor: "pointer",
                transition: "opacity 0.15s, transform 0.15s",
                width: "100%",
                maxWidth: 300,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.opacity = "0.88";
                e.currentTarget.style.transform = "translateY(-1px)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.opacity = "1";
                e.currentTarget.style.transform = "translateY(0)";
              }}
            >
              {" "}
              <Plus style={{ width: 16, height: 16 }} />{" "}
              {isAr ? "أضف البوت للسيرفر" : "Add Bot to Server"}{" "}
            </button>
          )}{" "}
          <Link href="/">
            {" "}
            <button
              data-testid="button-go-home"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                padding: "13px 32px",
                borderRadius: 50,
                fontSize: 15,
                fontWeight: 600,
                background: "none",
                color: colors.sub,
                border: `1.5px solid ${colors.border}`,
                cursor: "pointer",
                transition: "all 0.15s",
                width: "100%",
                maxWidth: 300,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = isDark
                  ? "rgba(255,255,255,0.06)"
                  : "rgba(0,0,0,0.04)";
                e.currentTarget.style.color = colors.text;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "none";
                e.currentTarget.style.color = colors.sub;
              }}
            >
              {" "}
              {isAr ? "الرجوع للرئيسية" : "Go Home"}{" "}
              <Arrow style={{ width: 15, height: 15 }} />{" "}
            </button>{" "}
          </Link>{" "}
        </div>{" "}
        {/* Footer hint */}{" "}
        <p
          style={{
            marginTop: 48,
            fontSize: 12,
            color: isDark ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.2)",
          }}
        >
          {" "}
          {isAr
            ? "الكمبيوتر أيضًا لم يفهم ما حصل 🤷"
            : "The computer didn't understand either 🤷"}{" "}
        </p>{" "}
      </div>{" "}
    </div>
  );
}
