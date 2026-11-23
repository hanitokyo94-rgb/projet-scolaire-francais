// Gradient Showcase — the animated canvas + its full control panel.
// Canvas top (wide banner proportions — fills width up to the cap), controls below:
// speed, play/pause, backgrounds (upload / URL / solid / gradient), overlay
// tone+strength, blur, contrast frames toggle, Auto-fix, light/dark quick
// preview. NO save buttons: every tweak AUTO-SAVES (debounced) — the panel
// banner is re-exported (animated GIF, PNG fallback) and uploaded together
// with the design, then a "changes saved" toast + a status pill on the
// canvas confirm it. Uploaded backgrounds go to the server, so the whole
// design survives a refresh or leaving and coming back.
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle, Check, ImagePlus, Link2, Loader2, Pause, Play,
  Trash2, Wand2, X,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

import type { ShowcaseDesign } from "@shared/config/color-roles-defaults";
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
  /** Persisted showcase design (guild config) — the initial canvas state. */
  design?: Partial<ShowcaseDesign>;
  /** AUTO-SAVE sink: called (debounced after the last tweak) with the full
   *  design + the freshly exported banner. Must persist to the server and
   *  resolve true on success. `image` is null when the export failed. */
  onAutoSave?: (
    design: ShowcaseDesign,
    image: { data: string | Blob; filename: string } | null,
  ) => Promise<boolean>;
  /** Upload a picked background file to the server — resolves its URL
   *  (null = upload failed → session-only data-URL fallback). */
  onUploadBg?: (file: File) => Promise<string | null>;
}

type Tone = "dark" | "light";

const clampNum = (v: unknown, min: number, max: number, dflt: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : dflt;
};
const isHex = (v: unknown, dflt: string): string =>
  typeof v === "string" && /^#[0-9A-Fa-f]{6}$/.test(v) ? v : dflt;

