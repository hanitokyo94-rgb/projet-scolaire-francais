// Gradient Showcase — the animated canvas + its full control panel.
// Canvas top (wide banner proportions — fills width up to the cap), controls below:
// speed, play/pause, backgrounds (upload / URL / solid / gradient), overlay
// tone+strength, blur, contrast frames toggle, Auto-fix, light/dark quick
// preview, PNG + GIF + WebM export, "use PNG/GIF as panel image".
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle, Download, Film, ImagePlus, Link2, Loader2, Pause, Play,
  Sparkles, Square, Trash2, Wand2, X,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

import {
  SHOWCASE_MAX_WIDTH,
  ShowcaseEngine,
  computeLayout,
  renderFrame,
  withCommonLoopPeriod,
  type BgType,
  type ContrastInfo,
  type GradientDef,
  type ShowcaseState,
} from "../gradient-canvas";

export interface GradientShowcaseProps {
  gradients: GradientDef[];
  colors: any;
  isDark: boolean;
  isAr: boolean;
  readOnly?: boolean;
  /** Called with the exported image (PNG data URL or GIF blob) —
   *  "استخدامها كصورة اللوحة". */
  onUseAsPanelImage?: (data: string | Blob, filename: string) => void;
}

type Tone = "dark" | "light";

export function GradientShowcase({
  gradients,
  colors,
  isDark,
  isAr,
  readOnly,
  onUseAsPanelImage,
}: GradientShowcaseProps) {
  const t = isAr ? AR : EN;

  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<ShowcaseEngine | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recChunks = useRef<Blob[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const [speed, setSpeed] = useState(60);
  const [playing, setPlaying] = useState(true);
  const [bgType, setBgType] = useState<BgType>("white");
  const [bgColor, setBgColor] = useState("#FFFFFF");
  const [bgColor2, setBgColor2] = useState("#1B1B1E");
  const [bgImageUrl, setBgImageUrl] = useState("");
  const [overlay, setOverlay] = useState(0);
  const [tone, setTone] = useState<Tone>("dark");
  const [blur, setBlur] = useState(0);
  // Contrast pills ("2.5:1") stay OFF unless explicitly requested — they
  // clutter the banner under every gradient name.
  const [showFrames, setShowFrames] = useState(false);
  const [recording, setRecording] = useState(false);
  const [makingGif, setMakingGif] = useState(false);
  const [contrast, setContrast] = useState<Map<number, ContrastInfo>>(new Map());
  // Background image load feedback: idle | loading | ok | fail
  const [bgLoad, setBgLoad] = useState<"idle" | "loading" | "ok" | "fail">("idle");
  const [bgLoadedOk, setBgLoadedOk] = useState(false);
  const { toast } = useToast();

  const stateRef = useRef<ShowcaseState>({
    gradients,
    speed,
    playing,
    bg: { type: bgType, color: bgColor, color2: bgColor2, imageUrl: bgImageUrl },
    overlay,
    overlayTone: tone,
    blur,
    showFrames,
  });

  /* engine lifecycle */
  useEffect(() => {
    const engine = new ShowcaseEngine(stateRef.current);
    engine.onContrast = (map) => setContrast(new Map(map));
    engineRef.current = engine;
    if (canvasRef.current) engine.attach(canvasRef.current);
    const ro = new ResizeObserver(() => engine.resize());
    if (wrapRef.current) ro.observe(wrapRef.current);
    return () => {
      ro.disconnect();
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* push state changes into the engine */
  useEffect(() => {
    const st: ShowcaseState = {
      gradients,
      speed,
      playing,
      bg: { type: bgType, color: bgColor, color2: bgColor2, imageUrl: bgImageUrl },
      overlay,
      overlayTone: tone,
      blur,
      showFrames,
    };
    stateRef.current = st;
    engineRef.current?.update(st);
  }, [gradients, speed, playing, bgType, bgColor, bgColor2, bgImageUrl, overlay, tone, blur, showFrames]);

  /* background image loading (file data-URL or remote URL).
     Remote hosts without CORS headers still DISPLAY: first attempt uses
     crossOrigin=anonymous (keeps exports + contrast sampling working), and
     on failure we retry without it — the canvas then renders the image but
     pixel-reading features degrade gracefully instead of showing nothing. */
  useEffect(() => {
    if (bgType !== "image" || !bgImageUrl) {
      engineRef.current?.setBgImage(null);
      setBgLoad("idle");
      setBgLoadedOk(false);
      return;
    }
    let cancelled = false;
    setBgLoad("loading");
    setBgLoadedOk(false);
    const tryLoad = (useCors: boolean) => {
      const img = new Image();
      if (useCors) img.crossOrigin = "anonymous";
      img.onload = () => {
        if (cancelled) return;
        engineRef.current?.setBgImage(img);
        setBgLoad("ok");
        setBgLoadedOk(true);
      };
      img.onerror = () => {
        if (cancelled) return;
        if (useCors && !bgImageUrl.startsWith("data:")) tryLoad(false);
        else setBgLoad("fail");
      };
      img.src = bgImageUrl;
    };
    tryLoad(true);
    return () => {
      cancelled = true;
    };
  }, [bgType, bgImageUrl]);

  const pickFile = (file: File | undefined | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setBgImageUrl(String(reader.result || ""));
      setBgType("image");
    };
    reader.readAsDataURL(file);
  };

  /* contrast summary */
  const infos = [...contrast.values()];
  const badCount = infos.filter((i) => i.level === "bad").length;
  const midCount = infos.filter((i) => i.level === "mid").length;
  const allGood = infos.length > 0 && badCount === 0 && midCount === 0;

  const autoFix = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const v = engine.autoFix();
    setTone("dark");
    setOverlay(v);
    if (bgType === "white" || bgType === "dark") setBgType("color");
  };

  /* exports */
  const exportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "gradient-showcase.png";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      }, "image/png");
    } catch {
      toast({
        variant: "destructive",
        title: isAr ? "تعذر التصدير — الخلفية من رابط خارجي" : "Export failed — external background",
        description: isAr
          ? "الصورة من رابط خارجي يمنع المتصفح قراءة بكسلاتها. ارفع الصورة من جهازك (زر رفع صورة) ثم صدّر."
          : "The background is from an external URL the browser can't read pixels from. Upload the image from your device instead, then export.",
      });
    }
  };

  const exportPngDataUrl = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      onUseAsPanelImage?.(canvas.toDataURL("image/png"), "color-showcase.png");
    } catch {
      toast({
        variant: "destructive",
        title: isAr ? "تعذر توليد الصورة — الخلفية من رابط خارجي" : "Couldn't generate the image — external background",
        description: isAr
          ? "ارفع الخلفية من جهازك (زر رفع صورة) ثم أعد المحاولة — الروابط الخارجية بدون CORS لا يمكن تصديرها."
          : "Upload the background from your device and retry — external URLs without CORS can't be exported.",
      });
    }
  };

  /** Render one full seamless loop off-screen and encode it as an animated
   *  GIF (pure client-side, gifenc). One loop = the common gradient period,
   *  so the first and last frames match exactly (last color == first). */
  const exportGif = async (asPanelImage: boolean) => {
    if (makingGif) return;
    const engine = engineRef.current;
    if (!engine) return;
    setMakingGif(true);
    await new Promise((r) => setTimeout(r, 30));
    try {
      const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
      const st: ShowcaseState = { ...stateRef.current, showFrames: false };
      // Render at a fixed width (banner-friendly, keeps the GIF small).
      const w = Math.min(SHOWCASE_MAX_WIDTH, 820);
      const scratch = document.createElement("canvas");
      scratch.width = w;
      scratch.height = 10;
      const sctx = scratch.getContext("2d", { willReadFrequently: true });
      if (!sctx) return;
      const base = computeLayout(sctx, st.gradients, w);
      // Common loop period: the median text width, clamped — every line then
      // sweeps one full color cycle per loop with identical speed.
      const widths = [...base.items].map((it) => it.width).sort((a, b) => a - b);
      const period = Math.max(120, widths[Math.floor(widths.length / 2)] || 240);
      const layout = withCommonLoopPeriod(base, period);
      scratch.height = layout.height;
      const frames = 32;
      const delay = 55; // ms per frame ≈ 18fps
      const gif = GIFEncoder();
      for (let f = 0; f < frames; f++) {
        const phase = (period * f) / frames;
        renderFrame(sctx, st, layout, engine.bgImage, phase, new Map());
        let data: Uint8ClampedArray;
        try {
          data = sctx.getImageData(0, 0, w, layout.height).data;
        } catch {
          toast({
            variant: "destructive",
            title: isAr ? "تعذر تصدير GIF — الخلفية من رابط خارجي" : "GIF export failed — external background",
            description: isAr
              ? "ارفع الخلفية من جهازك (زر رفع صورة) ثم أعد المحاولة."
              : "Upload the background from your device and retry.",
          });
          return;
        }
        const palette = quantize(data, 256);
        const index = applyPalette(data, palette);
        gif.writeFrame(index, w, layout.height, { palette, delay });
      }
      gif.finish();
      const bytes = gif.bytes();
      const blob = new Blob([bytes], { type: "image/gif" });
      if (asPanelImage) {
        onUseAsPanelImage?.(blob, "color-showcase.gif");
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "gradient-showcase.gif";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      }
    } finally {
      setMakingGif(false);
    }
  };

  const stopRecording = useCallback(() => {
    if (recordTimer.current) {
      clearTimeout(recordTimer.current);
      recordTimer.current = null;
    }
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }, []);

  const startRecording = () => {
    const canvas = canvasRef.current;
    if (!canvas || recording) return;
    const stream = (canvas as any).captureStream?.(60);
    if (!stream || typeof MediaRecorder === "undefined") return;
    const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
      ? "video/webm;codecs=vp9"
      : "video/webm";
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
    recChunks.current = [];
    rec.ondataavailable = (e) => e.data.size > 0 && recChunks.current.push(e.data);
    rec.onstop = () => {
      const blob = new Blob(recChunks.current, { type: "video/webm" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "gradient-showcase.webm";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setRecording(false);
    };
    rec.start(120);
    recorderRef.current = rec;
    setRecording(true);
    // ensure motion while recording
    setPlaying(true);
    recordTimer.current = setTimeout(() => stopRecording(), 30_000);
  };

  useEffect(() => () => stopRecording(), [stopRecording]);

  const btnStyle: React.CSSProperties = {
    background: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.05)",
    border: `1px solid ${isDark ? "rgba(255,255,255,0.28)" : "rgba(0,0,0,0.22)"}`,
    color: colors.text,
  };
  const chipStyle = (active: boolean): React.CSSProperties =>
    active
      ? { background: "#5865F2", color: "#fff", border: "1px solid #5865F2" }
      : { background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)", color: colors.sub, border: `1px solid ${colors.border}` };

  const slider = (value: number, min: number, max: number, onChange: (v: number) => void) => (
    <input
      type="range"
      dir="ltr"
      min={min}
      max={max}
      value={value}
      disabled={readOnly}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-[#5865F2] h-6 cursor-pointer disabled:opacity-40"
    />
  );

  return (
    <div className="space-y-4" ref={wrapRef}>
      {/* canvas — capped poster width, centered */}
      <div className="w-full flex justify-center">
        <div
          className="rounded-2xl overflow-hidden w-full"
          style={{ maxWidth: SHOWCASE_MAX_WIDTH, border: `1px solid ${colors.border}`, background: isDark ? "#141416" : "#FFFFFF" }}
        >
          <canvas ref={canvasRef} className="block w-full max-w-full" />
        </div>
      </div>

      {/* motion + export */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl p-3.5" style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.025)", border: `1px solid ${colors.border}` }}>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-xs font-bold" style={{ color: colors.text }}>{t.speed}</span>
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="h-8 px-3 rounded-lg text-xs font-bold flex items-center gap-1.5"
              style={btnStyle}
            >
              {playing ? <Pause size={13} /> : <Play size={13} />}
              {playing ? t.pause : t.play}
            </button>
          </div>
          {slider(speed, 0, 200, setSpeed)}
          <div className="flex justify-between text-[10px] mt-0.5" style={{ color: colors.sub }}>
            <span>0 — {t.stopHint}</span>
            <span dir="ltr">{speed}px/s</span>
          </div>
        </div>

        <div className="rounded-xl p-3.5" style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.025)", border: `1px solid ${colors.border}` }}>
          <span className="text-xs font-bold" style={{ color: colors.text }}>{t.export}</span>
          <div className="flex flex-wrap items-center gap-2 mt-2.5">
            <button type="button" onClick={exportPng} className="h-9 px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all hover:brightness-110" style={btnStyle}>
              <Download size={13} /> PNG
            </button>
            <button
              type="button"
              disabled={makingGif}
              onClick={() => exportGif(false)}
              className="h-9 px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all hover:brightness-110 disabled:opacity-50"
              style={btnStyle}
              title={t.gifHint}
            >
              {makingGif ? <Loader2 size={13} className="animate-spin" /> : <Film size={13} />} GIF
            </button>
            {recording ? (
              <button type="button" onClick={stopRecording} className="h-9 px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 text-white" style={{ background: "#DA373C" }}>
                <Square size={12} /> {t.stopRec}
              </button>
            ) : (
              <button type="button" onClick={startRecording} className="h-9 px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all hover:brightness-110" style={btnStyle}>
                <Film size={13} /> WebM
              </button>
            )}
            {onUseAsPanelImage && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <button type="button" onClick={exportPngDataUrl} className="h-9 px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 text-white transition-all hover:brightness-110" style={{ background: "#5865F2" }} title={t.usePngHint}>
                  <Sparkles size={13} /> {t.useAsPanel} PNG
                </button>
                <button
                  type="button"
                  disabled={makingGif}
                  onClick={() => exportGif(true)}
                  className="h-9 px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 text-white transition-all hover:brightness-110 disabled:opacity-50"
                  style={{ background: "#248046" }}
                  title={t.useGifHint}
                >
                  <Sparkles size={13} /> {t.useAsPanel} GIF
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* background */}
      <div className="rounded-xl p-3.5 space-y-3.5" style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.025)", border: `1px solid ${colors.border}` }}>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-bold" style={{ color: colors.text }}>{t.background}</span>
          {/* quick light/dark preview */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button type="button" onClick={() => { setBgType("white"); setOverlay(0); }} className="h-8 px-3 rounded-lg text-[11px] font-bold" style={chipStyle(bgType === "white")}>☀️ {t.light}</button>
            <button type="button" onClick={() => { setBgType("dark"); setOverlay(0); }} className="h-8 px-3 rounded-lg text-[11px] font-bold" style={chipStyle(bgType === "dark")}>🌙 {t.dark}</button>
            {(bgType !== "white" && bgType !== "dark") && (
              <button type="button" onClick={() => { setBgType("white"); setBgImageUrl(""); setOverlay(0); setBlur(0); }} className="h-8 px-3 rounded-lg text-[11px] font-bold text-red-400 flex items-center gap-1" style={btnStyle}>
                <Trash2 size={12} /> {t.removeBg}
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" disabled={readOnly} onClick={() => setBgType("color")} className="h-8 px-3 rounded-lg text-[11px] font-bold" style={chipStyle(bgType === "color")}>{t.solid}</button>
          <button type="button" disabled={readOnly} onClick={() => setBgType("gradient")} className="h-8 px-3 rounded-lg text-[11px] font-bold" style={chipStyle(bgType === "gradient")}>{t.gradientBg}</button>
          <button type="button" disabled={readOnly} onClick={() => { if (bgType !== "image") setBgType("image"); }} className="h-8 px-3 rounded-lg text-[11px] font-bold" style={chipStyle(bgType === "image")}>{t.imageBg}</button>
          {bgType === "color" && (
            <label className="h-8 px-2 rounded-lg flex items-center gap-2 text-[11px] font-bold cursor-pointer" style={btnStyle}>
              <input type="color" value={bgColor} disabled={readOnly} onChange={(e) => setBgColor(e.target.value)} className="w-6 h-6 rounded cursor-pointer bg-transparent" />
              <span dir="ltr">{bgColor}</span>
            </label>
          )}
          {bgType === "gradient" && (
            <>
              <label className="h-8 px-2 rounded-lg flex items-center gap-1.5 text-[11px] font-bold cursor-pointer" style={btnStyle}>
                <input type="color" value={bgColor} disabled={readOnly} onChange={(e) => setBgColor(e.target.value)} className="w-6 h-6 rounded cursor-pointer bg-transparent" />
              </label>
              <span className="text-[11px]" style={{ color: colors.sub }}>→</span>
              <label className="h-8 px-2 rounded-lg flex items-center gap-1.5 text-[11px] font-bold cursor-pointer" style={btnStyle}>
                <input type="color" value={bgColor2} disabled={readOnly} onChange={(e) => setBgColor2(e.target.value)} className="w-6 h-6 rounded cursor-pointer bg-transparent" />
              </label>
            </>
          )}
          {bgType === "image" && (
            <>
              <button type="button" disabled={readOnly} onClick={() => fileRef.current?.click()} className="h-8 px-3 rounded-lg text-[11px] font-bold flex items-center gap-1.5" style={btnStyle}>
                <ImagePlus size={13} /> {t.upload}
              </button>
              <div className="flex items-center gap-1.5 h-8 px-2 rounded-lg min-w-0 flex-1 sm:flex-none" style={btnStyle}>
                <Link2 size={12} className="shrink-0" />
                <input
                  dir="ltr"
                  value={/^data:/.test(bgImageUrl) ? "" : bgImageUrl}
                  disabled={readOnly}
                  onChange={(e) => setBgImageUrl(e.target.value)}
                  placeholder="https://…"
                  className="w-32 sm:w-40 bg-transparent outline-none text-[11px] min-w-0"
                  style={{ color: colors.text }}
                />
                {bgImageUrl && (
                  <button type="button" aria-label="clear" onClick={() => setBgImageUrl("")} className="w-5 h-5 rounded flex items-center justify-center hover:bg-red-500/15 shrink-0">
                    <X size={11} className="text-red-400" />
                  </button>
                )}
              </div>
              {/* dedicated upload feedback chip: thumbnail + load state —
                  so a picked file is visibly confirmed, not silent */}
              {bgImageUrl && (
                <div
                  className="h-8 ps-1 pe-2.5 rounded-lg flex items-center gap-2 text-[11px] font-bold max-w-full"
                  style={{
                    border: `1px solid ${bgLoad === "fail" ? "rgba(242,63,67,0.5)" : bgLoad === "ok" ? "rgba(35,165,90,0.5)" : colors.border}`,
                    background: bgLoad === "ok" ? "rgba(35,165,90,0.08)" : bgLoad === "fail" ? "rgba(242,63,67,0.08)" : "transparent",
                    color: colors.text,
                  }}
                >
                  {bgLoadedOk ? (
                    <img src={bgImageUrl} alt="" className="w-6 h-6 rounded object-cover shrink-0" />
                  ) : (
                    <span className="w-6 h-6 rounded shrink-0 flex items-center justify-center" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)" }}>
                      {bgLoad === "loading" ? <Loader2 size={11} className="animate-spin" /> : <AlertTriangle size={11} className="text-red-400" />}
                    </span>
                  )}
                  <span className="truncate">
                    {bgLoad === "loading" ? t.bgLoading : bgLoad === "ok" ? t.bgLoaded : bgLoad === "fail" ? t.bgFailed : ""}
                  </span>
                </div>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => { pickFile(e.target.files?.[0]); e.currentTarget.value = ""; }}
              />
            </>
          )}
        </div>
        {bgType === "image" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between text-[11px] font-bold mb-0.5" style={{ color: colors.text }}>
                <span>{t.overlay}</span>
                <span dir="ltr">{overlay}%</span>
              </div>
              {slider(overlay, 0, 100, setOverlay)}
            </div>
            <div>
              <div className="flex justify-between text-[11px] font-bold mb-0.5" style={{ color: colors.text }}>
                <span>{t.blurLabel}</span>
                <span dir="ltr">{blur}px</span>
              </div>
              {slider(blur, 0, 24, setBlur)}
            </div>
            <div className="flex items-center gap-1.5 sm:col-span-2">
              <button type="button" onClick={() => setTone("dark")} className="h-8 px-3 rounded-lg text-[11px] font-bold" style={chipStyle(tone === "dark")}>🖤 {t.darkTone}</button>
              <button type="button" onClick={() => setTone("light")} className="h-8 px-3 rounded-lg text-[11px] font-bold" style={chipStyle(tone === "light")}>🤍 {t.lightTone}</button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between text-[11px] font-bold mb-0.5" style={{ color: colors.text }}>
                <span>{t.overlay}</span>
                <span dir="ltr">{overlay}%</span>
              </div>
              {slider(overlay, 0, 100, setOverlay)}
            </div>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => setTone("dark")} className="h-8 px-3 rounded-lg text-[11px] font-bold" style={chipStyle(tone === "dark")}>🖤 {t.darkTone}</button>
              <button type="button" onClick={() => setTone("light")} className="h-8 px-3 rounded-lg text-[11px] font-bold" style={chipStyle(tone === "light")}>🤍 {t.lightTone}</button>
            </div>
          </div>
        )}
      </div>

      {/* contrast check */}
      <div className="rounded-xl p-3.5 space-y-3" style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.025)", border: `1px solid ${colors.border}` }}>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-bold flex items-center gap-1.5" style={{ color: colors.text }}>
            🚦 {t.contrast}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFrames((v) => !v)}
              className="h-8 px-3 rounded-lg text-[11px] font-bold"
              style={chipStyle(showFrames)}
            >
              {t.showFrames}
            </button>
            <button
              type="button"
              onClick={autoFix}
              className="h-8 px-3 rounded-lg text-[11px] font-bold flex items-center gap-1.5"
              style={btnStyle}
              title={t.autoFixHint}
            >
              <Wand2 size={12} /> Auto-fix
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px]" style={{ color: colors.sub }}>
          {infos.length === 0 ? (
            <span>…</span>
          ) : allGood ? (
            <span className="text-[#23A55A] font-bold">✅ {t.allGood}</span>
          ) : (
            <>
              {badCount > 0 && <span className="font-bold text-[#F23F43]">❌ {badCount} {t.badItems}</span>}
              {midCount > 0 && <span className="font-bold text-[#F0B232]">⚠️ {midCount} {t.midItems}</span>}
              <span>— {t.suggest}</span>
            </>
          )}
        </div>
        {/* legend */}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10.5px]" style={{ color: colors.sub }}>
          <span>🟢 ≥ 4.5:1</span>
          <span>🟡 3 – 4.5:1</span>
          <span>🔴 &lt; 3:1</span>
          <span className="opacity-70">{t.legendHint}</span>
        </div>
      </div>
    </div>
  );
}

