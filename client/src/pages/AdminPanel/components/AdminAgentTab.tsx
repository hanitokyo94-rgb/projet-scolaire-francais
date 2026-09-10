import { useEffect, useRef, useState, type ReactNode, type UIEvent } from "react";
import { useLocation, useSearch } from "wouter";
import {
  AiPromptInput,
  type AiPromptSendStatus,
} from "@/components/ui/ai-prompt-input";
import { TextShimmer } from "@/components/ui/shimmer-text";
import { Task, TaskTrigger, TaskContent, TaskItem } from "@/components/ai-elements/task";
import { apiFetch } from "../hooks/core";
import {
  appendAgentTurn,
  createAgentChat,
  getAgentChat,
  useAgentChatsVersion,
  type AgentChange,
  type AgentStep,
  type AgentTurn,
} from "../agent-chats";
import {
  Newspaper,
  BookOpen,
  CreditCard,
  Wallet,
  BadgePercent,
  Settings2,
  ExternalLink,
  type LucideIcon,
} from "lucide-react";
import droxBrandLogo from "@/pages/drox.png";

/* ── Admin Agent chat ────────────────────────────────────────────────────
   A full-screen, chrome-free AI chat page that follows the dashboard
   background/theme tokens.

   Frame-less design (per user):
   · Messages carry NO borders — soft tint fills only.
   · Agent turns are preceded by the bare DROX mark (no chip/background).
   · ONE collapsible per agent turn: actions + execution details merged
     (ai-elements Task), always collapsed by default.
   · Every site mutation renders as a clean clickable file card — no JSON
     walls; clicking opens the real page (/blog, /docs, /pricing).
   · The AiPromptInput composer floats above the transcript layer with a
     transparent frame (.agent-composer-bare) and a soft background fade
     so scrolled content dissolves behind it without visual noise.
   · The transcript scroll reports up/down state so the shared dashboard
     header glass activates exactly like every other dashboard page. */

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

/* ── Change-card metadata ─────────────────────────────────────────────── */
const KIND_META: Record<
  AgentChange["kind"],
  { label: string; icon: LucideIcon }
> = {
  blog: { label: "مقال /blog", icon: Newspaper },
  doc: { label: "مستند /docs", icon: BookOpen },
  plan: { label: "خطة أسعار", icon: CreditCard },
  topup: { label: "حزمة شحن", icon: Wallet },
  discount: { label: "كود خصم", icon: BadgePercent },
  billing: { label: "تكوين الفوترة", icon: Settings2 },
};

const ACTION_META: Record<
  AgentChange["action"],
  { label: string; cls: string }
> = {
  add: { label: "إضافة", cls: "bg-emerald-500/10 text-emerald-500" },
  update: { label: "تعديل", cls: "bg-amber-500/10 text-amber-500" },
  delete: { label: "حذف", cls: "bg-red-500/10 text-red-500" },
};

/* ── Change card: one clean clickable file card — no JSON walls ────────── */
function AgentChangeCard({ change }: { change: AgentChange }) {
  const meta = KIND_META[change.kind] ?? KIND_META.billing;
  const action = ACTION_META[change.action] ?? ACTION_META.update;
  const KindIcon = meta.icon;

  const inner = (
    <>
      <KindIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
      <span className="shrink-0 text-[11px] text-muted-foreground">{meta.label}</span>
      <span
        className={`shrink-0 rounded-full px-1.5 py-px text-[10px] font-medium ${action.cls}`}
      >
        {action.label}
      </span>
      <span
        dir="auto"
        className="min-w-0 flex-1 truncate text-[13px] font-medium text-foreground"
        title={change.title}
      >
        {change.title}
      </span>
      {change.viewUrl && (
        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />
      )}
    </>
  );

  const cls =
    "flex w-full items-center gap-2 rounded-xl bg-muted/40 px-3 py-2.5 text-start transition-colors hover:bg-muted/70";

  if (change.viewUrl) {
    return (
      <a
        href={change.viewUrl}
        target="_blank"
        rel="noreferrer"
        className={cls}
        title={`فتح ${change.title}${change.viewUrl ? ` — ${change.viewUrl}` : ""}`}
      >
        {inner}
      </a>
    );
  }
  return <div className={cls}>{inner}</div>;
}

