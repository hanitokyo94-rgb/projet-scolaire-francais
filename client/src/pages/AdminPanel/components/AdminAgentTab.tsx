import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ArrowUp, Sparkles } from "lucide-react";
import { apiFetch } from "../hooks/core";

/* ── Admin Agent overview ────────────────────────────────────────────────
   Premium dark AI-operator console: headline, glass prompt box with
   suggestion chips and a rounded-square arrow submit. Commands are executed
   for real by /api/admin/agent/command (plans, pricing, blog, docs, codes). */

type Step = { fn: string; label: string; status: "done" | "error"; error?: string };

type Turn =
  | { role: "user"; text: string }
  | { role: "agent"; text: string; steps: Step[]; error?: string };

const SUGGESTIONS: { label: string; command: string }[] = [
  {
    label: "User management",
    command: "أعرض لي أحدث المستخدمين المسجلين في المنصة مع خططهم",
  },
  {
    label: "Analytics dashboard",
    command: "لخّص لي حالة المنصة: الخطط وباقات الشحن وأكواد الخصم الحالية",
  },
  {
    label: "Settings panel",
    command: "أعرض لي إعدادات تكوين الفوترة الحالية",
  },
  {
    label: "Role permissions",
    command: "أعرض لي الخطط الحالية ومزايا كل خطة",
  },
  {
    label: "Plans & pricing",
    command: "عدّل خطة PRO: اجعل السعر الشهري 9$ وأضف ميزة \"أولوية الدعم\"",
  },
  {
    label: "Add a blog post",
    command: "ضيف مقال جديد في المدونة عن أهمية حماية سيرفرات ديسكورد من الرايد",
  },
  {
    label: "New docs article",
    command: "ضيف مستند جديد في صفحة /docs يشرح كيفية إعداد نظام الحماية خطوة بخطوة",
  },
];

