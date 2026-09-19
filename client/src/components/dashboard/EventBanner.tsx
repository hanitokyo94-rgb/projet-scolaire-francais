import { useEffect, useState } from "react";

/**
 * Premium Gates event banner — rendered at the top of the user dashboard
 * (/dashboard) whenever an unlock event created in Admin → Premium Gates is
 * currently live (startAt <= now <= endAt, enabled).
 *
 * Design contract (purely informational — no CTA):
 *   • rounded-3xl animated mesh gradient: dark navy → glowing blue, with
 *     soft orange/pink corner accents; four blurred blobs drift on slow
 *     independent loops so the surface never sits still.
 *   • Light noise/grain layer on top of the gradient (feTurbulence) for a
 *     soft, non-flat texture.
 *   • Thin uppercase brand label in the top start corner ("DROX EVENT"),
 *     11px, light weight, wide letter-spacing, white @ 75%.
 *   • Event title: big bold clean white, 1–2 lines.
 *   • Flip-clock countdown (Days : Hours : Minutes : Seconds, or
 *     H : M : S under a day): every unit lives in its own frosted-glass box
 *     with a tiny label underneath; digits roll vertically odometer-style
 *     each tick; colons pulse softly. Hides itself at zero.
 */

interface EventBannerProps {
  name: string;
  startAt: string;
  endAt: string;
  lang: "en" | "ar" | "fr";
}

const LABELS: Record<"en" | "ar" | "fr", { days: string; hours: string; minutes: string; seconds: string; fallbackTitle: string }> = {
  en: { days: "Days", hours: "Hours", minutes: "Minutes", seconds: "Seconds", fallbackTitle: "Drox is free — all features unlocked." },
  ar: { days: "يوم", hours: "ساعة", minutes: "دقيقة", seconds: "ثانية", fallbackTitle: "دروكس مجاني — كل الميزات مفتوحة." },
  fr: { days: "Jours", hours: "Heures", minutes: "Minutes", seconds: "Secondes", fallbackTitle: "Drox est gratuit — toutes les fonctionnalités débloquées." },
};

const GRAIN_URI =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%25' height='100%25' filter='url(%23n)' opacity='0.6'/></svg>\")";

const FONT_STACK = "'SF Pro Display', 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif";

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

export default function EventBanner({ name, startAt, endAt, lang }: EventBannerProps) {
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

  return (
    <div
      className="relative w-full overflow-hidden"
      style={{
        borderRadius: 24, /* rounded-3xl */
        background: "linear-gradient(128deg, #030B2C 0%, #071B52 34%, #0B3AA6 66%, #1668FF 100%)",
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

      {/* --- Animated mesh gradient: 4 drifting blurred blobs on the blue base --- */}
      <div
        className="drox-ev-blob"
        style={{
          width: "70%", paddingTop: "70%", top: "-32%", left: "-14%",
          background: "radial-gradient(circle at 50% 50%, rgba(59,130,246,0.85) 0%, rgba(59,130,246,0) 62%)",
          animation: "drox-ev-blob-a 22s ease-in-out infinite alternate",
        }}
      />
      <div
        className="drox-ev-blob"
        style={{
          width: "64%", paddingTop: "64%", bottom: "-34%", right: "-10%",
          background: "radial-gradient(circle at 50% 50%, rgba(30,90,230,0.75) 0%, rgba(30,90,230,0) 60%)",
          animation: "drox-ev-blob-b 26s ease-in-out infinite alternate",
        }}
      />
      {/* Warm corner accents — orange top-start, pink bottom-end */}
      <div
        className="drox-ev-blob"
        style={{
          width: "38%", paddingTop: "38%", top: "-16%", insetInlineStart: "18%",
          background: "radial-gradient(circle at 50% 50%, rgba(255,138,61,0.42) 0%, rgba(255,138,61,0) 62%)",
          animation: "drox-ev-blob-c 19s ease-in-out infinite alternate",
        }}
      />
      <div
        className="drox-ev-blob"
        style={{
          width: "34%", paddingTop: "34%", bottom: "-18%", insetInlineEnd: "14%",
          background: "radial-gradient(circle at 50% 50%, rgba(255,86,146,0.34) 0%, rgba(255,86,146,0) 62%)",
          animation: "drox-ev-blob-d 24s ease-in-out infinite alternate",
        }}
      />

      {/* --- Noise / grain layer — keeps the gradient from feeling flat --- */}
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

      {/* --- Content --- */}
      <div className="relative" style={{ padding: "26px 22px 24px" }}>
        {/* Thin brand label — top start corner */}
        <p
          style={{
            fontSize: 11,
            fontWeight: 300,
            letterSpacing: "0.3em",
            textTransform: "uppercase",
            color: "rgba(255,255,255,0.75)",
            margin: 0,
            marginBottom: 14,
          }}
        >
          DROX EVENT
        </p>

        {/* Title — big bold clean white, 1–2 lines */}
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