/* ── strings ──────────────────────────────────────────────────────────── */

const AR = {
  speed: "سرعة الحركة",
  pause: "إيقاف",
  play: "تشغيل",
  stopHint: "متوقف",
  export: "تصدير",
  stopRec: "إيقاف التسجيل",
  useAsPanel: "صورة اللوحة",
  gifHint: "GIF متحرك بحلقة لا نهائية — دورة كاملة من التدرج",
  usePngHint: "ارفع لقطة PNG واستخدمها كصورة اللوحة",
  useGifHint: "ارفع GIF متحرك واستخدمه كبنر اللوحة — يتحرك داخل ديسكورد",
  bgLoading: "جارٍ تحميل الخلفية…",
  bgLoaded: "تم تحميل الخلفية",
  bgFailed: "تعذر تحميل الصورة — ارفعها من جهازك",
  background: "الخلفية",
  light: "فاتح",
  dark: "داكن",
  removeBg: "إزالة الخلفية",
  solid: "لون صلب",
  gradientBg: "تدرج خلفية",
  imageBg: "صورة",
  upload: "رفع صورة",
  overlay: "تعتيم/تفتيح الخلفية",
  darkTone: "تعتيم",
  lightTone: "تفتيح",
  blurLabel: "ضباب",
  contrast: "فحص التباين",
  showFrames: "إظهار الإطارات",
  autoFixHint: "اضبط التعتيم تلقائياً لأقرب قيمة تجعل كل العناصر خضراء",
  allGood: "كل العناصر مقروءة بوضوح",
  badItems: "عنصر سيئ",
  midItems: "عنصر متوسط",
  suggest: "جرّب زيادة تعتيم الخلفية أو Auto-fix",
  legendHint: "يُعاد الحساب تلقائياً عند تغيير الخلفية — أخضر مقروء حسب WCAG",
};

