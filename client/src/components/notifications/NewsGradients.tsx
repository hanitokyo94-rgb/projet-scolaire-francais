import React from "react";

/* ────────────────────────────────────────────────────────────────────────────
   News Gradients — the official gradient/backdrop system for notifications
   and What's-New cards (shadergradient.co inspired mesh look + grain).

   · Six official presets. Each preset carries BOTH a live-shader config
     (used by AnnouncementModal via ShaderGradientView) and a static CSS
     mesh rendition (used in the bell dropdown panel where dozens of cards
     must render cheaply).
   · resolveNewsGradient(item) picks the preset declared on the news item
     (gradientPreset field) or falls back to a deterministic hash of the
     item id so legacy items get a stable, varied backdrop.
   ──────────────────────────────────────────────────────────────────────── */

export interface NewsGradientPreset {
  key: string;
  labelAr: string;
  hintAr: string;
  /* live shader config */
  type: "plane" | "sphere" | "waterPlane";
  uSpeed: number;
  color1: string;
  color2: string;
  color3: string;
  grain: "on" | "off";
  brightness: number;
}

export const NEWS_GRADIENT_PRESETS: Record<string, NewsGradientPreset> = {
  newsroom: {
    key: "newsroom",
    labelAr: "غرفة الأخبار (الرسمي)",
    hintAr: "وردي ← بنفسجي ← سماوي — الغلاف الرسمي الافتراضي للإعلانات",
    type: "waterPlane",
    uSpeed: 0.05,
    color1: "#ff007f",
    color2: "#7f00ff",
    color3: "#00ffff",
    grain: "on",
    brightness: 1.15,
  },
  ember: {
    key: "ember",
    labelAr: "جمرة (برتقالي-بنفسجي)",
    hintAr: "برتقالي ← وردي ← بنفسجي — إطلاقات وطاقة",
    type: "waterPlane",
    uSpeed: 0.06,
    color1: "#ff9a3d",
    color2: "#ff2d7a",
    color3: "#8b31ff",
    grain: "on",
    brightness: 1.1,
  },
  moss: {
    key: "moss",
    labelAr: "موّال (أخضر-بنفسجي-برتقالي)",
    hintAr: "أخضر داكن ← بنفسجي ← برتقالي — نمو وميزات جديدة",
    type: "waterPlane",
    uSpeed: 0.05,
    color1: "#0f9b6c",
    color2: "#6d28d9",
    color3: "#f59e0b",
    grain: "on",
    brightness: 1.05,
  },
  ocean: {
    key: "ocean",
    labelAr: "محيط (أزرق-بنفسجي)",
    hintAr: "سماوي ← أزرق ← بنفسجي — تحسينات وموثوقية",
    type: "waterPlane",
    uSpeed: 0.05,
    color1: "#38bdf8",
    color2: "#3b82f6",
    color3: "#8b5cf6",
    grain: "on",
    brightness: 1.1,
  },
  citrus: {
    key: "citrus",
    labelAr: "حمضيات (ذهبي-أحمر)",
    hintAr: "ذهبي ← برتقالي ← أحمر — عروض وإعلانات عاجلة",
    type: "waterPlane",
    uSpeed: 0.07,
    color1: "#fde047",
    color2: "#fb923c",
    color3: "#ef4444",
    grain: "on",
    brightness: 1.12,
  },
  midnight: {
    key: "midnight",
    labelAr: "منتصف الليل (نيلي-وردي)",
    hintAr: "نيلي ← بنفسجي ← وردي — إعلانات رسمية فخمة",
    type: "waterPlane",
    uSpeed: 0.045,
    color1: "#4338ca",
    color2: "#a855f7",
    color3: "#ec4899",
    grain: "on",
    brightness: 1.08,
  },
};

export const NEWS_GRADIENT_PRESET_KEYS = Object.keys(NEWS_GRADIENT_PRESETS);

/** Subtle premium film grain (SVG feTurbulence, tileable). */
export const NEWS_GRAIN_URI =
  "url(\"data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%25' height='100%25' filter='url(%23n)' opacity='0.5'/></svg>`
  ) +
  "\")";

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = parseInt(full || "000000", 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Static CSS mesh-gradient rendition of a shader preset (soft, layered). */
export function newsGradientCss(p: NewsGradientPreset): string {
  return [
    `radial-gradient(120% 95% at 88% -5%, ${hexToRgba(p.color3, 0.9)} 0%, transparent 58%)`,
    `radial-gradient(130% 105% at 8% 4%, ${hexToRgba(p.color1, 0.95)} 0%, transparent 62%)`,
    `radial-gradient(105% 90% at 68% 118%, ${hexToRgba(p.color3, 0.5)} 0%, transparent 60%)`,
    `linear-gradient(135deg, ${p.color1} 0%, ${p.color2} 56%, ${p.color3} 135%)`,
  ].join(", ");
}

function hashString(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h;
}

/** Resolve the gradient preset for a news item (declared or deterministic). */
export function resolveNewsGradient(
  item?: { gradientPreset?: string; id?: string; newsId?: string } | null
): NewsGradientPreset {
  const declared = item?.gradientPreset;
  if (declared && NEWS_GRADIENT_PRESETS[declared]) return NEWS_GRADIENT_PRESETS[declared];
  const seed = hashString(String(item?.id || item?.newsId || "drox"));
  const keys = NEWS_GRADIENT_PRESET_KEYS;
  return NEWS_GRADIENT_PRESETS[keys[seed % keys.length]];
}

/** Static mesh cover with grain — cheap enough for lists, premium enough for hero cards. */
export function NewsGradientCover({
  preset,
  className = "",
  children,
  scrim = true,
}: {
  preset: NewsGradientPreset;
  className?: string;
  children?: React.ReactNode;
  scrim?: boolean;
}) {
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ background: newsGradientCss(preset) }}>
      {/* grain layer */}
      <div
        aria-hidden
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: NEWS_GRAIN_URI,
          backgroundSize: "160px 160px",
          opacity: 0.42,
          mixBlendMode: "overlay",
        }}
      />
      {/* soft top highlight for depth */}
      <div
        aria-hidden
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(90% 70% at 30% 0%, rgba(255,255,255,0.28), transparent 60%)",
        }}
      />
      {scrim && (
        <div
          aria-hidden
          className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/45 via-black/10 to-transparent"
        />
      )}
      {children}
    </div>
  );
}
