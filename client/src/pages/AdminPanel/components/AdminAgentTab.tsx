import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useSearch } from "wouter";
import {
  AiPromptInput,
  type AiPromptSendStatus,
} from "@/components/ui/ai-prompt-input";
import { apiFetch } from "../hooks/core";
import {
  appendAgentTurn,
  createAgentChat,
  getAgentChat,
  useAgentChatsVersion,
  type AgentStep,
  type AgentTurn,
} from "../agent-chats";
import droxBrandLogo from "@/pages/drox.png";

/* ── Admin Agent chat ────────────────────────────────────────────────────
   A full-screen, chrome-free AI chat page that follows the dashboard
   background/theme tokens (no fixed dark card, no glow, no hero).

   · Landing (New chat): the DROX mark + the Motoko AiPromptInput — nothing
     else above or below the composer frame.
   · Conversation: transcript + pinned composer filling the viewport; the
     chat name renders as plain text (with the plain DROX mark) inside the
     dashboard's main header, next to its New-chat / Delete icons.

   Commands are executed for real by /api/admin/agent/command. Conversations
   persist in localStorage and are listed by name in the sidebar under the
   dedicated AGENT ADMIN category. */

const PLACEHOLDERS = [
  "Describe what you want to build or paste...",
  "عدّل خطة PRO: السعر الشهري 9$ وميزة أولوية الدعم",
  "ضيف مستند جديد في /docs عن نظام الحماية",
  "ضيف مقال في /blog عن حماية السيرفرات من الرايد",
  "أعرض لي أحدث المستخدمين المسجلين وخططهم",
  "لخّص لي حالة المنصة والخطط وأكواد الخصم",
] as const;

function renderInlineMd(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={i} className="font-semibold text-foreground">{part.slice(2, -2)}</strong>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

function AgentStepChip({ step }: { step: AgentStep }) {
  const done = step.status === "done";
  return (
    <span
      dir="ltr"
      title={step.error || step.fn}
      className={
        done
          ? "inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[10.5px] font-medium text-muted-foreground"
          : "inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-[10.5px] font-medium text-red-500"
      }
    >
      <span className="text-[9px]">{done ? "✓" : "✕"}</span>
      {step.label}
    </span>
  );
}

function AgentTurnBubble({ turn }: { turn: AgentTurn }) {
  if (turn.role === "user") {
    return (
      <div className="flex justify-end">
        <div
          dir="auto"
          className="max-w-[85%] rounded-2xl border border-border bg-muted/50 px-4 py-2.5 text-[14px] leading-relaxed text-foreground"
        >
          {turn.text}
        </div>
      </div>
    );
  }
  return (
    <div className="flex justify-start">
      <div className="w-full rounded-2xl border border-border/70 bg-muted/25 p-4">
        {turn.steps.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {turn.steps.map((s, j) => (
              <AgentStepChip key={j} step={s} />
            ))}
          </div>
        )}

        <p
          dir="auto"
          className={
            turn.error
              ? "whitespace-pre-wrap text-[14px] leading-relaxed text-red-500"
              : "whitespace-pre-wrap text-[14px] leading-relaxed text-foreground/90"
          }
        >
          {turn.error ? turn.text : renderInlineMd(turn.text)}
        </p>
      </div>
    </div>
  );
}

export function AdminAgentTab() {
  const search = useSearch();
  const [, navigate] = useLocation();
  const chatId = new URLSearchParams(search).get("chat");

  // Re-render whenever the conversation store changes (append / create /
  // delete) — this keeps the transcript AND the sidebar in sync instantly.
  useAgentChatsVersion();

  const chat = chatId ? getAgentChat(chatId) : null;
  const turns = chat?.turns ?? [];

  const [value, setValue] = useState("");
  const [status, setStatus] = useState<AiPromptSendStatus>("idle");
  const busy = status === "loading";
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [turns.length, busy]);

  async function send(cmd?: string) {
    const command = (cmd ?? value).trim();
    if (!command || busy) return;
    setValue("");
    setStatus("loading");

    let id = chatId;
    try {
      if (!id || !getAgentChat(id)) {
        id = createAgentChat({ role: "user", text: command, at: Date.now() });
        navigate(`/admin?tab=agent&chat=${id}`, { replace: true });
      } else {
        appendAgentTurn(id, { role: "user", text: command, at: Date.now() });
      }

      const res = await apiFetch("/api/admin/agent/command", {
        method: "POST",
        body: JSON.stringify({ command }),
      });

      appendAgentTurn(id, {
        role: "agent",
        text: res.reply || res.error || "تم.",
        steps: res.steps || [],
        error: res.ok ? undefined : res.error || "فشل التنفيذ",
        at: Date.now(),
      });
      setStatus("success");
      timersRef.current.push(window.setTimeout(() => setStatus("idle"), 900));
    } catch (e: any) {
      if (id) {
        appendAgentTurn(id, {
          role: "agent",
          text: e?.message || "Request failed",
          steps: [],
          error: e?.message || "request failed",
          at: Date.now(),
        });
      }
      setStatus("idle");
    }
  }

  const isEmpty = turns.length === 0;

  return (
    <div
      dir="ltr"
      className="flex h-[calc(100dvh-80px)] flex-col md:h-[calc(100dvh-96px)]"
    >
      {isEmpty ? (
        /* ── Landing: DROX mark + composer, nothing else ── */
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-4 sm:px-6">
          <div className="w-full max-w-3xl">
            <div className="mb-7 flex justify-center">
              <img
                src={droxBrandLogo}
                alt="DROX"
                className="h-11 w-11"
                draggable={false}
              />
            </div>

            <AiPromptInput
              value={value}
              onChange={setValue}
              onSubmit={(v) => send(v)}
              status={status}
              placeholders={PLACEHOLDERS}
              minRows={2}
              maxRows={10}
              aria-label="Admin agent prompt"
              textareaClassName="text-[15px] sm:text-base"
            />
          </div>
        </div>
      ) : (
        /* ── Conversation: scrolling transcript + pinned composer ── */
        <>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto max-w-3xl space-y-5 px-4 pb-6 pt-2 sm:px-6">
              {turns.map((turn, i) => (
                <AgentTurnBubble key={i} turn={turn} />
              ))}

              {busy && (
                <div className="flex justify-start">
                  <div className="w-full rounded-2xl border border-border/70 bg-muted/25 p-4">
                    <div className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/50 [animation-delay:0ms]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/50 [animation-delay:120ms]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/50 [animation-delay:240ms]" />
                      <span dir="auto" className="ms-1 text-[13px] text-muted-foreground">
                        الوكيل ينفّذ الأمر...
                      </span>
                    </div>
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          </div>

          <div className="shrink-0 px-4 pb-5 sm:px-6">
            <div className="mx-auto max-w-3xl">
              <AiPromptInput
                value={value}
                onChange={setValue}
                onSubmit={(v) => send(v)}
                status={status}
                placeholders={PLACEHOLDERS}
                minRows={1}
                maxRows={8}
                aria-label="Admin agent prompt"
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