const EN = {
  speed: "Animation speed",
  pause: "Pause",
  play: "Play",
  stopHint: "stopped",
  export: "Export",
  stopRec: "Stop recording",
  useAsPanel: "Panel image",
  gifHint: "Animated GIF with a seamless infinite loop — one full gradient cycle",
  usePngHint: "Upload a PNG still and use it as the panel image",
  useGifHint: "Upload an animated GIF banner — it animates inside Discord",
  bgLoading: "Loading background…",
  bgLoaded: "Background loaded",
  bgFailed: "Couldn't load the image — upload it from your device",
  background: "Background",
  light: "Light",
  dark: "Dark",
  removeBg: "Remove background",
  solid: "Solid color",
  gradientBg: "Background gradient",
  imageBg: "Image",
  upload: "Upload",
  overlay: "Overlay (dark/light)",
  darkTone: "Darken",
  lightTone: "Lighten",
  blurLabel: "Blur",
  contrast: "Contrast check",
  showFrames: "Show contrast frames",
  autoFixHint: "Automatically set the overlay to the nearest value that makes every item green",
  allGood: "Every item is readable",
  badItems: "bad",
  midItems: "average",
  suggest: "Try increasing the background darkening or use Auto-fix",
  legendHint: "Recomputed when the background changes — green = readable per WCAG",
};