export function GradientShowcase({
  gradients,
  colors,
  isDark,
  isAr,
  readOnly,
  design,
  onAutoSave,
  onUploadBg,
}: GradientShowcaseProps) {
  const t = isAr ? AR : EN;

  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<ShowcaseEngine | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  /* initial knob values come from the persisted design — the page only
     mounts this component after the guild config has loaded */
  const d0 = design ?? {};
  const [speed, setSpeed] = useState(clampNum(d0.speed, 0, 200, 60));
  const [playing, setPlaying] = useState(true);
  const [bgType, setBgType] = useState<BgType>(
    ["white", "dark", "color", "gradient", "image"].includes(String(d0.bgType))
      ? (d0.bgType as BgType)
      : "white",
  );
  const [bgColor, setBgColor] = useState(isHex(d0.bgColor, "#FFFFFF"));
  const [bgColor2, setBgColor2] = useState(isHex(d0.bgColor2, "#1B1B1E"));
  const [bgImageUrl, setBgImageUrl] = useState(typeof d0.bgImageUrl === "string" ? d0.bgImageUrl : "");
  const [overlay, setOverlay] = useState(clampNum(d0.overlay, 0, 100, 0));
  const [tone, setTone] = useState<Tone>(d0.tone === "light" ? "light" : "dark");
  const [blur, setBlur] = useState(clampNum(d0.blur, 0, 24, 0));
  // Contrast pills ("2.5:1") stay OFF unless explicitly requested — they
  // clutter the banner under every gradient name.
  const [showFrames, setShowFrames] = useState(d0.showFrames === true);
  // auto-save status: idle | saving | ok | fail — shown as a pill on the canvas
  const [saveState, setSaveState] = useState<"idle" | "saving" | "ok" | "fail">("idle");
  const [uploadingBg, setUploadingBg] = useState(false);
  const [contrast, setContrast] = useState<Map<number, ContrastInfo>>(new Map());
  // Background image load feedback: idle | loading | ok | fail
  const [bgLoad, setBgLoad] = useState<"idle" | "loading" | "ok" | "fail">("idle");
  const [bgLoadedOk, setBgLoadedOk] = useState(false);
  const { toast } = useToast();

  /* snapshot of every visual knob that shapes the exported banner */
  const buildSnapshot = () =>
    JSON.stringify({ gradients, speed, bgType, bgColor, bgColor2, bgImageUrl, overlay, tone, blur, showFrames });
  const savedRef = useRef<string | null>(null);
  if (savedRef.current === null) savedRef.current = buildSnapshot();
  const markSaved = () => {
    savedRef.current = buildSnapshot();
  };

  /* plain refs the auto-save pipeline relies on — they survive the unmount
     flush (React detaches JSX refs + state is gone, these are not) */
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const saveTimer = useRef<number | null>(null);
  const savingRef = useRef(false);
  const pendingRef = useRef(false);
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;
  const dirtyRef = useRef(false);
  dirtyRef.current = buildSnapshot() !== savedRef.current;
  const runAutoSaveRef = useRef<() => Promise<void>>();
  const onAutoSaveRef = useRef(onAutoSave);
  onAutoSaveRef.current = onAutoSave;
  const onUploadBgRef = useRef(onUploadBg);
  onUploadBgRef.current = onUploadBg;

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
      bgImgRef.current = null;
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
        bgImgRef.current = img;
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

  /* picked background files are UPLOADED to the server (via onUploadBg) so
     the design survives a refresh; only if the upload fails do we fall back
     to a session-only data-URL (never persisted) so the visit still works */
  const pickFile = async (file: File | undefined | null) => {
    if (!file) return;
    setBgType("image");
    setUploadingBg(true);
    try {
      const url = await onUploadBgRef.current?.(file);
      if (!url) throw new Error("upload failed");
      setBgImageUrl(url);
    } catch {
      const reader = new FileReader();
      reader.onload = () => setBgImageUrl(String(reader.result || ""));
      reader.readAsDataURL(file);
      toast({ variant: "destructive", title: t.bgUploadFailTitle, description: t.bgUploadFailDesc });
    } finally {
      setUploadingBg(false);
    }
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

  /* ── AUTO-SAVE — no save buttons anywhere: every tweak schedules a save
     ~1.3s after the last change. The save re-exports the banner (animated
     GIF, PNG fallback), uploads it and persists the design via onAutoSave,
     then a toast + the status pill on the canvas confirm it. */
  const exportGifBlob = async (): Promise<Blob> => {
    const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
    const st: ShowcaseState = { ...stateRef.current, showFrames: false };
    // Render at a fixed width (banner-friendly, keeps the GIF small).
    const w = Math.min(SHOWCASE_MAX_WIDTH, 820);
    const scratch = document.createElement("canvas");
    scratch.width = w;
    scratch.height = 10;
    const sctx = scratch.getContext("2d", { willReadFrequently: true });
    if (!sctx) throw new Error("no 2d context");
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
      renderFrame(sctx, st, layout, bgImgRef.current, phase, new Map());
      // Throws SecurityError on a CORS-tainted canvas (external background).
      const data = sctx.getImageData(0, 0, w, layout.height).data;
      const palette = quantize(data, 256);
      const index = applyPalette(data, palette);
      gif.writeFrame(index, w, layout.height, { palette, delay });
    }
    gif.finish();
    return new Blob([gif.bytes()], { type: "image/gif" });
  };

  const runAutoSave = async () => {
    const cb = onAutoSaveRef.current;
    if (!cb || readOnlyRef.current) return;
    if (savingRef.current) {
      pendingRef.current = true; // rerun with the latest state after this one
      return;
    }
    savingRef.current = true;
    setSaveState("saving");
    const st = stateRef.current;
    const designNow: ShowcaseDesign = {
      speed: st.speed,
      bgType: st.bg.type,
      bgColor: st.bg.color,
      bgColor2: st.bg.color2,
      // data: URLs are session-only — the shared config never stores them
      bgImageUrl: /^data:/i.test(st.bg.imageUrl) ? "" : st.bg.imageUrl,
      overlay: st.overlay,
      tone: st.overlayTone,
      blur: st.blur,
      showFrames: st.showFrames,
    };
    let image: { data: string | Blob; filename: string } | null = null;
    let tainted = false;
    try {
      image = { data: await exportGifBlob(), filename: "color-showcase.gif" };
    } catch {
      tainted = true;
      // PNG fallback from the live canvas — same taint rules, but cheap
      const canvas = canvasRef.current;
      if (canvas) {
        try {
          image = { data: canvas.toDataURL("image/png"), filename: "color-showcase.png" };
          tainted = false;
        } catch {
          image = null;
        }
      }
    }
    let ok = false;
    try {
      ok = (await cb(designNow, image)) === true;
    } catch {
      ok = false;
    }
    savingRef.current = false;
    if (ok) {
      markSaved();
      setSaveState("ok");
      toast({ title: t.autoSavedToast, description: t.autoSavedToastDesc });
      if (pendingRef.current) {
        pendingRef.current = false;
        void runAutoSave();
      }
    } else {
      pendingRef.current = false;
      setSaveState("fail");
      toast(
        tainted
          ? { variant: "destructive", title: t.exportFailTitle, description: t.exportFailDesc }
          : { variant: "destructive", title: t.saveFailTitle, description: t.saveFailDesc },
      );
    }
  };
  runAutoSaveRef.current = runAutoSave;

  /* any visual knob change → (re)schedule the auto-save; the mount run and
     no-op changes are filtered by the saved-snapshot comparison */
  useEffect(() => {
    if (!onAutoSaveRef.current || readOnlyRef.current) return;
    if (buildSnapshot() === savedRef.current) return;
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => void runAutoSaveRef.current?.(), 1300);
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gradients, speed, bgType, bgColor, bgColor2, bgImageUrl, overlay, tone, blur, showFrames]);

  /* "saved ✓" pill fades back out */
  useEffect(() => {
    if (saveState !== "ok") return;
    const id = window.setTimeout(() => setSaveState("idle"), 2600);
    return () => window.clearTimeout(id);
  }, [saveState]);

  /* unmount flush (tab switch / leave): run a pending save fire-and-forget —
     safe after React detached the JSX refs because the exporter works from
     plain refs (stateRef/bgImgRef) and its own offscreen canvas */
  useEffect(() => {
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      if (dirtyRef.current) void runAutoSaveRef.current?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      {/* canvas — capped poster width, centered, with the auto-save pill */}
      <div className="w-full flex justify-center">
        <div
          className="relative rounded-2xl overflow-hidden w-full"
          style={{ maxWidth: SHOWCASE_MAX_WIDTH, border: `1px solid ${colors.border}`, background: isDark ? "#141416" : "#FFFFFF" }}
        >
          <canvas ref={canvasRef} className="block w-full max-w-full" />
          {saveState !== "idle" && (
            <div className="absolute top-3 end-3 z-10 pointer-events-none">
              <div
                className="h-8 px-3 rounded-lg flex items-center gap-1.5 text-[11px] font-bold shadow-lg"
                style={{
                  background: isDark ? "rgba(20,20,22,0.85)" : "rgba(255,255,255,0.92)",
                  border:
                    saveState === "ok"
                      ? "1px solid rgba(35,165,90,0.6)"
                      : saveState === "fail"
                        ? "1px solid rgba(242,63,67,0.6)"
                        : "1px solid rgba(88,101,242,0.6)",
                  color: saveState === "ok" ? "#23A55A" : saveState === "fail" ? "#F23F43" : "#5865F2",
                }}
              >
                {saveState === "saving" ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : saveState === "ok" ? (
                  <Check size={12} />
                ) : (
                  <AlertTriangle size={12} />
                )}
                {saveState === "saving" ? t.autoSaving : saveState === "ok" ? t.autoSaved : t.autoSaveFail}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* motion */}
      <div className="rounded-xl p-3.5" style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.025)", border: `1px solid ${colors.border}` }}>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-xs font-bold" style={{ color: colors.text }}>{t.speed}</span>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="h-8 px-3 rounded-[10px] text-xs font-bold flex items-center gap-1.5"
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

      {/* background */}
      <div className="rounded-xl p-3.5 space-y-3.5" style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.025)", border: `1px solid ${colors.border}` }}>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-bold" style={{ color: colors.text }}>{t.background}</span>
          {/* quick light/dark preview */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button type="button" onClick={() => { setBgType("white"); setOverlay(0); }} className="h-8 px-3 rounded-[10px] text-[11px] font-bold" style={chipStyle(bgType === "white")}>☀️ {t.light}</button>
            <button type="button" onClick={() => { setBgType("dark"); setOverlay(0); }} className="h-8 px-3 rounded-[10px] text-[11px] font-bold" style={chipStyle(bgType === "dark")}>🌙 {t.dark}</button>
            {(bgType !== "white" && bgType !== "dark") && (
              <button type="button" onClick={() => { setBgType("white"); setBgImageUrl(""); setOverlay(0); setBlur(0); }} className="h-8 px-3 rounded-[10px] text-[11px] font-bold text-red-400 flex items-center gap-1" style={btnStyle}>
                <Trash2 size={12} /> {t.removeBg}
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" disabled={readOnly} onClick={() => setBgType("color")} className="h-8 px-3 rounded-[10px] text-[11px] font-bold" style={chipStyle(bgType === "color")}>{t.solid}</button>
          <button type="button" disabled={readOnly} onClick={() => setBgType("gradient")} className="h-8 px-3 rounded-[10px] text-[11px] font-bold" style={chipStyle(bgType === "gradient")}>{t.gradientBg}</button>
          <button type="button" disabled={readOnly} onClick={() => { if (bgType !== "image") setBgType("image"); }} className="h-8 px-3 rounded-[10px] text-[11px] font-bold" style={chipStyle(bgType === "image")}>{t.imageBg}</button>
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
              <button type="button" disabled={readOnly || uploadingBg} onClick={() => fileRef.current?.click()} className="h-8 px-3 rounded-[10px] text-[11px] font-bold flex items-center gap-1.5 disabled:opacity-50" style={btnStyle}>
                {uploadingBg ? <Loader2 size={13} className="animate-spin" /> : <ImagePlus size={13} />} {t.upload}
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
                  <button type="button" aria-label="clear" onClick={() => setBgImageUrl("")} className="w-5 h-5 rounded-[10px] flex items-center justify-center hover:bg-red-500/15 shrink-0">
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
              <button type="button" onClick={() => setTone("dark")} className="h-8 px-3 rounded-[10px] text-[11px] font-bold" style={chipStyle(tone === "dark")}>🖤 {t.darkTone}</button>
              <button type="button" onClick={() => setTone("light")} className="h-8 px-3 rounded-[10px] text-[11px] font-bold" style={chipStyle(tone === "light")}>🤍 {t.lightTone}</button>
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
              <button type="button" onClick={() => setTone("dark")} className="h-8 px-3 rounded-[10px] text-[11px] font-bold" style={chipStyle(tone === "dark")}>🖤 {t.darkTone}</button>
              <button type="button" onClick={() => setTone("light")} className="h-8 px-3 rounded-[10px] text-[11px] font-bold" style={chipStyle(tone === "light")}>🤍 {t.lightTone}</button>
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
              className="h-8 px-3 rounded-[10px] text-[11px] font-bold"
              style={chipStyle(showFrames)}
            >
              {t.showFrames}
            </button>
            <button
              type="button"
              onClick={autoFix}
              className="h-8 px-3 rounded-[10px] text-[11px] font-bold flex items-center gap-1.5"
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
  autoSaving: "جارٍ حفظ التغييرات…",
  autoSaved: "تم الحفظ",
  autoSaveFail: "تعذر الحفظ",
  autoSavedToast: "تم حفظ التغييرات تلقائياً",
  autoSavedToastDesc: "تحديث صورة البانل بالتصميم الجديد",
  saveFailTitle: "تعذر حفظ التغييرات",
  saveFailDesc: "تحقق من الاتصال ثم عدّل أي خيار مرة أخرى لإعادة المحاولة",
  exportFailTitle: "تعذر توليد الصورة — الخلفية من رابط خارجي",
  exportFailDesc: "ارفع الخلفية من جهازك (زر رفع صورة) — الروابط الخارجية بدون CORS لا يمكن تصديرها.",
  bgUploadFailTitle: "تعذر رفع الخلفية إلى السيرفر",
  bgUploadFailDesc: "ستُعرض مؤقتاً في هذه الجلسة فقط ولن تظهر بعد تحديث الصفحة",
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
  autoSaving: "Saving…",
  autoSaved: "Saved",
  autoSaveFail: "Save failed",
  autoSavedToast: "Changes saved automatically",
  autoSavedToastDesc: "The panel banner was updated with your new design",
  saveFailTitle: "Couldn't save your changes",
  saveFailDesc: "Check the connection, then tweak any option again to retry",
  exportFailTitle: "Couldn't generate the image — external background",
  exportFailDesc: "Upload the background from your device — external URLs without CORS can't be exported.",
  bgUploadFailTitle: "Couldn't upload the background",
  bgUploadFailDesc: "It will be shown for this session only and won't survive a page refresh",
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
