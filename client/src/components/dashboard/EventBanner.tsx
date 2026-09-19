import { useEffect, useState } from "react";
import type { EventBannerBg } from "@/lib/premium-gates-types";

/**
 * Premium Gates event banner — rendered at the top of the user dashboard
 * (/dashboard) whenever an unlock event created in Admin → Premium Gates is
 * currently live (startAt <= now <= endAt, enabled).
 *
 * Shows ONLY the admin's event title + a flip-clock countdown (no CTA, no
 * chrome). The background is admin-configurable per event:
 *   • "default" — animated blue mesh gradient (drifting blurred blobs)
 *   • "preset"  — ready-made animated templates (shadergradient-style):
 *                 aurora / sunset / ocean / candy / midnight
 *   • "media"   — admin-uploaded image or looping video, softened with a
 *                 contrast overlay so the white text stays readable
 * A light noise/grain layer sits on top of every background. The banner
 * unmounts itself the second the countdown hits zero.
 */

interface EventBannerProps {
  name: string;
  startAt: string;
  endAt: string;
  lang: "en" | "ar" | "fr";
  bannerBg?: EventBannerBg;
}

const LABELS: Record<"en" | "ar" | "fr", { days: string; hours: string; minutes: string; seconds: string; fallbackTitle: string }> = {
  en: { days: "Days", hours: "Hours", minutes: "Minutes", seconds: "Seconds", fallbackTitle: "Drox is free — all features unlocked." },
  ar: { days: "يوم", hours: "ساعة", minutes: "دقيقة", seconds: "ثانية", fallbackTitle: "دروكس مجاني — كل الميزات مفتوحة." },
  fr: { days: "Jours", hours: "Heures", minutes: "Minutes", seconds: "Secondes", fallbackTitle: "Drox est gratuit — toutes les fonctionnalités débloquées." },
};

const GRAIN_URI =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%25' height='100%25' filter='url(%23n)' opacity='0.6'/></svg>\")";

const FONT_STACK = "'SF Pro Display', 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif";

/**
 * Ready-made animated templates — shadergradient.co-style looks built from a
 * base gradient + four drifting blurred blobs (colors only differ per preset,
 * the motion keyframes are shared so it stays one cheap compositor job).
 */
const PRESETS: Record<string, { base: string; blobs: [string, string, string, string] }> = {
  /* Deep space blue → glowing azure with warm corner accents (the original). */
  default: {
    base: "linear-gradient(128deg, #030B2C 0%, #071B52 34%, #0B3AA6 66%, #1668FF 100%)",
    blobs: ["rgba(59,130,246,0.85)", "rgba(30,90,230,0.75)", "rgba(255,138,61,0.42)", "rgba(255,86,146,0.34)"],
  },
  /* Aurora — teal / emerald / violet ribbons on near-black green. */
  aurora: {
    base: "linear-gradient(128deg, #02120F 0%, #06332B 35%, #0B5F4A 65%, #12B886 100%)",
    blobs: ["rgba(18,184,134,0.8)", "rgba(94,234,212,0.5)", "rgba(139,92,246,0.45)", "rgba(250,204,21,0.22)"],
  },
  /* Sunset — magenta / orange dusk melting into deep purple. */
  sunset: {
    base: "linear-gradient(128deg, #1B0A2E 0%, #4A1259 35%, #A4267C 68%, #FF6B4A 100%)",
    blobs: ["rgba(255,107,74,0.8)", "rgba(255,190,70,0.5)", "rgba(214,31,105,0.6)", "rgba(126,34,206,0.5)"],
  },
  /* Ocean — cyan surf over deep sapphire. */
  ocean: {
    base: "linear-gradient(128deg, #020D1F 0%, #05284A 35%, #075E8A 66%, #0EA5E9 100%)",
    blobs: ["rgba(14,165,233,0.8)", "rgba(103,232,249,0.5)", "rgba(59,7,180,0.5)", "rgba(45,212,191,0.4)"],
  },
  /* Candy — soft rose / lilac pastel glow. */
  candy: {
    base: "linear-gradient(128deg, #2A0A3D 0%, #6D1B6B 35%, #C23CA0 68%, #FF8FD8 100%)",
    blobs: ["rgba(255,143,216,0.75)", "rgba(196,181,253,0.6)", "rgba(244,114,182,0.55)", "rgba(103,232,249,0.3)"],
  },
  /* Midnight — indigo / violet nebula with silver moonlight. */
  midnight: {
    base: "linear-gradient(128deg, #050526 0%, #14124F 35%, #35239C 68%, #7C5CFF 100%)",
    blobs: ["rgba(124,92,255,0.8)", "rgba(167,139,250,0.55)", "rgba(56,189,248,0.4)", "rgba(232,121,249,0.4)"],
  },
};

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** Split a remaining duration into countdown parts (western 2-digit strings). */
function splitRemaining(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

/**
 * One frosted-glass countdown box. When `value` changes the old number rolls
 * out the bottom while the new one rolls in from the top — an odometer
 * counting down. tabular-nums keeps the width perfectly stable.
 */
function FlipUnit({ value, label }: { value: string; label: string }) {
  const [cur, setCur] = useState(value);
  const [prev, setPrev] = useState<string | null>(null);

  useEffect(() => {
    if (value === cur) return;
    setPrev(cur);
    setCur(value);
  }, [value, cur]);

  const digitStyle: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 26,
    fontWeight: 700,
    color: "#FFFFFF",
    fontVariantNumeric: "tabular-nums",
    letterSpacing: "0.02em",
    textShadow: "0 1px 8px rgba(2,16,64,0.35)",
  };

  return (
    <div className="flex flex-col items-center" style={{ gap: 6 }}>
      <div
        style={{
          position: "relative",
          width: 58,
          height: 54,
          borderRadius: 13,
          background: "rgba(255,255,255,0.15)",
          backdropFilter: "blur(10px)",
          WebkitBackdropFilter: "blur(10px)",
          border: "1px solid rgba(255,255,255,0.22)",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.16)",
          overflow: "hidden",
        }}
      >
        {prev !== null && (
          <span
            key={`p-${prev}`}
            className="drox-ev-roll-out"
            style={digitStyle}
            dir="ltr"
            onAnimationEnd={() => setPrev(null)}
            aria-hidden="true"
          >
            {prev}
          </span>
        )}
        <span
          key={cur}
          className={prev !== null ? "drox-ev-roll-in" : undefined}
          style={digitStyle}
          dir="ltr"
        >
          {cur}
        </span>
      </div>
      <span
        style={{
          fontSize: 9,
          fontWeight: 500,
          letterSpacing: "0.16em",
          textTransform: "uppercase",
          color: "rgba(255,255,255,0.68)",
          whiteSpace: "nowrap",
        }}
      >
        {label}
      </span>
    </div>
  );
}

