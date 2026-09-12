// draw-screen.tsx — the DROX Draw studio.
//
// Pressing "+ → Draw" in the agent composer opens a FULL-SCREEN studio: a
// white sheet of drawing paper. Inside it lives the same aipromptchat input
// frame — whatever the user asks for ("ارسم قطة"), the DROX agent picks up
// a pen (the hand-holding-pen mark) and draws it LIVE on the paper, stroke
// by stroke, with a red LIVE badge, a thinking shimmer and a stroke
// counter — like watching a broadcast. When it's done the sketch stays on
// the paper and can be saved as a PNG or followed by another request.
//
// The drawing engine is fully client-side: a hand-authored sketch library
// (draw-library.ts) of SVG stroke paths in a 100×100 space, revealed with
// normalized dash animation while the pen cursor rides the path via
// getPointAtLength — no network, no wait, pure performance.

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Download, X } from "lucide-react";
import {
  AiPromptInput,
  type AiPromptSendStatus,
} from "@/components/ui/ai-prompt-input";
import { TextShimmer } from "@/components/ui/shimmer-text";
import { useTranslation } from "@/hooks/use-translation";
import { matchSubject, type DrawSubject } from "./draw-library";
import { HandPenCursor, HAND_PEN_NIB } from "./hand-pen-icon";
import droxBrandLogo from "@/pages/drox.png";

type Stage = "idle" | "thinking" | "drawing" | "done";

const PLACEHOLDERS = [
  "ارسم قطة صغيرة",
  "ارسم صاروخاً في الفضاء",
  "ارسم فنجان قهوة",
  "draw a rocket",
  "ارسم بالوناً",
  "draw a smiley face",
] as const;

