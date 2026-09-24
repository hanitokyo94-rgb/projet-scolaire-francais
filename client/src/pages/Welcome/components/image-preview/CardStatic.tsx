import { useLayoutEffect, useRef, useState } from "react";
import type { WS } from "../../constants";

/**
 * Non-interactive replica of the welcome image card. Uses the SAME design
 * math as the bot's canvas renderer (700-unit design box, 45% overlay,
 * default gradient, relative element sizes) so editors can show exactly what
 * will be attached to the outgoing message.
 */
export function WelcomeCardStatic({
  img,
  bgPreviewUrl,
  className = "",
  sampleName = "Drox",
}: {
  img: WS["image"];
  bgPreviewUrl?: string;
  className?: string;
  sampleName?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setW(el.getBoundingClientRect().width);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const scale = w > 0 ? w / 700 : 0.5;
  const isCircle = img.avatarShape !== "square";

  return (
    <div
      ref={ref}
      className={`relative overflow-hidden rounded-xl select-none w-full border ${className}`}
      style={{
        aspectRatio: "700/300",
        backgroundColor: "#14151f",
        backgroundImage: bgPreviewUrl ? `url(${bgPreviewUrl})` : undefined,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      {!bgPreviewUrl && (
        <div className="absolute inset-0" style={{ background: "linear-gradient(135deg, #1a1c2e 0%, #2d1b69 50%, #11101d 100%)" }} />
      )}
      <div className="absolute inset-0" style={{ background: "rgba(0,0,0,0.45)" }} />
      {/* Avatar */}
      <div
        className="absolute -translate-x-1/2 -translate-y-1/2"
        style={{ left: `${img.avatarPos?.x ?? 50}%`, top: `${img.avatarPos?.y ?? 30}%` }}
      >
        <div
          className="flex items-center justify-center font-bold"
          style={{
            width: Math.round((img.avatarSize ?? 80) * scale),
            height: Math.round((img.avatarSize ?? 80) * scale),
            borderRadius: isCircle ? "50%" : "20%",
            background: "linear-gradient(135deg, #8E8E93, #b6b6bc)",
            fontSize: Math.round((img.avatarSize ?? 80) * scale * 0.42),
            color: "white",
            border: `${Math.max(2, Math.round(3 * scale))}px solid white`,
            boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
          }}
        >
          D
        </div>
      </div>
      {/* Name */}
      <div
        className="absolute -translate-x-1/2 -translate-y-1/2 text-center whitespace-nowrap"
        style={{ left: `${img.namePos?.x ?? 50}%`, top: `${img.namePos?.y ?? 60}%` }}
      >
        <span
          className="font-bold leading-tight"
          style={{
            fontFamily: "'Inter', system-ui, sans-serif",
            color: "white",
            fontSize: Math.round((img.nameFontSize ?? 22) * scale),
            textShadow: "0 2px 8px rgba(0,0,0,0.8)",
          }}
        >
          {sampleName}
        </span>
      </div>
      {/* Subtext */}
      <div
        className="absolute -translate-x-1/2 -translate-y-1/2 text-center"
        style={{ left: `${img.textPos?.x ?? 50}%`, top: `${img.textPos?.y ?? 76}%` }}
      >
        <span
          className="font-medium whitespace-nowrap"
          style={{
            fontFamily: "'Inter', system-ui, sans-serif",
            color: "rgba(255,255,255,0.9)",
            fontSize: Math.round((img.textFontSize ?? 15) * scale),
            textShadow: "0 2px 6px rgba(0,0,0,0.8)",
          }}
        >
          {img.welcomeText || "Welcome to the server!"}
        </span>
      </div>
    </div>
  );
}