/* ── ONE collapsible: executed actions + their execution details ───────── */
function AgentSteps({ steps }: { steps: AgentStep[] }) {
  const ok = steps.filter((s) => s.status === "done").length;
  const failed = steps.filter((s) => s.status === "error").length;
  const label =
    steps.length === 1
      ? "إجراء واحد"
      : steps.length === 2
        ? "إجراءان"
        : `${steps.length} إجراءات`;

  return (
    <Task className="border-0 bg-muted/40 backdrop-blur-none">
      <TaskTrigger title="">
        {label} · {ok} ناجح
        {failed > 0 ? ` · ${failed} فشل` : ""}
      </TaskTrigger>
      <TaskContent className="space-y-2.5">
        {steps.map((s, j) => (
          <div key={j} className="space-y-1">
            <TaskItem status={s.status === "done" ? "completed" : "error"}>
              <span dir="ltr" className="font-mono text-[11px]">{s.fn}</span>
              <span className="mx-1 text-muted-foreground/50">—</span>
              <span dir="auto">{s.error || s.label}</span>
            </TaskItem>
            {s.args && (
              <pre
                dir="ltr"
                className="ml-6 max-h-36 overflow-auto rounded-lg bg-background/50 p-2 text-left font-mono text-[10px] leading-relaxed text-muted-foreground whitespace-pre-wrap"
              >
                {s.args}
              </pre>
            )}
            {s.result && (
              <pre
                dir="ltr"
                className="ml-6 max-h-36 overflow-auto rounded-lg bg-background/50 p-2 text-left font-mono text-[10px] leading-relaxed text-muted-foreground/80 whitespace-pre-wrap"
              >
                → {s.result}
              </pre>
            )}
            {s.error && (
              <p className="ml-6 text-[10.5px] text-red-500">{s.error}</p>
            )}
          </div>
        ))}
      </TaskContent>
    </Task>
  );
}

function AgentTurnBubble({ turn }: { turn: AgentTurn }) {
  if (turn.role === "user") {
    return (
      <div className="flex justify-end">
        <div
          dir="auto"
          className="max-w-[85%] rounded-2xl bg-muted/50 px-4 py-2.5 text-[14px] leading-relaxed text-foreground"
        >
          {turn.text}
        </div>
      </div>
    );
  }
  const changes = turn.changes ?? [];
  return (
    <div className="flex w-full justify-start gap-3">
      {/* bare DROX mark — no chip, no background */}
      <img
        src={droxBrandLogo}
        alt="DROX"
        className="mt-0.5 h-7 w-7 shrink-0"
        draggable={false}
      />
      <div className="min-w-0 w-full space-y-3">
        {turn.steps.length > 0 && <AgentSteps steps={turn.steps} />}

        {changes.length > 0 && (
          <div className="space-y-2">
            {changes.map((c, j) => (
              <AgentChangeCard key={j} change={c} />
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
  const transcriptScrollTop = useRef(0);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, []);

  // Leaving a conversation (or navigating to another one) resets the
  // header glass state so the dashboard header stays fully transparent.
  useEffect(() => {
    return () => {
      transcriptScrollTop.current = 0;
      window.dispatchEvent(
        new CustomEvent("agent-chat-scroll", { detail: { down: false } }),
      );
    };
  }, [chatId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [turns.length, busy]);

  // Transcript scroll → shared dashboard-header glass (same behaviour as
  // every other dashboard page; the header listens for this event).
  function onTranscriptScroll(e: UIEvent<HTMLDivElement>) {
    const el = e.currentTarget;
    const delta = el.scrollTop - transcriptScrollTop.current;
    transcriptScrollTop.current = el.scrollTop;
    const down = el.scrollTop > 8 && delta > 1;
    window.dispatchEvent(
      new CustomEvent("agent-chat-scroll", { detail: { down } }),
    );
  }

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
        changes: res.changes || [],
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
        /* ── Landing: DROX mark + bare composer, nothing else ── */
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

            <div className="agent-composer-bare">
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
        </div>
      ) : (
        /* ── Conversation: transcript with the composer floating above it ── */
        <div className="relative min-h-0 flex-1">
          <div
            className="absolute inset-0 overflow-y-auto"
            onScroll={onTranscriptScroll}
          >
            <div className="mx-auto max-w-3xl space-y-5 px-4 pb-48 pt-2 sm:px-6">
              {turns.map((turn, i) => (
                <AgentTurnBubble key={i} turn={turn} />
              ))}

              {busy && (
                <div className="flex justify-start gap-3">
                  <img
                    src={droxBrandLogo}
                    alt="DROX"
                    className="mt-0.5 h-7 w-7 shrink-0"
                    draggable={false}
                  />
                  <TextShimmer
                    as="span"
                    className="text-[14px] font-light tracking-tight"
                    duration={2}
                  >
                    الوكيل يفكر...
                  </TextShimmer>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          </div>

          {/* Composer floats over the transcript layer: transparent frame,
              solid page-colored strip beneath it + a fade above so messages
              dissolve cleanly instead of colliding with the controls. */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10">
            <div className="h-16 bg-gradient-to-t from-background to-transparent" />
            <div className="pointer-events-auto agent-composer-bare bg-background px-4 pb-5 pt-1 sm:px-6">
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
          </div>
        </div>
      )}
    </div>
  );
}