function renderInlineMd(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={i} className="font-semibold text-white">{part.slice(2, -2)}</strong>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

function AgentStepChip({ step }: { step: Step }) {
  const done = step.status === "done";
  return (
    <span
      dir="ltr"
      title={step.error || step.fn}
      className={
        done
          ? "inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/[0.08] px-2.5 py-1 text-[10.5px] font-medium text-emerald-200/90"
          : "inline-flex items-center gap-1.5 rounded-full border border-red-400/25 bg-red-400/[0.08] px-2.5 py-1 text-[10.5px] font-medium text-red-300/90"
      }
    >
      <span className="text-[9px]">{done ? "✓" : "✕"}</span>
      {step.label}
    </span>
  );
}

export function AdminAgentTab() {
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [turns, busy]);

  async function send(cmd?: string) {
    const command = (cmd ?? input).trim();
    if (!command || busy) return;
    setInput("");
    setTurns((t) => [...t, { role: "user", text: command }]);
    setBusy(true);
    try {
      const res = await apiFetch("/api/admin/agent/command", {
        method: "POST",
        body: JSON.stringify({ command }),
      });
      setTurns((t) => [
        ...t,
        {
          role: "agent",
          text: res.reply || res.error || "تم.",
          steps: res.steps || [],
          error: res.ok ? undefined : res.error,
        },
      ]);
    } catch (e: any) {
      setTurns((t) => [...t, { role: "agent", text: e?.message || "Request failed", steps: [], error: true }]);
    } finally {
      setBusy(false);
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  return (
    <div
      dir="ltr"
      className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#050506]"
      style={{
        backgroundImage:
          "radial-gradient(90% 55% at 50% -12%, rgba(16,185,129,0.13), transparent 62%), radial-gradient(60% 40% at 85% 110%, rgba(16,185,129,0.05), transparent 60%)",
      }}
    >
      <div className="px-5 py-10 sm:px-10 sm:py-14 md:px-14">
        {/* ── Hero ── */}
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-1.5 text-[11px] font-medium tracking-[0.22em] text-white/55">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
            </span>
            ADMIN AGENT
          </span>

          <h1 className="mt-6 text-4xl font-semibold leading-[1.15] tracking-tight text-white sm:text-5xl md:text-[54px]">
            Build your{" "}
            <span className="bg-gradient-to-r from-[#6EE7B7] via-[#34D399] to-[#10B981] bg-clip-text text-transparent">
              admin dashboard
            </span>
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-[15px] leading-relaxed text-white/50 sm:text-base">
            Describe what you want and our AI agent will generate a complete admin dashboard for you.
          </p>

          <p dir="auto" className="mt-3 text-[12.5px] text-white/35">
            ينفّذ فعلياً: الخطط والأسعار · مقالات المدونة · مستندات الدليل · أكواد الخصم · باقات الشحن · إعدادات الفوترة
          </p>
        </div>

        {/* ── Prompt box ── */}
        <div className="mx-auto mt-10 max-w-3xl">
          <div className="rounded-[28px] border border-white/[0.14] bg-white/[0.045] p-4 shadow-[0_24px_90px_-36px_rgba(16,185,129,0.4)] backdrop-blur-xl sm:p-5">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              dir="auto"
              rows={3}
              placeholder="Describe what you want to build or paste..."
              className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-white outline-none placeholder:text-white/30"
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s.label}
                    onClick={() => send(s.command)}
                    disabled={busy}
                    className="whitespace-nowrap rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[11.5px] text-white/55 transition-colors hover:border-emerald-400/40 hover:bg-emerald-400/[0.07] hover:text-white disabled:pointer-events-none disabled:opacity-40"
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <button
                onClick={() => send()}
                disabled={busy || !input.trim()}
                aria-label="Send"
                className="ms-auto grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-emerald-300 to-emerald-500 text-white shadow-[0_8px_24px_-8px_rgba(16,185,129,0.6)] transition-all hover:brightness-110 active:scale-95 disabled:pointer-events-none disabled:opacity-35"
              >
                <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.4} />
              </button>
            </div>
          </div>

          <p className="mt-3 text-center text-[11px] text-white/30">
            Enter to send · Shift+Enter for a new line · the agent executes for real
          </p>
        </div>

        {/* ── Transcript ── */}
        {turns.length > 0 && (
          <div className="mx-auto mt-10 max-w-3xl space-y-5">
            {turns.map((turn, i) =>
              turn.role === "user" ? (
                <div key={i} className="flex justify-end">
                  <div
                    dir="auto"
                    className="max-w-[85%] rounded-2xl border border-white/10 bg-white/[0.07] px-4 py-2.5 text-[14px] leading-relaxed text-white/90"
                  >
                    {turn.text}
                  </div>
                </div>
              ) : (
                <div key={i} className="flex justify-start">
                  <div className="w-full rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                      <span className="text-[10px] font-semibold tracking-[0.2em] text-emerald-300/80">
                        ADMIN AGENT
                      </span>
                    </div>

                    {turn.steps.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {turn.steps.map((s, j) => (
                          <AgentStepChip key={j} step={s} />
                        ))}
                      </div>
                    )}

                    <p
                      dir="auto"
                      className={
                        turn.error
                          ? "mt-2.5 whitespace-pre-wrap text-[14px] leading-relaxed text-red-300"
                          : "mt-2.5 whitespace-pre-wrap text-[14px] leading-relaxed text-white/80"
                      }
                    >
                      {turn.error ? turn.text : renderInlineMd(turn.text)}
                    </p>
                  </div>
                </div>
              )
            )}

            {busy && (
              <div className="flex justify-start">
                <div className="w-full rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                    <span className="text-[10px] font-semibold tracking-[0.2em] text-emerald-300/80">
                      ADMIN AGENT
                    </span>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-400/80 [animation-delay:0ms]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-400/80 [animation-delay:120ms]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-400/80 [animation-delay:240ms]" />
                    <span dir="auto" className="ms-1 text-[13px] text-white/45">
                      الوكيل ينفّذ الأمر...
                    </span>
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>
    </div>
  );
}
