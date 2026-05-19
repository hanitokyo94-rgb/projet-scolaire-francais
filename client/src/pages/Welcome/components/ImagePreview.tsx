import { useState, useRef, useCallback, useEffect } from "react";
import { motion } from "framer-motion";
import { Move, Smile, Type } from "lucide-react";
import { O, type WS, type DK } from "../constants";

export default function ImagePreview({ img, onChange, bgPreviewUrl, isDark, colors }: {
  img: WS["image"]; onChange: (v: WS["image"]) => void; bgPreviewUrl: string; isDark: boolean; colors: any;
}) {
  const isCircle = img.avatarShape !== "square";
  const pr = useRef<HTMLDivElement>(null);
  const [bgS, setBgS] = useState({ w: 700, h: 300 });

  const setImg = (over: Partial<WS["image"]>) => onChange({ ...img, ...over });
  const [drag, setDrag] = useState<DK | null>(null);
  const pct = (c: "x" | "y", k: DK) => {
    const useW = c === "x";
    const dim = useW ? bgS.w : bgS.h;
    return (img[k + c.toUpperCase() as keyof WS["image"]] as number / 100) * dim;
  };
  const onPointerDown = (k: DK) => (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setDrag(k);
  };
  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!drag || !pr.current) return;
    const r = pr.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100));
    setImg({ [`${drag}Pos`]: { x, y } } as any);
  }, [drag, bgS]);
  const onPointerUp = () => setDrag(null);

  const [zp, setZp] = useState({ x: 0, y: 0 });
  const [bga, setBga] = useState({ x: 50, y: 50 });
  const [tz, setTz] = useState(1);
  const [zooming, setZooming] = useState(false);
  const [pz, setPz] = useState({ x: 0, y: 0 });

  const onWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const s = pr.current;
    if (!s) return;
    const r = s.getBoundingClientRect();
    const mx = ((e.clientX - r.left) / r.width) * 100;
    const my = ((e.clientY - r.top) / r.height) * 100;
    if (e.ctrlKey || e.metaKey) {
      setZooming(true);
      const d = e.deltaY > 0 ? -0.04 : 0.04;
      const nt = Math.max(0.5, Math.min(3, tz + d));
      const nx = mx - ((mx - pz.x) / tz) * nt;
      const ny = my - ((my - pz.y) / tz) * nt;
      setTz(nt); setPz({ x: mx, y: my });
      setBga({ x: nx, y: ny });
      setTimeout(() => setZooming(false), 60);
    } else {
      setBga(p => ({ x: p.x - e.deltaX / 4, y: p.y - e.deltaY / 4 }));
    }
  }, [tz, pz]);

  const [slideKey, setSlideKey] = useState<DK | null>(null);
  const [slideV, setSlideV] = useState(0);
  useEffect(() => {
    if (!slideKey) return;
    const lo = slideKey === "avatar" ? 30 : slideKey === "name" ? 10 : 8;
    const hi = slideKey === "avatar" ? 200 : slideKey === "name" ? 44 : 32;
    const k = slideKey === "avatar" ? "avatarSize" : slideKey === "name" ? "nameFontSize" : "textFontSize";
    setSlideV((img as any)[k]);
  }, [slideKey]);
  const Num = (l: string, v: number, ch: (n: number) => void, lo: number, hi: number) => (
    <div className="flex items-center gap-1.5 text-[10px]">
      <span className="shrink-0 w-5">{l}</span>
      <input type="range" min={lo} max={hi} value={v} onChange={e => ch(+e.target.value)} className="w-full h-1 accent-orange-500" />
      <span className="shrink-0 w-5 text-right">{v}</span>
    </div>
  );
  const setS = (k: keyof WS["image"], v: any) => setImg({ [k]: v } as any);

  return (
    <div>
      <div ref={pr} className="relative overflow-hidden rounded-2xl cursor-grab active:cursor-grabbing select-none w-full bg-cover bg-center"
        style={{ aspectRatio: "700/300", backgroundColor: isDark ? "#222" : "#ddd", backgroundImage: bgPreviewUrl ? `url(${bgPreviewUrl})` : undefined,
          transform: `scale(${tz})`, transformOrigin: `${bga.x}% ${bga.y}%`, transition: zooming ? "none" : "transform 4s ease-out" }}
        onPointerMove={onPointerMove} onPointerUp={onPointerUp} onWheel={onWheel}
      >
        {drag && <div className="absolute inset-0 z-20 bg-black/10" />}
        {/* Avatar */}
        <div className="absolute z-10 -translate-x-1/2 -translate-y-1/2" style={{ left: `${img.avatarPos.x}%`, top: `${img.avatarPos.y}%` }}>
          <div className="relative group cursor-pointer" onPointerDown={onPointerDown("avatar")}>
            <div className="flex items-center justify-center font-bold" style={{
              width: img.avatarSize, height: img.avatarSize, borderRadius: isCircle ? "50%" : "20%",
              background: `linear-gradient(135deg, ${O}, #ff8c42)`, fontSize: img.avatarSize * 0.42, color: "white",
              transition: "border-radius 0.3s, width 0.2s, height 0.2s", border: "2px solid rgba(255,255,255,0.6)",
            }}>
              {isDark ? "D" : "U"}
            </div>
            <div className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              style={{ background: O }}>
              <Move className="w-2.5 h-2.5 text-white" />
            </div>
          </div>
        </div>
        {/* Name */}
        <div className="absolute z-10 -translate-x-1/2 -translate-y-1/2 text-center whitespace-nowrap cursor-pointer" style={{ left: `${img.namePos.x}%`, top: `${img.namePos.y}%` }}
          onPointerDown={onPointerDown("name")}>
          <span className="font-bold leading-tight drop-shadow-lg select-none" style={{
            fontFamily: "'Segoe UI', system-ui, sans-serif", color: "white", fontSize: img.nameFontSize,
            textShadow: "0 2px 8px rgba(0,0,0,0.5), 0 0 40px rgba(0,0,0,0.2)",
          }}>{img.welcomeText.split(" ")[0] || "User"}</span>
        </div>
        {/* Welcome text */}
        <div className="absolute z-10 -translate-x-1/2 -translate-y-1/2 cursor-pointer" style={{ left: `${img.textPos.x}%`, top: `${img.textPos.y}%` }}
          onPointerDown={onPointerDown("text")}>
          <span className="font-bold drop-shadow-lg leading-tight select-none text-center inline-block max-w-[90%]" style={{
            fontFamily: "'Segoe UI', system-ui, sans-serif", color: "white", fontSize: img.textFontSize,
            textShadow: "0 1px 4px rgba(0,0,0,0.4)",
          }}>{img.welcomeText}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-2 gap-2 mt-3">
        {/* Avatar shape toggle */}
        <button onClick={() => setS("avatarShape", isCircle ? "square" : "circle")} className="flex items-center gap-1.5 px-3 h-9 rounded-xl text-[11px] font-semibold border transition-all"
          style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <Smile className="w-3.5 h-3.5" style={{ color: O }} />
          {isCircle ? "مربع" : "دائري"}
        </button>
        {/* Background selector */}
        <div className="flex items-center gap-1.5 px-3 h-9 rounded-xl text-[11px] font-semibold border transition-all"
          style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <input type="checkbox" className="accent-orange-500 w-3 h-3" checked={img.useDefault}
            onChange={e => setS("useDefault", e.target.checked)} />
          {img.useDefault ? "تلقائي" : "مخصص"}
        </div>
        {!img.useDefault && (
          <div className="col-span-2">
            <Inp value={img.backgroundPath} onChange={e => setS("backgroundPath", e.target.value)} placeholder="https://example.com/bg.jpg" />
          </div>
        )}
        {/* Sliders */}
        {([["avatar", "avatarSize", 30, 200], ["name", "nameFontSize", 10, 44], ["text", "textFontSize", 8, 32]] as [DK, string, number, number][]).map(([k, s2, lo, hi]) => {
          return (
            <div key={k} className={`col-span-2 flex items-center gap-2 ${slideKey === k ? "flex" : ""}`}>
              <div className="flex items-center gap-1.5 text-[10px] font-semibold shrink-0 cursor-pointer px-2 h-8 rounded-lg transition-all"
                style={{ background: slideKey === k ? `${O}15` : "transparent", color: slideKey === k ? O : "var(--muted-foreground)" }}
                onClick={() => setSlideKey(slideKey === k ? null : k)}>
                {k === "avatar" ? <Smile className="w-3 h-3" /> : <Type className="w-3 h-3" />}
                {k}
              </div>
              {slideKey === k && (
                Num(k === "avatar" ? "S" : k === "name" ? "N" : "T", (img as any)[s2], n => setImg({ [s2]: n } as any), lo, hi)
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Inp({ ...props }: any) {
  return <input className="w-full h-10 rounded-xl px-3.5 text-sm outline-none transition-all focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500/40" {...props} />;
}
