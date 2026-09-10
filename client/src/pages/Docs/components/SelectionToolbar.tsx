import { useEffect, useRef, useState, useCallback } from "react";
import { Copy, CheckCircle2, Sparkles } from "@/components/ui/glass-icons";

/* ── Docs selection toolbar ────────────────────────────────────────
   Select any text in the docs → a floating glass toolbar appears with:
   • نسخ — copy the raw selection
   • ChatGPT / Claude / Gemini — sends the passage to the AI with a
     pre-written "explain this Drox docs passage" prompt.
   ChatGPT + Claude accept ?q= prefill; Gemini has no prefill param so
   the prompt is copied to the clipboard instead (with a toast). */

type AiTarget = "chatgpt" | "claude" | "gemini";

const EXPLAIN_PROMPT = (text: string, isAr: boolean) =>
  isAr
    ? `أنا أقرأ مستندات Drox (بوت ديسكورد). اشرح لك المقتبس التالي بطريقة مبسطة وواضحة، مع مثال عملي إن أمكن، وبالعربية:\n\n"""\n${text}\n"""`
    : `I'm reading the Drox (Discord bot) documentation. Explain the following passage in simple, clear terms with a practical example if possible:\n\n"""\n${text}\n"""`;

const AI_LINKS: Record<AiTarget, (q: string) => string> = {
  chatgpt: (q) => `https://chatgpt.com/?q=${encodeURIComponent(q)}`,
  claude: (q) => `https://claude.ai/new?q=${encodeURIComponent(q)}`,
  gemini: () => `https://gemini.google.com/app`,
};

const AI_META: Record<AiTarget, { label: string; badge: string; hue: string }> = {
  chatgpt: { label: "ChatGPT", badge: "G", hue: "#10A37F" },
  claude: { label: "Claude", badge: "C", hue: "#D97757" },
  gemini: { label: "Gemini", badge: "G", hue: "#4285F4" },
};

export function SelectionToolbar({ isAr, dark }: { isAr: boolean; dark: boolean }) {
  const [pos, setPos] = useState<{ x: number; y: number; above: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number>(0);
  const barRef = useRef<HTMLDivElement>(null);
  const selRef = useRef<{ text: string; rect: DOMRect } | null>(null);

  const hide = useCallback(() => {
    setPos(null);
    selRef.current = null;
    setCopied(false);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const sync = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
      if (!barRef.current?.matches(":hover")) hide();
      return;
    }
    const node = sel.anchorNode;
    const el = node?.nodeType === 1 ? (node as Element) : node?.parentElement;
    // only inside the docs main content column
    if (!el || !el.closest("main")) {
      if (!barRef.current?.matches(":hover")) hide();
      return;
    }
    const text = sel.toString().trim();
    if (text.length < 2) {
      if (!barRef.current?.matches(":hover")) hide();
      return;
    }
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    selRef.current = { text, rect };
    setCopied(false);
    setPos({
      x: Math.min(Math.max(rect.left + rect.width / 2, 130), window.innerWidth - 130),
      y: rect.top,
      above: rect.top > 76,
    });
  }, [hide]);

  useEffect(() => {
    const onUp = () => window.setTimeout(sync, 0);
    document.addEventListener("mouseup", onUp);
    document.addEventListener("touchend", onUp);
    document.addEventListener("selectionchange", onUp);
    window.addEventListener("scroll", hide, { passive: true });
    window.addEventListener("keydown", (e) => e.key === "Escape" && hide());
    return () => {
      document.removeEventListener("mouseup", onUp);
      document.removeEventListener("touchend", onUp);
      document.removeEventListener("selectionchange", onUp);
      window.removeEventListener("scroll", hide);
    };
  }, [sync, hide]);

  const copyText = async (t: string) => {
    try {
      await navigator.clipboard.writeText(t);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = t;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
  };

  const onCopy = async () => {
    if (!selRef.current) return;
    await copyText(selRef.current.text);
    setCopied(true);
    window.setTimeout(hide, 700);
  };

  const onSendAi = async (target: AiTarget) => {
    if (!selRef.current) return;
    const prompt = EXPLAIN_PROMPT(selRef.current.text, isAr);
    if (target === "gemini") {
      await copyText(prompt);
      showToast(isAr ? "تم نسخ النص — الصقه في محادثة Gemini" : "Prompt copied — paste it into Gemini");
    }
    window.open(AI_LINKS[target](prompt), "_blank", "noopener,noreferrer");
    hide();
  };

  const surface = dark
    ? { bg: "rgba(18,18,20,0.92)", border: "rgba(255,255,255,0.14)", shadow: "0 12px 40px rgba(0,0,0,0.55)" }
    : { bg: "rgba(255,255,255,0.94)", border: "rgba(0,0,0,0.12)", shadow: "0 12px 40px rgba(0,0,0,0.18)" };

  return (
    <>
      {pos && (
        <div
          ref={barRef}
          onMouseDown={(e) => e.preventDefault()}
          className="fixed z-[90] flex items-center gap-1 rounded-xl px-1.5 py-1.5"
          dir={isAr ? "rtl" : "ltr"}
          style={{
            left: pos.x,
            top: pos.above ? pos.y - 54 : pos.y + 30,
            transform: "translateX(-50%)",
            background: surface.bg,
            border: `1px solid ${surface.border}`,
            boxShadow: surface.shadow,
            backdropFilter: "blur(18px) saturate(1.5)",
            WebkitBackdropFilter: "blur(18px) saturate(1.5)",
          }}
        >
          <button
            onClick={onCopy}
            className="flex items-center gap-1.5 rounded-lg px-2.5 h-8 text-[12px] font-semibold transition-colors hover:bg-white/10"
            style={{ color: copied ? "#22C55E" : "inherit" }}
          >
            {copied ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? (isAr ? "تم النسخ" : "Copied") : isAr ? "نسخ" : "Copy"}
          </button>
          <span className="w-px h-5 mx-0.5" style={{ background: surface.border }} />
          {(Object.keys(AI_META) as AiTarget[]).map((t) => {
            const meta = AI_META[t];
            return (
              <button
                key={t}
                onClick={() => onSendAi(t)}
                title={isAr ? `أرسل إلى ${meta.label} ليشرح لك` : `Send to ${meta.label} for an explanation`}
                className="flex items-center gap-1.5 rounded-lg px-2 h-8 text-[12px] font-semibold transition-colors hover:bg-white/10"
                style={{ color: "inherit" }}
              >
                <span
                  className="w-4.5 h-4.5 w-[18px] h-[18px] rounded-md flex items-center justify-center text-[10px] font-black"
                  style={{ background: `${meta.hue}26`, color: meta.hue, border: `1px solid ${meta.hue}55` }}
                >
                  {meta.badge}
                </span>
                {meta.label}
                <Sparkles className="w-3 h-3 opacity-50" />
              </button>
            );
          })}
        </div>
      )}
      {toast && (
        <div
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[95] rounded-xl px-4 py-2.5 text-[13px] font-semibold"
          style={{
            background: surface.bg,
            border: `1px solid ${surface.border}`,
            boxShadow: surface.shadow,
            color: "var(--docs-text, inherit)",
            backdropFilter: "blur(16px)",
          }}
        >
          {toast}
        </div>
      )}
    </>
  );
}
