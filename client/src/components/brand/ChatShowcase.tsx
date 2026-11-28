"use client";
/* ─────────────────────────────────────────────────────────────────────────
 * ChatShowcase — la vitrine de l'agent DROX sur la page d'accueil.
 *
 * Un faux téléphone "live" : la conversation se joue toute seule (scénario
 * auto-play), montrant exactement ce que fait l'agent —
 *   1. l'utilisateur demande une bannière néon →
 *   2. la barre "Réfléchit…" (chaîne de réflexion) apparaît, puis se replie →
 *   3. le composant ImageGeneration (points animés) génère l'image →
 *   4. l'image finie s'affiche, en vrai, à l'intérieur du même composant.
 * Tout est en français. La maquette est responsive (mobile-first).
 * ───────────────────────────────────────────────────────────────────────── */

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Brain, Check, ChevronDown, Sparkles } from "lucide-react";
import { ImageGeneration } from "@/components/ui/image-generation";

type Phase =
  | { kind: "user" }
  | { kind: "thinking" }
  | { kind: "image" }
  | { kind: "done" };

const USER_PROMPT =
  "Dessine-moi une bannière néon pour ma chaîne gaming";
const IMAGE_PROMPT =
  "A neon banner artwork with a gaming vibe, glowing electric magenta and cyan light trails on a dark background, futuristic bold luminous shapes, ultra-detailed digital art";

/** Auto-playing scenario timing (ms). */
const SCRIPT: Phase[] = [
  { kind: "user" },
  { kind: "thinking" },
  { kind: "image" },
  { kind: "done" },
];

export function ChatShowcase() {
  const [step, setStep] = useState(0);
  const [round, setRound] = useState(0);
  const [thinkingExpanded, setThinkingExpanded] = useState(true);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (step >= SCRIPT.length) {
      // Loop: reset for the next round after a pause on the finished state.
      timer.current = window.setTimeout(() => {
        setStep(0);
        setRound((r) => r + 1);
      }, 5200);
      return () => window.clearTimeout(timer.current!);
    }
    const delays = [1400, 2600, 4200, 5200];
    timer.current = window.setTimeout(
      () => setStep((s) => s + 1),
      delays[step] ?? 2000,
    );
    return () => window.clearTimeout(timer.current!);
  }, [step]);

  const at = (kind: Phase["kind"]) => SCRIPT.findIndex((p) => p.kind === kind);
  const s = (kind: Phase["kind"]) => step >= at(kind) + 1;
  const done = s("done");
  const imageStarted = s("image");

  // Thinking auto-collapses when the answer phase starts.
  useEffect(() => {
    if (imageStarted) setThinkingExpanded(false);
  }, [imageStarted]);

  return (
    <div
      className="relative w-full max-w-[400px] rounded-[28px] border border-transparent bg-[#101014]/90 p-4 shadow-[0_40px_80px_-32px_rgba(0,0,0,0.9)] backdrop-blur-xl sm:p-5"
      dir="ltr"
    >
      {/* header */}
      <div className="mb-4 flex items-center gap-2.5">
        <div className="relative flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#f4a8c8] to-[#e05a9a] text-[#2a0d1a]">
          <Sparkles className="h-4 w-4" />
          <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#101014] bg-emerald-400" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[13.5px] font-semibold text-white">DROX</div>
          <div className="text-[11px] text-white/45">
            {done ? "en ligne — image prête" : "en train d'écrire…"}
          </div>
        </div>
        <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-white/50">
          démo
        </span>
      </div>

      {/* conversation */}
      <div className="flex min-h-[330px] flex-col gap-3">
        {/* user bubble */}
        <AnimatePresence>
          {s("user") && (
            <motion.div
              key="u"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="self-end rounded-2xl rounded-br-md border border-[#e05a9a]/25 bg-[#e05a9a]/10 px-3.5 py-2 text-[13px] leading-relaxed text-white/90"
            >
              {USER_PROMPT}
            </motion.div>
          )}
        </AnimatePresence>

        {/* thinking block (french) */}
        <AnimatePresence>
          {s("thinking") && (
            <motion.div
              key={`t-${round}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="rounded-xl border border-white/8 bg-white/[0.04]"
            >
              <button
                type="button"
                onClick={() => setThinkingExpanded((v) => !v)}
                className="flex w-full items-center gap-2 px-3 py-2"
              >
                <Brain className="h-3.5 w-3.5 shrink-0 text-white/40" />
                <span className="text-[11.5px] text-white/55">
                  {!s("image") ? "Réfléchit…" : `A réfléchi pendant 3 s`}
                </span>
                <ChevronDown
                  className={`ms-auto h-3.5 w-3.5 text-white/30 transition-transform ${
                    thinkingExpanded ? "rotate-180" : ""
                  }`}
                />
              </button>
              <AnimatePresence initial={false}>
                {thinkingExpanded && (
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: "auto" }}
                    exit={{ height: 0 }}
                    className="overflow-hidden border-t border-white/8 px-3 py-2 text-[12px] leading-5 text-white/45"
                  >
                    L'utilisateur veut une bannière néon pour sa chaîne
                    gaming. Je vais générer une image avec un style néon :
                    magenta électrique et cyan sur fond sombre.
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>

        {/* the REAL ImageGeneration component — dither while generating,
            then the actual generated image inside the same frame */}
        <AnimatePresence>
          {imageStarted && (
            <motion.div
              key={`ig-${round}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
            >
              <ImageGeneration
                status={done ? "complete" : "generating"}
                prompt={IMAGE_PROMPT}
                resolution="1024 × 1024"
                statusText={done ? "Image prête" : "Génération de l'image"}
                className="mx-1"
                mediaClassName="rounded-xl"
              >
                {done ? (
                  <img
                    src="/images/showcase-banner.png"
                    alt="Bannière néon générée par l'agent DROX"
                  />
                ) : null}
              </ImageGeneration>
            </motion.div>
          )}
        </AnimatePresence>

        {/* final reply */}
        <AnimatePresence>
          {done && (
            <motion.div
              key={`r-${round}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="text-[13px] leading-relaxed text-white/80"
            >
              Voilà ta bannière ✨ Je peux aussi rédiger un texte, un
              résumé ou une traduction — demande simplement.
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* fake composer (flat field inside one glass card) */}
      <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.045] p-3">
        <div className="flex items-center gap-2">
          <span className="text-[13px] text-white/30">
            Décris ce que tu veux construire…
          </span>
        </div>
        <div className="mt-2.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[10px] text-white/35">
            <span className="h-4 w-4 rounded-full border border-white/15" />
            <span>+</span>
            <span className="ms-1 rounded-full border border-white/10 px-1.5 py-0.5">
              Lite
            </span>
            <span className="rounded-full border border-white/10 px-1.5 py-0.5">
              Low
            </span>
            <span className="rounded-full border border-white/10 px-1.5 py-0.5">
              Fast
            </span>
          </div>
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#f4a8c8] to-[#e05a9a] text-[#2a0d1a]">
            <Check className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </div>
  );
}

export default ChatShowcase;