/** Pulsing colon separator — glows softly once per second, aligned to the digit row. */
function Colon() {
  return (
    <div style={{ height: 54, display: "flex", alignItems: "center" }} aria-hidden="true">
      <span
        className="drox-ev-colon"
        style={{
          fontSize: 24,
          fontWeight: 700,
          color: "#FFFFFF",
          transform: "translateY(-2px)",
        }}
      >
        :
      </span>
    </div>
  );
}

export default function EventBanner({ name, startAt, endAt, lang, bannerBg }: EventBannerProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const end = Date.parse(endAt);
  const start = Date.parse(startAt);
  if (Number.isNaN(end) || now >= end) return null; // event over → card disappears

  const remaining = end - now;
  const parts = splitRemaining(remaining);
  const showDays = remaining >= 86_400_000 || (!Number.isNaN(start) && end - start >= 86_400_000);
  const t = LABELS[lang] ?? LABELS.en;

  /* ── Background resolution ── */
  const presetKey = bannerBg?.type === "preset" ? bannerBg.id : "default";
  const preset = PRESETS[presetKey] ?? PRESETS.default;
  const media = bannerBg?.type === "media" ? bannerBg : null;

  /* For uploaded media, a gentle dark veil keeps the white title readable. */
  const mediaVeil = media
    ? "linear-gradient(180deg, rgba(2,8,32,0.42) 0%, rgba(2,8,32,0.16) 45%, rgba(2,8,32,0.55) 100%)"
    : null;

  return (
    <div
      className="relative w-full overflow-hidden"
      style={{
        borderRadius: 24, /* rounded-3xl */
        background: media ? "#0A1030" : preset.base,
        border: "1px solid rgba(255,255,255,0.14)",
        boxShadow: "0 18px 50px -22px rgba(4,18,70,0.6), inset 0 1px 0 rgba(255,255,255,0.08)",
        fontFamily: FONT_STACK,
      }}
      data-testid="event-banner"
    >
      {/* Keyframes are component-scoped by unique drox-ev-* names */}
      <style>{`
        @keyframes drox-ev-roll-in { from { transform: translateY(-105%); } to { transform: translateY(0); } }
        @keyframes drox-ev-roll-out { from { transform: translateY(0); } to { transform: translateY(105%); } }
        @keyframes drox-ev-colon { 0%, 100% { opacity: 0.35; } 50% { opacity: 1; } }
        @keyframes drox-ev-blob-a { 0% { transform: translate(0, 0) scale(1); } 50% { transform: translate(9%, -7%) scale(1.18); } 100% { transform: translate(-5%, 6%) scale(0.94); } }
        @keyframes drox-ev-blob-b { 0% { transform: translate(0, 0) scale(1); } 50% { transform: translate(-8%, 8%) scale(1.12); } 100% { transform: translate(6%, -5%) scale(0.92); } }
        @keyframes drox-ev-blob-c { 0% { transform: translate(0, 0) scale(1); } 50% { transform: translate(-6%, 9%) scale(1.22); } 100% { transform: translate(7%, -4%) scale(0.9); } }
        @keyframes drox-ev-blob-d { 0% { transform: translate(0, 0) scale(1); } 50% { transform: translate(8%, -8%) scale(1.15); } 100% { transform: translate(-6%, 5%) scale(0.95); } }
        .drox-ev-roll-in { animation: drox-ev-roll-in 0.45s cubic-bezier(0.33, 0, 0.2, 1) both; }
        .drox-ev-roll-out { animation: drox-ev-roll-out 0.45s cubic-bezier(0.6, 0, 0.8, 0.4) both; }
        .drox-ev-colon { animation: drox-ev-colon 1s ease-in-out infinite; }
        .drox-ev-blob { position: absolute; border-radius: 50%; filter: blur(70px); pointer-events: none; will-change: transform; }
        @media (prefers-reduced-motion: reduce) {
          .drox-ev-blob { animation: none !important; }
        }
      `}</style>

      {/* ── Background layer 1: uploaded media (image / looping video) ── */}
      {media?.kind === "image" && (
        <img
          src={media.url}
          alt=""
          aria-hidden="true"
          draggable={false}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
        />
      )}
      {media?.kind === "video" && (
        <video
          src={media.url}
          autoPlay
          muted
          loop
          playsInline
          aria-hidden="true"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
        />
      )}

      {/* ── Background layer 2: animated mesh blobs (default + presets) ── */}
      {!media && (
        <>
          <div
            className="drox-ev-blob"
            style={{
              width: "70%", paddingTop: "70%", top: "-32%", left: "-14%",
              background: `radial-gradient(circle at 50% 50%, ${preset.blobs[0]} 0%, transparent 62%)`,
              animation: "drox-ev-blob-a 22s ease-in-out infinite alternate",
            }}
          />
          <div
            className="drox-ev-blob"
            style={{
              width: "64%", paddingTop: "64%", bottom: "-34%", right: "-10%",
              background: `radial-gradient(circle at 50% 50%, ${preset.blobs[1]} 0%, transparent 60%)`,
              animation: "drox-ev-blob-b 26s ease-in-out infinite alternate",
            }}
          />
          <div
            className="drox-ev-blob"
            style={{
              width: "38%", paddingTop: "38%", top: "-16%", insetInlineStart: "18%",
              background: `radial-gradient(circle at 50% 50%, ${preset.blobs[2]} 0%, transparent 62%)`,
              animation: "drox-ev-blob-c 19s ease-in-out infinite alternate",
            }}
          />
          <div
            className="drox-ev-blob"
            style={{
              width: "34%", paddingTop: "34%", bottom: "-18%", insetInlineEnd: "14%",
              background: `radial-gradient(circle at 50% 50%, ${preset.blobs[3]} 0%, transparent 62%)`,
              animation: "drox-ev-blob-d 24s ease-in-out infinite alternate",
            }}
          />
        </>
      )}

      {/* ── Contrast veil for uploaded media ── */}
      {mediaVeil && (
        <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: mediaVeil, pointerEvents: "none" }} />
      )}

      {/* ── Noise / grain layer — keeps any background from feeling flat ── */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: GRAIN_URI,
          backgroundSize: "180px 180px",
          opacity: 0.09,
          mixBlendMode: "overlay",
          pointerEvents: "none",
        }}
      />

      {/* ── Content: title + countdown only (no label, no CTA) ── */}
      <div className="relative" style={{ padding: "30px 22px 24px" }}>
        <h2
          style={{
            margin: 0,
            maxWidth: 620,
            fontSize: "clamp(22px, 3.4vw, 32px)",
            fontWeight: 700,
            lineHeight: 1.25,
            color: "#FFFFFF",
            letterSpacing: "-0.01em",
            textShadow: "0 2px 24px rgba(2,16,64,0.45)",
          }}
        >
          {name?.trim() || t.fallbackTitle}
        </h2>

        {/* Flip-clock countdown */}
        <div
          className="flex items-start flex-wrap"
          style={{ gap: 8, marginTop: 22 }}
          dir="ltr" /* digit boxes + colons keep a stable visual order; labels localize */
          data-testid="event-countdown"
        >
          {showDays && <FlipUnit value={parts.days >= 100 ? String(parts.days) : pad2(parts.days)} label={t.days} />}
          {showDays && <Colon />}
          <FlipUnit value={pad2(parts.hours)} label={t.hours} />
          <Colon />
          <FlipUnit value={pad2(parts.minutes)} label={t.minutes} />
          <Colon />
          <FlipUnit value={pad2(parts.seconds)} label={t.seconds} />
        </div>
      </div>
    </div>
  );
}