/** Paper units (100-box) the pen travels per second. */
const PEN_SPEED = 64;
const STROKE_PAUSE_MS = 110;
const TRAVEL_MS = 170;

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function DrawScreen({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { isAr, _ } = useTranslation();
  const [value, setValue] = useState("");
  const [status, setStatus] = useState<AiPromptSendStatus>("idle");
  const [stage, setStage] = useState<Stage>("idle");
  const [subject, setSubject] = useState<DrawSubject | null>(null);
  const [revealed, setRevealed] = useState(0);
  const [size, setSize] = useState(0);

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const runningRef = useRef(false);
  const sizeRef = useRef(0);
  sizeRef.current = size;

  /* ── measure the canvas square ──────────────────────────────────────── */
  useEffect(() => {
    if (!open) return;
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const pad = window.innerWidth < 640 ? 24 : 40;
      setSize(Math.max(0, Math.floor(Math.min(r.width, r.height) - pad)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open]);

  /* ── Esc + body scroll lock (same conventions as the connectors sheet) ─ */
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  const stopEngine = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    for (const t of timersRef.current) window.clearTimeout(t);
    timersRef.current = [];
    runningRef.current = false;
  }, []);

  useEffect(() => {
    if (!open) stopEngine();
  }, [open, stopEngine]);
  useEffect(() => stopEngine, [stopEngine]);

  const penTo = useCallback((ux: number, uy: number) => {
    const el = cursorRef.current;
    if (!el) return;
    const s = sizeRef.current || 1;
    el.style.transform = `translate(${(ux / 100) * s}px, ${(uy / 100) * s}px)`;
  }, []);

  /* ── the live drawing loop ───────────────────────────────────────────── */
  const startEngine = useCallback(
    (spec: DrawSubject) => {
      stopEngine();
      const els = pathRefs.current;
      // Fresh paper: every stroke back to hidden.
      for (const el of els)
        if (el) {
          el.style.strokeDashoffset = "1";
          el.style.visibility = "hidden";
        }
      setRevealed(0);
      setStage("thinking");
      cursorRef.current?.classList.remove("drox-draw-travel");

      if (prefersReducedMotion()) {
        timersRef.current.push(
          window.setTimeout(() => {
            for (const el of els)
              if (el) {
                el.style.strokeDashoffset = "0";
                el.style.visibility = "visible";
              }
            setRevealed(spec.strokes.length);
            setStage("done");
            setStatus("success");
            timersRef.current.push(
              window.setTimeout(() => setStatus("idle"), 900),
            );
          }, 650),
        );
        return;
      }

      timersRef.current.push(
        window.setTimeout(() => {
          setStage("drawing");
          runningRef.current = true;
          let i = 0;
          let phase: "draw" | "pause" | "travel" = "draw";
          let startTs = 0;
          let prog = 0;
          let from = { x: 0, y: 0 };

          const finish = () => {
            runningRef.current = false;
            cursorRef.current?.classList.add("drox-draw-travel"); // lift the pen away
            setStage("done");
            setStatus("success");
            timersRef.current.push(
              window.setTimeout(() => setStatus("idle"), 900),
            );
          };

          const step = (ts: number) => {
            if (!runningRef.current) return;
            const el = pathRefs.current[i];
            if (!el) {
              finish();
              return;
            }
            const L = el.getTotalLength();

            if (phase === "draw") {
              if (!startTs) {
                startTs = ts;
                prog = 0;
                el.style.visibility = "visible"; // ink touches the paper
                const p0 = el.getPointAtLength(0);
                penTo(p0.x, p0.y);
              }
              const dt = (ts - startTs) / 1000;
              prog = Math.min(1, (dt * PEN_SPEED) / Math.max(L, 0.001));
              el.style.strokeDashoffset = String(1 - prog);
              const pt = el.getPointAtLength(prog * L);
              penTo(pt.x, pt.y);
              if (prog >= 1) {
                i += 1;
                setRevealed(i);
                if (i >= spec.strokes.length) {
                  finish();
                  return;
                }
                phase = "pause";
                startTs = ts;
              }
            } else if (phase === "pause") {
              if (ts - startTs >= STROKE_PAUSE_MS) {
                const prev = pathRefs.current[i - 1];
                const next = pathRefs.current[i];
                if (!prev || !next) {
                  finish();
                  return;
                }
                const pe = prev.getPointAtLength(prev.getTotalLength());
                const ns = next.getPointAtLength(0);
                from = { x: pe.x, y: pe.y };
                void ns; // target read fresh each frame during travel
                cursorRef.current?.classList.add("drox-draw-travel");
                phase = "travel";
                startTs = ts;
              }
            } else {
              // travel — pen lifted, glides to the next stroke's start
              const next = pathRefs.current[i];
              const ns = next ? next.getPointAtLength(0) : from;
              const k = Math.min(1, (ts - startTs) / TRAVEL_MS);
              const e = 1 - Math.pow(1 - k, 3);
              penTo(
                from.x + (ns.x - from.x) * e,
                from.y + (ns.y - from.y) * e,
              );
              if (k >= 1) {
                cursorRef.current?.classList.remove("drox-draw-travel");
                phase = "draw";
                startTs = 0;
                prog = 0;
              }
            }
            rafRef.current = requestAnimationFrame(step);
          };
          rafRef.current = requestAnimationFrame(step);
        }, 700),
      );
    },
    [penTo, stopEngine],
  );

  /* ── request → sketch ────────────────────────────────────────────────── */
  function submit(text: string) {
    const command = text.trim();
    if (!command || runningRef.current || stage === "thinking") return;
    const { subject: spec } = matchSubject(command);
    pathRefs.current = new Array(spec.strokes.length).fill(null);
    setSubject(spec);
    setValue("");
    setStatus("loading");
    startEngine(spec);
  }

  /* ── export the finished sketch as a PNG ─────────────────────────────── */
  function savePng() {
    const svg = svgRef.current;
    if (!svg || !subject) return;
    const xml = new XMLSerializer().serializeToString(svg);
    const url = URL.createObjectURL(
      new Blob([xml], { type: "image/svg+xml;charset=utf-8" }),
    );
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = 1200;
      const ctx = c.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = "#FDFDFB";
      ctx.fillRect(0, 0, 1200, 1200);
      ctx.drawImage(img, 0, 0, 1200, 1200);
      URL.revokeObjectURL(url);
      const a = document.createElement("a");
      a.download = `drox-draw-${subject.id}.png`;
      a.href = c.toDataURL("image/png");
      a.click();
    };
    img.src = url;
  }

  const live = stage === "thinking" || stage === "drawing";
  const penSize = Math.round(Math.min(64, Math.max(40, size * 0.13)));
  const total = subject?.strokes.length ?? 0;

  const statusLine = (() => {
    if (stage === "thinking")
      return (
        <TextShimmer as="span" className="text-[12.5px] font-light tracking-tight" duration={1.6}>
          {_("الدروكس يفكر في الرسمة…", "DROX is thinking about the sketch…")}
        </TextShimmer>
      );
    if (stage === "drawing" && subject)
      return (
        <span className="inline-flex items-center gap-2 text-[12.5px] font-light text-[#1F2328]/70">
          <span>
            {_("الدروكس يرسم", "DROX is drawing")}{" "}
            <b className="font-semibold text-[#1F2328]">
              {isAr ? subject.ar : subject.en}
            </b>
          </span>
          <span className="rounded-full bg-black/[0.05] px-2 py-0.5 text-[10.5px] font-medium tabular-nums text-[#1F2328]/60">
            {revealed}/{total}
          </span>
        </span>
      );
    if (stage === "done")
      return (
        <span className="text-[12.5px] font-light text-[#1F2328]/60">
          {_("اكتملت الرسمة — اطلب رسمة أخرى أو احفظها", "Sketch complete — ask for another or save it")}
        </span>
      );
    return (
      <span className="text-[12.5px] font-light text-[#1F2328]/45">
        {_("اكتب ما تريد أن يرسمه الدروكس على الورقة", "Tell DROX what to draw on the paper")}
      </span>
    );
  })();

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          key="drox-draw-studio"
          className="fixed inset-0 z-[90]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          {/* dimmed backdrop behind the paper screen */}
          <div className="absolute inset-0 bg-black/70" onClick={onClose} />

          <style>{`
            .drox-draw-paper {
              background-color: #FDFDFB;
              background-image: radial-gradient(rgba(31,35,40,.085) 1.05px, transparent 1.05px);
              background-size: 24px 24px;
            }
            .drox-draw-cursor { transition: opacity .45s ease; }
            .drox-draw-travel .drox-draw-cursor { opacity: .5; }
            .drox-draw-cursor-active {
              animation: drox-pen-bob .9s ease-in-out infinite;
              transform-origin: ${(HAND_PEN_NIB.x / 24) * 100}% ${(HAND_PEN_NIB.y / 24) * 100}%;
            }
            @keyframes drox-pen-bob {
              0%, 100% { rotate: -3deg; translate: 0 0; }
              50% { rotate: 2.4deg; translate: 0 -1.4px; }
            }
          `}</style>

          {/* the white paper — springs up like an iOS sheet and fills the screen */}
          <motion.div
            initial={{ y: "7%", opacity: 0, scale: 0.985 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: "5%", opacity: 0, scale: 0.99 }}
            transition={{ type: "spring", stiffness: 260, damping: 26 }}
            className="drox-draw-paper absolute inset-0 flex flex-col overflow-hidden text-[#1F2328]"
            dir="ltr"
          >
            {/* top bar — close / identity / live / save */}
            <div className="flex items-center justify-between gap-2 px-3 pt-3 sm:px-5 sm:pt-4">
              <button
                type="button"
                onClick={onClose}
                aria-label={_("إغلاق الاستوديو", "Close studio")}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.08] bg-black/[0.04] text-[#1F2328] transition-colors hover:bg-black/[0.09]"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="flex min-w-0 items-center gap-2.5">
                <img src={droxBrandLogo} alt="DROX" className="h-6 w-6 shrink-0" draggable={false} />
                <span className="truncate text-[13px] font-semibold tracking-wide">
                  {_("استوديو الرسم", "Draw")}
                </span>
                {live ? (
                  <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-red-500 px-2.5 text-[10.5px] font-bold tracking-widest text-white shadow-sm">
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
                    </span>
                    LIVE
                  </span>
                ) : null}
              </div>

              <button
                type="button"
                onClick={savePng}
                disabled={stage !== "done"}
                aria-label={_("حفظ كصورة", "Save as image")}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.08] bg-black/[0.04] text-[#1F2328] transition-colors hover:bg-black/[0.09] disabled:pointer-events-none disabled:opacity-35"
              >
                <Download className="h-4 w-4" />
              </button>
            </div>

            {/* the paper canvas */}
            <div ref={wrapRef} className="relative min-h-0 flex-1">
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="relative" style={{ width: size, height: size }}>
                  <svg
                    ref={svgRef}
                    viewBox="0 0 100 100"
                    width={size}
                    height={size}
                    className="absolute inset-0"
                  >
                    {(subject?.strokes ?? []).map((d, i) => (
                      <path
                        key={`${subject?.id}-${i}`}
                        ref={(el) => {
                          pathRefs.current[i] = el;
                        }}
                        d={d}
                        fill="none"
                        stroke="#23272E"
                        strokeWidth={1.2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        pathLength={1}
                        style={{
                          strokeDasharray: 1,
                          strokeDashoffset: 1,
                          visibility: "hidden",
                        }}
                      />
                    ))}
                  </svg>

                  {/* the agent's pen — hand holding a pen riding the strokes */}
                  <div
                    ref={cursorRef}
                    className="pointer-events-none absolute left-0 top-0 z-10 will-change-transform"
                    style={{ opacity: stage === "idle" || stage === "done" ? 0 : 1 }}
                  >
                    <div
                      style={{
                        width: penSize,
                        height: penSize,
                        marginLeft: -(HAND_PEN_NIB.x / 24) * penSize,
                        marginTop: -(HAND_PEN_NIB.y / 24) * penSize,
                      }}
                    >
                      <HandPenCursor size={penSize} active={stage === "drawing"} />
                    </div>
                  </div>

                  {/* empty paper hint */}
                  {stage === "idle" && !subject ? (
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 text-center">
                      <HandPenCursor size={54} className="opacity-25" />
                      <p className="max-w-[240px] text-[13px] font-light leading-relaxed text-[#1F2328]/45">
                        {_("ورقة الدروكس البيضاء — اطلب منه أي رسمة وسيمسك القلم ويرسمها أمامك مباشرة", "DROX's blank paper — ask for anything and watch the agent pick up the pen and draw it live")}
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            {/* status + the aipromptchat input frame */}
            <div className="px-4 pb-5 pt-1 sm:px-6 sm:pb-6">
              <div className="mx-auto w-full max-w-2xl space-y-2">
                <div className="flex min-h-[18px] items-center justify-center text-center">
                  {statusLine}
                </div>
                <AiPromptInput
                  value={value}
                  onChange={setValue}
                  onSubmit={(v) => submit(v)}
                  status={status}
                  placeholders={PLACEHOLDERS}
                  minRows={1}
                  maxRows={4}
                  showActions={false}
                  showModelSelector={false}
                  aria-label="DROX Draw prompt"
                />
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
